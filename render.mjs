// render.mjs   usage: node render.mjs videos/<x>/anim.html 6 24 [width] [height] [--gpu] [--from=<seconds>]
// Freezes the page at t = i / fps and saves every frame as a PNG (frames 0 to N-1)
// into <folder of the html>/out/frames.
// Based on the renderer from "Opus 5.5 Motion Lab" (flxrnc), with canvas size args,
// window.__ready support and an optional real-GPU mode for three.js / WebGL pieces.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { mkdirSync, rmSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const gpu = args.includes('--gpu');
const from = Number((args.find((a) => a.startsWith('--from=')) || '--from=0').slice(7));   // re-render only t >= from
const [file = 'anim.html', secs = '6', fps = '24', w = '1080', h = '1080'] = args.filter((a) => !a.startsWith('--'));
const FPS = Number(fps), N = Math.round(Number(secs) * FPS);
const outDir = path.join(path.dirname(path.resolve(file)), 'out', 'frames');
const F0 = Math.round(from * FPS);
if (F0 === 0) rmSync(outDir, { recursive: true, force: true });
else if (existsSync(outDir)) for (const f of readdirSync(outDir)) if (Number(f.slice(0, -4)) >= F0) rmSync(path.join(outDir, f));
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: gpu ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : [],
});
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
const url = pathToFileURL(path.resolve(file)).href + '?t=0';
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(async () => { await document.fonts.ready; });
// Pages following the render contract can set window.__ready once fonts/textures/bakes are done.
await page.waitForFunction(() => window.__ready !== false, null, { timeout: 30000 }).catch(() => {});

for (let i = F0; i < N; i++) {
  await page.evaluate(async (t) => {
    if (window.renderAt) await window.renderAt(t);
    document.getAnimations().forEach((a) => { a.pause(); a.currentTime = t * 1000; });
  }, i / FPS);
  await page.screenshot({ path: path.join(outDir, `${String(i).padStart(4, '0')}.png`) });
  if (i % FPS === 0) process.stdout.write(`frame ${i}/${N}\r`);
}
await browser.close();
console.log(`\n${N} frames -> ${outDir}`);
