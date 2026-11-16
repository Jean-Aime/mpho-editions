/**
 * Generates every public media asset from the source frames in /sequence.
 *
 *   npm run assets
 *
 * The source clip is 120 frames of 640x360 JPEG (gorillas in the rainforest,
 * rising to an aerial reveal of the lodge). It is split into two scroll
 * sequences and exported at desktop and lite (mobile / slow-connection) sizes.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'sequence');
const PUBLIC_DIR = path.join(ROOT, 'public');
const IMAGES_DIR = path.join(PUBLIC_DIR, 'images');

/** Inclusive source frame ranges (1-based, matching ezgif-frame-###.jpg). */
const SEQ1_SOURCE = [1, 52];
const SEQ2_SOURCE = [53, 105];

/** Poster source frames. */
const HERO_POSTER_FRAME = 1;
const REVEAL_POSTER_FRAME = 95;
const ABOUT_STILL_FRAME = 22;

const DESKTOP_MAX_WIDTH = 1920;
const MOBILE_MAX_WIDTH = 420;
const DESKTOP_QUALITY = 76;
const MOBILE_QUALITY = 58;
const POSTER_MAX_BYTES = 80 * 1024;

const SOURCE_RE = /^ezgif-frame-(\d+)\.jpg$/i;

async function listSourceFrames() {
  const files = await fs.readdir(SRC_DIR);
  const frames = new Map();
  for (const file of files) {
    const match = file.match(SOURCE_RE);
    if (match) frames.set(Number(match[1]), path.join(SRC_DIR, file));
  }
  return [...frames.entries()].sort((a, b) => a[0] - b[0]);
}

async function reset(dir) {
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
}

function frameName(index) {
  return `frame_${String(index).padStart(4, '0')}.jpg`;
}

async function writeJpeg(src, outFile, width, quality) {
  await sharp(src)
    .resize({ width, withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true, progressive: true, chromaSubsampling: '4:2:0' })
    .toFile(outFile);
}

async function writeSequence({ sourceFrames, range, outDir, width, quality, step }) {
  await reset(outDir);

  const [from, to] = range;
  const selected = sourceFrames.filter(
    ([n]) => n >= from && n <= to && (n - from) % step === 0
  );

  let index = 0;
  let bytes = 0;

  for (const [, src] of selected) {
    const outFile = path.join(outDir, frameName(index + 1));
    await writeJpeg(src, outFile, width, quality);
    bytes += (await fs.stat(outFile)).size;
    index += 1;
  }

  return { count: index, bytes };
}

/**
 * Writes a WebP poster, lowering quality until it fits the byte budget.
 */
async function writePoster(src, outFile, maxBytes) {
  let quality = 78;

  for (;;) {
    await sharp(src)
      .resize({ width: DESKTOP_MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality, effort: 6 })
      .toFile(outFile);

    const { size } = await fs.stat(outFile);
    if (size <= maxBytes || quality <= 40) {
      return { bytes: size, quality };
    }
    quality -= 4;
  }
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const sourceFrames = await listSourceFrames();
if (sourceFrames.length === 0) {
  throw new Error('No ezgif-frame-###.jpg files found in /sequence');
}

await fs.mkdir(IMAGES_DIR, { recursive: true });

function findSource(frameNumber) {
  const entry = sourceFrames.find(([n]) => n === frameNumber);
  if (!entry) throw new Error(`Source frame ${frameNumber} not found`);
  return entry[1];
}

const seq1Desktop = await writeSequence({
  sourceFrames,
  range: SEQ1_SOURCE,
  outDir: path.join(PUBLIC_DIR, 'sequence-1'),
  width: DESKTOP_MAX_WIDTH,
  quality: DESKTOP_QUALITY,
  step: 1,
});

const seq1Mobile = await writeSequence({
  sourceFrames,
  range: SEQ1_SOURCE,
  outDir: path.join(PUBLIC_DIR, 'sequence-1-mobile'),
  width: MOBILE_MAX_WIDTH,
  quality: MOBILE_QUALITY,
  step: 2,
});

const seq2Desktop = await writeSequence({
  sourceFrames,
  range: SEQ2_SOURCE,
  outDir: path.join(PUBLIC_DIR, 'sequence-2'),
  width: DESKTOP_MAX_WIDTH,
  quality: DESKTOP_QUALITY,
  step: 1,
});

const seq2Mobile = await writeSequence({
  sourceFrames,
  range: SEQ2_SOURCE,
  outDir: path.join(PUBLIC_DIR, 'sequence-2-mobile'),
  width: MOBILE_MAX_WIDTH,
  quality: MOBILE_QUALITY,
  step: 2,
});

const heroPoster = await writePoster(
  findSource(HERO_POSTER_FRAME),
  path.join(IMAGES_DIR, 'poster-hero.webp'),
  POSTER_MAX_BYTES
);

const revealPoster = await writePoster(
  findSource(REVEAL_POSTER_FRAME),
  path.join(IMAGES_DIR, 'poster-reveal.webp'),
  POSTER_MAX_BYTES
);

await sharp(findSource(ABOUT_STILL_FRAME))
  .resize({ width: 1200, withoutEnlargement: true })
  .jpeg({ quality: 80, mozjpeg: true, progressive: true })
  .toFile(path.join(IMAGES_DIR, 'still-canopy.jpg'));

const aboutStill = await fs.stat(path.join(IMAGES_DIR, 'still-canopy.jpg'));

console.log('Asset build complete');
console.log(`  sequence-1          ${seq1Desktop.count} frames  ${kb(seq1Desktop.bytes)}`);
console.log(`  sequence-1-mobile   ${seq1Mobile.count} frames  ${kb(seq1Mobile.bytes)}`);
console.log(`  sequence-2          ${seq2Desktop.count} frames  ${kb(seq2Desktop.bytes)}`);
console.log(`  sequence-2-mobile   ${seq2Mobile.count} frames  ${kb(seq2Mobile.bytes)}`);
console.log(`  poster-hero.webp    ${kb(heroPoster.bytes)} (quality ${heroPoster.quality})`);
console.log(`  poster-reveal.webp  ${kb(revealPoster.bytes)} (quality ${revealPoster.quality})`);
console.log(`  still-canopy.jpg    ${kb(aboutStill.size)}`);
