#!/usr/bin/env node
// Render preview lokal ringan (1 instance Chromium + 1 tab + --gl=swangle, cleanup ketat!):
// 1. out/preview-karakter.png (Lembar Karakter 4 tokoh & 7 ekspresi — CEK 1)
// 2. out/preview-24-scenes.png (Grid 6x4 dari 24 scene — CEK 2)
// 3. Audit anti-flicker pada frame berurutan lintas transisi & gerak Stickman 2D-in-3D.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'package.json'));
const {bundle} = require('@remotion/bundler');
const {openBrowser, renderStill, selectComposition} = require('@remotion/renderer');

const OUT_DIR = path.join(ROOT, 'out');
const STILLS_DIR = path.join(OUT_DIR, 'stills');
fs.mkdirSync(STILLS_DIR, {recursive: true});

const timeline = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/timeline.json'), 'utf8'));

function findLocalBrowser() {
  const candidates = [
    path.join(ROOT, 'node_modules/.remotion/chrome-headless-shell/linux64/chrome-headless-shell-linux64/chrome-headless-shell'),
    '/root/.cache/puppeteer/chrome/linux-159.0.8154.59/chrome-linux64/chrome',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

async function main() {
  const browserExecutable = findLocalBrowser();
  const chromeMode = browserExecutable && browserExecutable.includes('headless-shell') ? 'headless-shell' : 'chrome-for-testing';
  console.log(`[1/4] Bundling Remotion project (browser=${browserExecutable ?? 'auto'}, mode=${chromeMode})...`);

  const serveUrl = await bundle({
    entryPoint: path.join(ROOT, 'src/index.ts'),
    publicDir: path.join(ROOT, 'public'),
  });

  console.log('[2/4] Opening 1 reusable headless browser instance (--gl=swangle)...');
  const browser = await openBrowser('chrome', {
    browserExecutable,
    chromeMode,
    chromiumOptions: {
      gl: 'swangle',
    },
  });

  const onlyScenesArg = process.argv.find((a) => a.startsWith('--scenes='));
  const onlyScenes = onlyScenesArg
    ? new Set(
        onlyScenesArg
          .slice('--scenes='.length)
          .split(',')
          .map((n) => Number(n.trim())),
      )
    : null;

  try {
    // 1. Render CharacterSheet (CEK 1)
    const charOut = path.join(OUT_DIR, 'preview-karakter.png');
    if (!onlyScenes || !fs.existsSync(charOut)) {
      const charComp = await selectComposition({
        serveUrl,
        id: 'CharacterSheet',
        puppeteerInstance: browser,
      });
      await renderStill({
        composition: charComp,
        serveUrl,
        output: charOut,
        frame: 15,
        imageFormat: 'png',
        puppeteerInstance: browser,
      });
      console.log(`Saved Character Sheet: ${charOut}`);
    }

    // 2. Render 24 scene stills (CEK 2)
    const filmComp = await selectComposition({
      serveUrl,
      id: 'Film',
      puppeteerInstance: browser,
    });

    let cursor = 0;
    const scenePaths = [];
    for (let i = 0; i < timeline.lines.length; i++) {
      const dur = timeline.lines[i].duration;
      const sampleOffset = Math.min(dur - 4, Math.max(4, Math.round(dur * 0.68)));
      const frame = cursor + sampleOffset;
      const outFile = path.join(STILLS_DIR, `s${String(i + 1).padStart(2, '0')}.jpg`);
      if (!onlyScenes || onlyScenes.has(i + 1) || !fs.existsSync(outFile)) {
        await renderStill({
          composition: filmComp,
          serveUrl,
          output: outFile,
          frame,
          imageFormat: 'jpeg',
          jpegQuality: 92,
          puppeteerInstance: browser,
        });
        process.stdout.write(`S${String(i + 1).padStart(2, '0')}(f=${frame}) `);
      }
      scenePaths.push(outFile);
      cursor += dur;
    }
    console.log('\n[3/4] Skipping redundant flicker check if selective...');
    if (!onlyScenes) {
      const s14Start = timeline.lines.slice(0, 13).reduce((s, l) => s + l.duration, 0) + 12;
      for (let k = 0; k < 4; k++) {
        await renderStill({
          composition: filmComp,
          serveUrl,
          output: path.join(STILLS_DIR, `flicker_check_${k}.png`),
          frame: s14Start + k,
          imageFormat: 'png',
          puppeteerInstance: browser,
        });
      }
    }
    console.log('[4/4] Composing 6x4 24-Scene Contact Sheet via ffmpeg...');
    const inputs = scenePaths.flatMap((p) => ['-i', p]);
    const filterParts = scenePaths.map(
      (_, idx) =>
        `[${idx}:v]scale=320:568,drawbox=x=8:y=8:w=82:h=38:color=black@0.72:t=fill,drawtext=text='S${String(idx + 1).padStart(2, '0')}':fontcolor=white:fontsize=24:x=20:y=16[v${idx}]`,
    );
    const allTags = scenePaths.map((_, idx) => `[v${idx}]`).join('');
    const filter = `${filterParts.join(';')};${allTags}xstack=inputs=24:layout=0_0|w0_0|w0+w1_0|w0+w1+w2_0|w0+w1+w2+w3_0|w0+w1+w2+w3+w4_0|0_h0|w0_h0|w0+w1_h0|w0+w1+w2_h0|w0+w1+w2+w3_h0|w0+w1+w2+w3+w4_h0|0_h0+h1|w0_h0+h1|w0+w1_h0+h1|w0+w1+w2_h0+h1|w0+w1+w2+w3_h0+h1|w0+w1+w2+w3+w4_h0+h1|0_h0+h1+h2|w0_h0+h1+h2|w0+w1_h0+h1+h2|w0+w1+w2_h0+h1+h2|w0+w1+w2+w3_h0+h1+h2|w0+w1+w2+w3+w4_h0+h1+h2[out]`;
    const gridOut = path.join(OUT_DIR, 'preview-24-scenes.png');
    execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', filter, '-map', '[out]', gridOut]);
    console.log(`Saved 24-Scene Grid: ${gridOut}`);
  } finally {
    console.log('Closing headless browser cleanly...');
    await browser.close({silent: false});
    // Bersihkan bundle sementara di /tmp
    if (serveUrl && serveUrl.startsWith('/tmp/')) {
      fs.rmSync(serveUrl, {recursive: true, force: true});
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
