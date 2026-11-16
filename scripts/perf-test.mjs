/**
 * Slow 3G performance gate.
 *
 *   npm run build && npm run test:perf
 *
 * Order of operations:
 *   1. Attempt TestSprite MCP (JSON-RPC) first. TestSprite only counts as the
 *      tool of record when it is reachable *and* exposes network shaping and
 *      returns a passing verdict.
 *   2. If it cannot, fall back to the local harness and record exactly why.
 *   3. Local harness: Playwright + CDP Network.emulateNetworkConditions at
 *      400 Kbps / 400 ms RTT, sampling rendered screenshots (not the DOM) every
 *      150 ms to prove the viewport stops being near #050505 within 3 s.
 *   4. Lighthouse (DevTools Slow 3G + 4x CPU) for Time to Interactive <= 10 s.
 *   5. A second run forces lite mode through a mocked navigator.connection and
 *      asserts only the mobile sequence is fetched.
 *
 * Writes perf-report.json and exits non-zero when any budget fails.
 */
import { spawn, execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import lighthouse from 'lighthouse';
import sharp from 'sharp';

const TARGET_URL = process.env.PERF_URL || 'http://127.0.0.1:5175';
const PAGE_PATH = '/';
const POSTER_PATH = path.join(process.cwd(), 'public', 'images', 'poster-hero.webp');
const REVEAL_POSTER_PATH = path.join(process.cwd(), 'public', 'images', 'poster-reveal.webp');
const REPORT_PATH = path.join(process.cwd(), 'perf-report.json');

const MAX_POSTER_BYTES = 80 * 1024;
const MAX_BLANK_SCREEN_MS = 3000;
const MAX_TTI_MS = 10000;

// Slow 3G profile: ~400 Kbps down, 400 ms RTT
const SLOW_3G_THROUGHPUT_BPS = Math.round((400 * 1024) / 8);
const SLOW_3G_LATENCY_MS = 400;
const SAMPLE_INTERVAL_MS = 150;
const MAX_SAMPLE_WINDOW_MS = 15000;
const OBSERVE_WINDOW_MS = 15000;

const NEXT_BIN = path.join(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const STARTED_AT = Date.now();

function log(message) {
  const elapsed = ((Date.now() - STARTED_AT) / 1000).toFixed(1).padStart(5);
  console.log(`[perf-test ${elapsed}s] ${message}`);
}

/* ------------------------------------------------------------------ */
/* TestSprite MCP attempt                                              */
/* ------------------------------------------------------------------ */

function parseMcpBody(text) {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('empty response');

  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    if (parsed.error) throw new Error(parsed.error.message ?? 'JSON-RPC error');
    return parsed.result ?? parsed;
  }

  for (const line of trimmed.split('\n')) {
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (!payload) continue;
    try {
      const parsed = JSON.parse(payload);
      if (parsed.error) throw new Error(parsed.error.message ?? 'JSON-RPC error');
      if (parsed.result) return parsed.result;
    } catch {
      // keep scanning the stream
    }
  }

  throw new Error('unparseable MCP response');
}

async function mcpRequest(endpoint, method, params) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
      signal: controller.signal,
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return parseMcpBody(await response.text());
  } finally {
    clearTimeout(timer);
  }
}

async function attemptTestSprite(targetUrl) {
  const endpoint = process.env.TESTSPRITE_MCP_URL?.trim();
  const record = {
    attempted: true,
    endpoint: endpoint ?? null,
    available: false,
    networkShapingTool: null,
    reason: '',
  };

  if (!endpoint) {
    record.reason =
      'TESTSPRITE_MCP_URL is not set, so no TestSprite MCP server was reachable to run the 400 Kbps / 400 ms simulation.';
    return { passed: false, record };
  }

  let tools = [];
  try {
    const listed = await mcpRequest(endpoint, 'tools/list', {});
    tools = Array.isArray(listed?.tools) ? listed.tools : [];
    record.available = true;
  } catch (error) {
    record.reason = `TestSprite MCP endpoint could not be reached: ${error.message}`;
    return { passed: false, record };
  }

  const tool = tools.find((entry) =>
    /network|throttl|emulat|bandwidth|latency|slow.?3g/i.test(
      `${entry.name ?? ''} ${entry.description ?? ''}`
    )
  );

  if (!tool) {
    record.reason = `TestSprite MCP responded with ${tools.length} tool(s), but none expose network shaping, so a 400 Kbps / 400 ms Slow 3G run is impossible.`;
    return { passed: false, record };
  }

  record.networkShapingTool = tool.name ?? null;

  try {
    const result = await mcpRequest(endpoint, 'tools/call', {
      name: tool.name,
      arguments: {
        url: new URL(PAGE_PATH, targetUrl).toString(),
        networkProfile: {
          downloadKbps: 400,
          uploadKbps: 400,
          latencyMs: 400,
        },
        assertion: 'first non-#050505 frame within 3000 ms',
      },
    });

    const text = JSON.stringify(result?.content ?? result ?? {});
    const passed = /"passed"\s*:\s*true|"status"\s*:\s*"pass"|"success"\s*:\s*true/i.test(text);

    record.reason = passed
      ? 'TestSprite MCP completed a passing Slow 3G run.'
      : `TestSprite MCP returned no passing verdict: ${text.slice(0, 240)}`;

    return { passed, record, result };
  } catch (error) {
    record.reason = `TestSprite MCP tools/call failed: ${error.message}`;
    return { passed: false, record };
  }
}

/* ------------------------------------------------------------------ */
/* Local server + assets                                               */
/* ------------------------------------------------------------------ */

function startServer() {
  const { hostname, port } = new URL(TARGET_URL);
  log(`Starting Next.js production server on ${hostname}:${port}…`);

  return spawn(process.execPath, [NEXT_BIN, 'start', '-p', port, '-H', hostname], {
    stdio: 'ignore',
  });
}

function stopServer(child) {
  if (!child || child.killed || child.exitCode !== null) return;

  if (process.platform === 'win32') {
    execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], () => {});
  } else {
    child.kill('SIGTERM');
  }
}

async function waitForServer(url, timeoutMs = 45000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url, { method: 'GET' });
      if (response.ok) return true;
    } catch {
      // not listening yet
    }
    await sleep(400);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

/**
 * A `next dev` server answers with unhashed chunk URLs and must never be used
 * for a performance verdict.
 */
async function detectBuildMode(url) {
  try {
    const response = await fetch(url);
    const html = await response.text();

    if (/\/_next\/static\/chunks\/(main-app|webpack)\.js/.test(html)) return 'development';
    if (/\/_next\/static\/chunks\/main-app-[0-9a-f]+\.js/.test(html)) return 'production';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

async function fileBudget(file, label) {
  try {
    const stat = await fs.stat(file);
    return {
      label,
      path: path.relative(process.cwd(), file).replaceAll('\\', '/'),
      bytes: stat.size,
      kb: Number((stat.size / 1024).toFixed(2)),
      maxBytes: MAX_POSTER_BYTES,
      passed: stat.size <= MAX_POSTER_BYTES,
    };
  } catch {
    return { label, path: path.basename(file), bytes: null, kb: null, passed: false, missing: true };
  }
}

async function sequenceTotals() {
  const folders = ['sequence-1', 'sequence-1-mobile', 'sequence-2', 'sequence-2-mobile'];
  const totals = {};

  for (const folder of folders) {
    const dir = path.join(process.cwd(), 'public', folder);
    try {
      const files = (await fs.readdir(dir)).filter((file) => file.endsWith('.jpg'));
      let bytes = 0;
      for (const file of files) bytes += (await fs.stat(path.join(dir, file))).size;
      totals[folder] = { frames: files.length, kb: Number((bytes / 1024).toFixed(1)) };
    } catch {
      totals[folder] = { frames: 0, kb: 0 };
    }
  }

  return totals;
}

/* ------------------------------------------------------------------ */
/* Pixel-sampled paint measurement                                     */
/* ------------------------------------------------------------------ */

/**
 * Captures the viewport and classifies it from the actual pixels.
 *   dark    — essentially only #050505: no poster, no type, no progress bar
 *   blank   — still an unpainted white/empty document
 *   content — something has been painted
 */
async function captureSample(page) {
  try {
    // Bounded Playwright screenshot: a CDP command issued while the document
    // commits can never resolve, which would wedge the whole gate.
    const buffer = await page.screenshot({ type: 'png', timeout: 3000 });

    const { data: raw, info } = await sharp(buffer)
      .resize(32, 32, { fit: 'fill' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const channels = info.channels;
    const pixels = info.width * info.height;

    let lumaSum = 0;
    let brightPixels = 0;

    for (let i = 0; i < pixels; i++) {
      const offset = i * channels;
      const luma =
        0.2126 * raw[offset] + 0.7152 * raw[offset + 1] + 0.0722 * raw[offset + 2];
      lumaSum += luma;
      if (luma > 18) brightPixels += 1;
    }

    const meanLuma = Number((lumaSum / pixels).toFixed(2));
    const brightFraction = Number((brightPixels / pixels).toFixed(4));

    let kind = 'content';
    if (meanLuma >= 235 && brightFraction >= 0.9) kind = 'blank';
    else if (meanLuma <= 8 && brightFraction <= 0.004) kind = 'dark';

    return { meanLuma, brightFraction, kind };
  } catch {
    // Navigation in flight — not a measurement, not a failure
    return null;
  }
}

async function runThrottledPage({ label, viewport, mockConnection, throttle = true }) {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({
    viewport,
    isMobile: Boolean(mockConnection),
    hasTouch: Boolean(mockConnection),
  });

  if (mockConnection) {
    await context.addInitScript((effectiveType) => {
      const connection = {
        effectiveType,
        saveData: false,
        rtt: 400,
        downlink: 0.4,
        addEventListener() {},
        removeEventListener() {},
      };
      Object.defineProperty(navigator, 'connection', {
        configurable: true,
        get: () => connection,
      });
    }, mockConnection);
  }

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);

  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

  if (throttle) {
    // Note: CDP throttling also makes Chromium report effectiveType '3g', so
    // a throttled run legitimately selects the lite sequence.
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      downloadThroughput: SLOW_3G_THROUGHPUT_BPS,
      uploadThroughput: SLOW_3G_THROUGHPUT_BPS,
      latency: SLOW_3G_LATENCY_MS,
    });
  }

  const requests = { seq1Desktop: [], seq1Mobile: [], seq2Desktop: [], seq2Mobile: [] };

  page.on('request', (request) => {
    const url = request.url();
    if (url.includes('/sequence-1-mobile/')) requests.seq1Mobile.push(url);
    else if (url.includes('/sequence-1/')) requests.seq1Desktop.push(url);
    else if (url.includes('/sequence-2-mobile/')) requests.seq2Mobile.push(url);
    else if (url.includes('/sequence-2/')) requests.seq2Desktop.push(url);
  });

  const navStart = Date.now();
  const navigation = page.goto(new URL(PAGE_PATH, TARGET_URL).toString(), {
    // 'load' would wait for every streamed frame image; DOMContentLoaded is the
    // point after which first paint can be judged.
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  }).catch(() => {});

  let firstContentMs = null;
  let firstContentSample = null;
  let darkSamples = 0;
  let blankSamples = 0;
  let lastSample = null;

  while (Date.now() - navStart < MAX_SAMPLE_WINDOW_MS) {
    const sample = await captureSample(page);
    const elapsed = Date.now() - navStart;

    if (sample) {
      lastSample = sample;
      if (sample.kind === 'dark') darkSamples += 1;
      else if (sample.kind === 'blank') blankSamples += 1;

      if (sample.kind === 'content' && firstContentMs === null) {
        firstContentMs = elapsed;
        firstContentSample = sample;
        break;
      }
    }

    await sleep(SAMPLE_INTERVAL_MS);
  }

  await navigation;

  // Hydration happens after first paint, especially under throttling. Wait for
  // the first frame request (or a bounded window) so sequence choice can be
  // judged, then hold a moment to prove sequence-2 did not sneak in.
  const observeUntil = Date.now() + OBSERVE_WINDOW_MS;
  while (Date.now() < observeUntil) {
    if (requests.seq1Desktop.length + requests.seq1Mobile.length > 0) break;
    await sleep(200);
  }
  await sleep(1800);

  const posterDecoded = await Promise.race([
    page
      .evaluate(() => {
        const poster = document.querySelector('img[src*="poster-hero"]');
        return Boolean(poster && poster.complete && poster.naturalWidth > 0);
      })
      .catch(() => null),
    sleep(5000).then(() => null),
  ]);

  const seq2RequestsBeforeScroll = requests.seq2Desktop.length + requests.seq2Mobile.length;
  const liteFrameRequests = requests.seq1Mobile.length;
  const desktopFrameRequests = requests.seq1Desktop.length;

  // Bounded teardown: a wedged browser must never hide measured results
  await Promise.race([context.close().catch(() => {}), sleep(6000)]);
  await Promise.race([browser.close().catch(() => {}), sleep(6000)]);

  return {
    label,
    viewport,
    throttled: throttle,
    mockConnection: mockConnection ?? null,
    firstContentMs,
    firstContentSample,
    lastSample,
    darkSamples,
    blankSamples,
    sampleIntervalMs: SAMPLE_INTERVAL_MS,
    passedPaintBudget: firstContentMs !== null && firstContentMs <= MAX_BLANK_SCREEN_MS,
    posterDecoded,
    seq2RequestsBeforeScroll,
    passedLazySeq2: seq2RequestsBeforeScroll === 0,
    frameRequests: {
      seq1Desktop: desktopFrameRequests,
      seq1Mobile: liteFrameRequests,
      seq2Desktop: requests.seq2Desktop.length,
      seq2Mobile: requests.seq2Mobile.length,
    },
    usedLiteSequence: liteFrameRequests > 0 && desktopFrameRequests === 0,
    passedLiteSequence:
      liteFrameRequests > 0 && desktopFrameRequests === 0 && requests.seq2Mobile.length === 0,
    usedDesktopSequence: desktopFrameRequests > 0 && liteFrameRequests === 0,
    passedDesktopSequence: desktopFrameRequests > 0 && liteFrameRequests === 0,
  };
}

/* ------------------------------------------------------------------ */
/* Lighthouse TTI                                                      */
/* ------------------------------------------------------------------ */

/**
 * Lighthouse attaches to a Chromium started by Playwright on a fixed DevTools
 * port. `chrome-launcher` cannot discover this build's port on Windows, so the
 * browser is launched here and Lighthouse only connects to it.
 */
async function startDebuggingBrowser() {
  const port = 9333;
  const browser = await chromium.launch({
    headless: true,
    args: [
      `--remote-debugging-port=${port}`,
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
    ],
  });

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return { browser, port };
    } catch {
      // not listening yet
    }
    await sleep(300);
  }

  await browser.close();
  throw new Error(`Chromium did not expose a DevTools endpoint on port ${port}`);
}

async function runLighthouseSlow3G(url) {
  const { browser, port } = await startDebuggingBrowser();

  try {
    const runnerResult = await lighthouse(url, {
      port,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance'],
      maxWaitForLoad: 45000,
      throttlingMethod: 'devtools',
      formFactor: 'mobile',
      throttling: {
        rttMs: SLOW_3G_LATENCY_MS,
        throughputKbps: 400,
        requestLatencyMs: SLOW_3G_LATENCY_MS,
        downloadThroughputKbps: 400,
        uploadThroughputKbps: 400,
        cpuSlowdownMultiplier: 4,
      },
      screenEmulation: {
        mobile: true,
        width: 390,
        height: 844,
        deviceScaleFactor: 2,
        disabled: false,
      },
    });

    const audits = runnerResult.lhr.audits;
    const ttiMs = Math.round(audits['interactive']?.numericValue ?? Infinity);
    const fcpMs = Math.round(audits['first-contentful-paint']?.numericValue ?? Infinity);
    const lcpMs = Math.round(audits['largest-contentful-paint']?.numericValue ?? Infinity);

    const longTasks = (audits['long-tasks']?.details?.items ?? []).slice(0, 8).map((item) => ({
      startMs: Math.round(item.startTime ?? 0),
      durationMs: Math.round(item.duration ?? 0),
      url: String(item.url ?? '').split('/').pop()?.slice(0, 48) ?? '',
    }));

    const heaviest = (audits['network-requests']?.details?.items ?? [])
      .slice()
      .sort((a, b) => (b.transferSize ?? 0) - (a.transferSize ?? 0))
      .slice(0, 6)
      .map((item) => ({
        url: String(item.url ?? '').replace(/^https?:\/\/[^/]+/, '').slice(0, 64),
        kb: Math.round((item.transferSize ?? 0) / 102.4) / 10,
      }));

    return {
      diagnostics: {
        totalByteWeightKb: Math.round((audits['total-byte-weight']?.numericValue ?? 0) / 1024),
        totalBlockingTimeMs: Math.round(audits['total-blocking-time']?.numericValue ?? 0),
        mainThreadWorkMs: Math.round(audits['mainthread-work-breakdown']?.numericValue ?? 0),
        bootupTimeMs: Math.round(audits['bootup-time']?.numericValue ?? 0),
        requestCount: (audits['network-requests']?.details?.items ?? []).length,
        longTasks,
        heaviest,
      },
      ttiMs: Number.isFinite(ttiMs) ? ttiMs : null,
      fcpMs: Number.isFinite(fcpMs) ? fcpMs : null,
      lcpMs: Number.isFinite(lcpMs) ? lcpMs : null,
      performanceScore: Math.round((runnerResult.lhr.categories.performance?.score ?? 0) * 100),
      passedTTI: ttiMs <= MAX_TTI_MS,
    };
  } finally {
    await browser.close().catch(() => {});
  }
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function main() {
  const pageUrl = new URL(PAGE_PATH, TARGET_URL).toString();

  let serverProc = null;
  let alreadyRunning = false;

  try {
    const response = await fetch(pageUrl, { method: 'GET' });
    alreadyRunning = response.ok;
  } catch {
    alreadyRunning = false;
  }

  if (!alreadyRunning) {
    serverProc = startServer();
    await waitForServer(TARGET_URL);
    // next start needs a moment to compile the route on first request
    await fetch(pageUrl).catch(() => {});
  }

  try {
    log('Attempting TestSprite MCP first…');
    const testsprite = await attemptTestSprite(TARGET_URL);
    log(testsprite.passed ? 'TestSprite MCP passed.' : `TestSprite MCP unusable: ${testsprite.record.reason}`);

    const buildMode = await detectBuildMode(pageUrl);
    if (buildMode === 'development') {
      log('WARNING: target is serving a development build; timings are not representative.');
    }

    const posterChecks = [
      await fileBudget(POSTER_PATH, 'poster-hero'),
      await fileBudget(REVEAL_POSTER_PATH, 'poster-reveal'),
    ];
    const assets = await sequenceTotals();

    const report = {
      timestamp: new Date().toISOString(),
      target: pageUrl,
      buildMode,
      warning:
        buildMode === 'development'
          ? 'Target is a next dev server. Run the gate against a production build (npm run build && npm run start).'
          : undefined,
      toolUsed: testsprite.passed
        ? 'testsprite-mcp'
        : 'playwright-cdp + sharp pixel sampling + lighthouse (local fallback)',
      testsprite: testsprite.record,
      fallback: testsprite.passed
        ? { used: false, reason: null }
        : { used: true, reason: testsprite.record.reason },
      profile: {
        name: 'Slow 3G',
        downloadKbps: 400,
        uploadKbps: 400,
        latencyMs: SLOW_3G_LATENCY_MS,
        cpuSlowdownMultiplier: 4,
      },
      thresholds: {
        maxPosterBytes: MAX_POSTER_BYTES,
        maxBlankScreenMs: MAX_BLANK_SCREEN_MS,
        maxTtiMs: MAX_TTI_MS,
        maxSeq2RequestsBeforeScroll: 0,
      },
      assets,
      results: {
        posters: posterChecks,
      },
      passed: false,
    };

    if (testsprite.passed) {
      report.results.testsprite = testsprite.result ?? null;
      report.passed = posterChecks.every((check) => check.passed);
    } else {
      log('Running local Slow 3G harness (1440x900, 400 Kbps / 400 ms)…');
      const slow3gRun = await runThrottledPage({
        label: 'slow-3g',
        viewport: { width: 1440, height: 900 },
        mockConnection: null,
      });
      log(
        `first non-black frame: ${slow3gRun.firstContentMs ?? 'never'} ms · seq2 requests before scroll: ${slow3gRun.seq2RequestsBeforeScroll} · frames: ${slow3gRun.frameRequests.seq1Mobile} lite / ${slow3gRun.frameRequests.seq1Desktop} desktop`
      );

      log('Running local Slow 3G harness (forced lite mode via mock navigator.connection)…');
      const liteRun = await runThrottledPage({
        label: 'lite-mode',
        viewport: { width: 1280, height: 800 },
        mockConnection: '3g',
      });
      log(
        `lite mode: ${liteRun.frameRequests.seq1Mobile} mobile frames, ${liteRun.frameRequests.seq1Desktop} desktop frames`
      );

      log('Running unthrottled desktop baseline (must fetch /sequence-1/ not the lite variant)…');
      const desktopBaseline = await runThrottledPage({
        label: 'desktop-baseline',
        viewport: { width: 1440, height: 900 },
        mockConnection: null,
        throttle: false,
      });
      log(
        `desktop baseline: ${desktopBaseline.frameRequests.seq1Desktop} desktop frames, ${desktopBaseline.frameRequests.seq1Mobile} lite frames`
      );

      log('Running Lighthouse Slow 3G TTI audit…');
      let lighthouseResult;
      try {
        lighthouseResult = await runLighthouseSlow3G(pageUrl);
        log(`TTI: ${lighthouseResult.ttiMs ?? 'n/a'} ms · score: ${lighthouseResult.performanceScore}`);
      } catch (error) {
        lighthouseResult = {
          error: error.message,
          ttiMs: null,
          passedTTI: false,
          performanceScore: null,
        };
        log(`Lighthouse could not complete: ${error.message}`);
      }

      report.results.paint = slow3gRun;
      report.results.liteMode = liteRun;
      report.results.desktopBaseline = desktopBaseline;
      report.results.lighthouse = lighthouseResult;

      report.passed =
        buildMode !== 'development' &&
        posterChecks.every((check) => check.passed) &&
        slow3gRun.passedPaintBudget &&
        slow3gRun.passedLazySeq2 &&
        slow3gRun.posterDecoded === true &&
        liteRun.passedPaintBudget &&
        liteRun.passedLiteSequence &&
        desktopBaseline.passedDesktopSequence &&
        lighthouseResult.passedTTI;
    }

    await fs.writeFile(REPORT_PATH, JSON.stringify(report, null, 2), 'utf-8');

    console.log('\n=== SLOW 3G PERFORMANCE REPORT ===');
    console.log(JSON.stringify(report, null, 2));

    if (!report.passed) {
      console.error('\n[perf-test] FAILED performance budget checks.');
      process.exitCode = 1;
    } else {
      console.log('\n[perf-test] PASSED all Slow 3G performance budgets.');
    }
  } finally {
    if (serverProc) stopServer(serverProc);
  }
}

main().catch((error) => {
  console.error('[perf-test] Fatal error:', error);
  process.exit(1);
});
