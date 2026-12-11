// stills.mjs   usage: node stills.mjs videos/<x>/anim.html [scene ids...] [--at=end,mid,0.5,+7]
// Renders a few chosen instants per scene into videos/<x>/out/stills/ (fast review loop).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const ats = (args.find((a) => a.startsWith('--at=')) || '--at=end').slice(5).split(',');
const [file, ...ids] = args.filter((a) => !a.startsWith('--'));
if (!file) { console.error('usage: node stills.mjs videos/<x>/anim.html [ids] [--at=end,mid]'); process.exit(1); }
const out = path.join(path.dirname(path.resolve(file)), 'out', 'stills');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', (e) => console.error('pageerror:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
await page.goto(pathToFileURL(path.resolve(file)).href + '?t=0', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
console.log('duration:', (await page.evaluate(() => window.DURATION)).toFixed(1), 's');

for (const s of await page.evaluate(() => window.SCENES)) {
  if (ids.length && !ids.includes(s.id)) continue;
  for (const at of ats) {
    const t = at === 'end' ? s.b - 0.3 : at === 'mid' ? (s.a + s.b) / 2
      : at[0] === '+' ? s.a + Number(at.slice(1)) : s.a + Number(at) * (s.b - s.a);
    await page.evaluate((t) => window.renderAt(t), t);
    const f = path.join(out, `${s.id}_${at.replace('+', 'p')}.png`);
    await page.screenshot({ path: f });
    console.log(f);
  }
}
await browser.close();
