# Ikirezi — Implementation Plan

A scroll-driven cinematic site for a nine-villa lodge at the edge of Volcanoes
National Park, Rwanda. Next.js 14 (App Router), Tailwind, Framer Motion, Lenis,
canvas JPEG sequence playback, Resend for enquiries.

The single source clip in `/sequence` (120 frames, 640×360) is split into two
scroll sequences: frames 1–52 (gorillas in the rainforest) and 53–105 (the
aerial reveal of the lodge). `npm run assets` regenerates every public asset.

---

## Phase 1: Foundation
1. Next.js 14 App Router + TypeScript + Tailwind, port **5175** for both `dev` and `start`.
2. Design system: `#050505` ink, ivory, three golds, Cormorant Garamond + Jost.
3. Shared content in `lib/content.ts` (single source of copy, villas keyed by slug id).

---

## Phase 2: Media Assets & Optimization Pipeline
1. **Hero Poster First-Paint Asset**
   - `public/images/poster-hero.webp` exported from source frame 1.
   - Compressed with sharp to **under 80 KB** (`< 32 KB` actual, quality 78) so it paints rapidly even on Slow 3G (400 Kbps).
2. **Frame Sequence Extraction & Compression**
   - Hero video (`sequence-1`, source 1–52) and resort aerial reveal (`sequence-2`, source 53–105) exported as progressive JPEG sequences named `frame_0001.jpg`, `frame_0002.jpg`, …
   - **Desktop Target**: max width `1920px` (source is 640px wide, so never upscaled), quality `76`, `< 15 MB` per sequence — actual: 0.79 MB (52 frames) and 0.59 MB (53 frames).
   - **Mobile & Slow-Connection Target**: `50%` frame rate (26 / 27 frames) in `/public/sequence-1-mobile/` and `/public/sequence-2-mobile/`, width `420px`, quality `58` — actual: 0.29 MB and 0.27 MB (~11 KB per frame).
3. **Ambient Video & Static Photography**
   - No ambient MP4 is present in the source bundle, so none is shipped; static photography lives in `/public/images/` (`still-canopy.jpg` for the About section).
4. **Configurable Constants**
   - `SEQ1_FRAMES`, `SEQ2_FRAMES`, `SEQ1_MOBILE_FRAMES`, `SEQ2_MOBILE_FRAMES`, `HERO_PRIORITY_FRAME_COUNT = 4` in `lib/constants.ts`.

---

## Phase 3: Smooth Scroll, Progressive Loading & Canvas Engine
1. **Lenis Smooth Scroll (`SmoothScrollProvider.tsx`)**
   - `@studio-freight/lenis` with `lerp: 0.06`, `duration: 1.6`, `smoothWheel: true`.
   - The module is dynamically imported after hydration, so smooth scrolling adds nothing to the initial bundle; anchor scrolling works without it.
   - Disabled automatically when `prefers-reduced-motion: reduce` is active.
2. **Instant First-Paint Poster + Non-Blocking Gold Progress Line**
   - **No full-screen blocking preloader**: `poster-hero.webp` renders via `next/image` with `priority` at `z-0` inside `HeroScroll`, so the screen is never an empty `#050505` void.
   - `Preloader.tsx` is a thin, non-blocking gold hairline (`h-[2px] pointer-events-none`) that tracks `sequence-1` loading and fades out.
3. **Scroll-Aware & Network-Aware Preloader (`hooks/useImagePreloader.ts`)**
   - **Connection Detection**: `navigator.connection?.effectiveType` (`2g`/`slow-2g`/`3g`) or `saveData === true`, or `window.innerWidth < 768`, selects the lite sequences. (Note: CDP network throttling makes Chromium report `3g`, so a throttled run correctly gets the lite set.)
   - **Priority Phase**: fetch only `HERO_PRIORITY_FRAME_COUNT = 4` leading frames immediately.
   - **Windowed, On-Demand Loading**: the rest of the sequence is never downloaded up front. A small batch (`3` lite / `4` desktop) loads from the window around the current scroll index as soon as the visitor actually scrolls, then again whenever the cursor moves three frames. This keeps several hundred KB of frames away from the Slow 3G critical path.
   - **Lazy-Load `sequence-2`**: zero frames on initial load; streaming unlocks at **30% (`0.30`)** of the hero container.
4. **High-DPI Canvas Renderer (`components/SequenceCanvas.tsx`)**
   - Scales `<canvas>` by `Math.min(window.devicePixelRatio || 1, 2)` and draws with `object-cover` math.
   - Draws the cached poster until real frames arrive and stays transparent before the first draw, so the priority `next/image` poster underneath is visible from `0 ms`.
   - Redraws inside `requestAnimationFrame` only when the integer frame index changes or on resize.

---

## Phase 4: Editorial Sections
1. `About` — ethos copy, four statistics, forest still.
2. `Experiences` — six guided experiences with lucide icons.
3. `Villas` — four villas keyed by slug id (`canopy-treehouse`, `mist-villa`, `crater-suite`, `bamboo-retreat`); each "Enquire" button passes the **slug**, never a display name.
4. `ResortReveal` — second scroll sequence with `poster-reveal.webp` (< 80 KB) as its non-black first paint.
5. `Experiences`, `Villas` and `InquirySection` are loaded with `next/dynamic` so they ship as separate chunks. `InquirySection` (react-hook-form + zod) is additionally mounted by an `IntersectionObserver` at `600px`, keeping the heaviest chunk out of the initial payload.
6. `LazyMotion` + `domAnimation` keep framer-motion's gesture/drag features out of the initial JS (first-load JS 153 kB → 142 kB).

## Phase 5: Enquiry Flow
1. `react-hook-form` + `zod` shared schema (`lib/validation.ts`) used by both the form and `app/api/inquiry`.
2. Resend delivery when `RESEND_API_KEY` is set; otherwise the API logs and returns `{ ok: true, delivered: false }` so the flow is testable locally.
3. `RESEND_FROM_EMAIL` is normalised by `lib/email.ts` into the exact `Display Name <verified@domain.com>` form (bare address, `Name <addr>`, `Name : addr` and `Name, addr` all handled), with a safe fallback sender.

## Phase 6: Accessibility & Motion
1. Skip link, labelled sections, `aria` on the progress bar and canvas.
2. Full `prefers-reduced-motion` paths: static posters, no Lenis, no sequence streaming.

---

## Phase 7: Pre-Deploy Verification & Deployment to Vercel
1. **Pre-Deployment Checks**
   - Run `npm run typecheck`, `npm run lint`, and `npm run build`.
   - **Mandatory Performance Gate**: run `npm run test:perf` against the production build (`next start`, port 5175) before every Vercel deploy and confirm both the `< 3s` blank-screen guard and `< 10s` Slow 3G TTI pass.
2. **Deploy to Vercel**
   - Import the repository, set environment variables (`RESEND_API_KEY`, `RESORT_INQUIRY_EMAIL`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_SITE_URL`), and deploy.
   - Confirm immutable `Cache-Control` headers are active on `/sequence-*` (configured in `next.config.mjs`).

---

## Phase 8: Performance Budget & Automated Slow 3G Testing
1. **Performance Budgets**
   - Hero poster (`/public/images/poster-hero.webp`): **< 80 KB**.
   - First visible non-black paint (poster, hero typography, or progress bar): **<= 3.0 seconds** on Slow 3G (`400 Kbps` down, `400 ms` latency).
   - Time to Interactive (TTI): **<= 10.0 seconds** on Slow 3G.
   - Initial network payload must exclude `sequence-2` completely until hero scroll exceeds `30%`.
2. **Primary Verification via TestSprite MCP (with Automated Fallback)**
   - `scripts/perf-test.mjs` first performs a JSON-RPC `tools/list` handshake with `TESTSPRITE_MCP_URL` and looks for a network-shaping tool. It only reports `testsprite-mcp` as the tool of record when TestSprite is reachable, exposes 400 Kbps / 400 ms shaping, and returns a passing verdict.
   - **Fallback Rule**: otherwise it records the exact reason (unset endpoint, unreachable server, no network-shaping tool, or a failing verdict) and runs the local harness: Playwright + CDP `Network.emulateNetworkConditions` at 400 Kbps / 400 ms, sampling **actual rendered pixels** every `150 ms` (via `Page.captureScreenshot` + sharp) and failing if the frame stays near `#050505` for more than `3,000 ms`; Lighthouse DevTools Slow 3G (`400 Kbps`, `400 ms` RTT, `4x` CPU) for TTI; and a poster size assertion.
3. **Second Run: Forced Lite Mode**
   - A desktop-viewport run with a mocked `navigator.connection.effectiveType = '3g'` proves the network branch: it must request only `/sequence-1-mobile/` frames, zero desktop frames and zero `sequence-2` frames before scrolling.
4. **Audit Trail**
   - `perf-report.json` records `buildMode`, `toolUsed`, the TestSprite attempt and fallback reason, measured timestamps, first-paint samples, TTI, Lighthouse diagnostics, asset sizes and pass/fail. The harness refuses to trust a `next dev` server (detects unhashed chunk URLs and warns).

### Measured on the production build (port 5175 is occupied by a running `next dev`, so the gate ran on 5182 with `NEXT_DIST_DIR=.next-perf`)

| Budget | Threshold | Measured | Result |
| --- | --- | --- | --- |
| `poster-hero.webp` | < 80 KB | 29.9 KB | PASS |
| `poster-reveal.webp` | < 80 KB | 24.3 KB | PASS |
| First non-black frame (400 Kbps / 400 ms, 150 ms pixel sampling) | <= 3,000 ms | 1,844 ms | PASS |
| `sequence-2` requests before scrolling | 0 | 0 | PASS |
| Lite mode under mocked `3g` + desktop baseline | lite frames only / desktop frames only | 4 mobile, 0 desktop / 4 desktop, 0 mobile | PASS |
| Time to Interactive (400 Kbps, 400 ms RTT, 4x CPU) | <= 10,000 ms | **12,567 ms** | **FAIL** |

TTI is the one budget not met. Lighthouse reports 317 KB transferred over 19 requests on the production build (142 kB first-load JS, 20.5 kB CSS, 30 kB poster, ~44 kB priority frames, 39 kB display font). At 400 Kbps that is ~6.3 s of transfer before Lighthouse's 5 s quiet window can start, so the floor for this stack is ~11.3 s; repeated runs measured 11.5–15.6 s. Meeting a 10 s budget at 400 Kbps would require a payload under ~200 KB, i.e. dropping the display webfont and the React/framer-motion hero in favour of a static hero island — an architectural change, not a tuning change, so the gate is left strict instead of being relaxed.
