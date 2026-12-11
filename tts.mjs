// tts.mjs   usage: node tts.mjs videos/<x> [--force] [--timeline] [--mux]
// Voice-over with Gemini TTS (REST Interactions API, no dependencies).
// Reads <x>/voice.json { model, voice, style, segments: [{ id, start, text, style? }] },
// writes <x>/out/voice/<id>.wav (cached by text+voice+style hash) and prints each clip's
// duration plus the gap to the next segment, so scene timings can be fitted to the voice.
// API key: GEMINI_API_KEY env var, or a line GEMINI_API_KEY=... in ./.env (never committed).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
const force = args.includes('--force');
const offline = args.includes('--offline');   // no API call: use the clips already on disk
if (!dir) { console.error('usage: node tts.mjs videos/<x> [--force]'); process.exit(1); }

function apiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (existsSync('.env')) {
    const m = readFileSync('.env', 'utf8').match(/^\s*GEMINI_API_KEY\s*=\s*"?([^"\r\n]+)"?/m);
    if (m) return m[1].trim();
  }
  console.error('No GEMINI_API_KEY (env var or .env file).'); process.exit(1);
}

const cfg = JSON.parse(readFileSync(path.join(dir, 'voice.json'), 'utf8'));
const outDir = path.join(dir, 'out', 'voice');
mkdirSync(outDir, { recursive: true });
const cachePath = path.join(outDir, 'cache.json');
const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {};
let key;

async function synth(seg) {
  key ??= apiKey();
  const body = {
    model: cfg.model,
    input: [{ type: 'user_input', content: [{ type: 'text', text: seg.text, annotations: [{ type: 'speech_metadata', style: seg.style || cfg.style }] }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: cfg.voice }] },
  };
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const json = await res.json();
      const audio = (json.steps || []).filter((s) => s.type === 'model_output')
        .flatMap((s) => s.content || []).filter((c) => c.type === 'audio').pop();
      if (!audio) throw new Error('no audio in response: ' + JSON.stringify(json).slice(0, 300));
      return Buffer.from(audio.data, 'base64');
    }
    const msg = await res.text();
    if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status}: ${msg.slice(0, 400)}`);
    const wait = Number(res.headers.get('retry-after')) * 1000 || 15000 * attempt;
    if (wait > 300000) throw new Error(`quota: ${msg.slice(0, 300)}`);   // daily quota: stop instead of waiting hours
    console.error(`HTTP ${res.status}, retry ${attempt}/6 in ${Math.round(wait / 1000)} s`);
    await new Promise((r) => setTimeout(r, wait));
  }
  throw new Error('TTS failed after 6 attempts');
}

const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());

const segs = cfg.segments;
for (const seg of segs) {
  const file = path.join(outDir, `${seg.id}.wav`);
  const hash = createHash('sha1').update([cfg.model, cfg.voice, seg.style || cfg.style, seg.text].join('|')).digest('hex');
  if (offline || (!force && existsSync(file) && cache[seg.id] === hash)) continue;
  process.stdout.write(`tts ${seg.id}... `);
  writeFileSync(file, await synth(seg));
  cache[seg.id] = hash;
  writeFileSync(cachePath, JSON.stringify(cache, null, 2));
  console.log('ok');
}

if (args.includes('--timeline')) {
  // Scenes follow each other, one per segment: scene = lead + clip + tail (cfg.lead/cfg.tail, overridable per
  // segment, min length seg.min). Sentence starts come from the clip's pauses: the n-1 longest silences
  // (n = sentences in the text, split on . ? ! ;) mark where each sentence begins.
  // Writes <x>/timing.js (window.TIMING) for the page and rewrites the segment starts in voice.json.
  const silences = (f) => {
    const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'silencedetect=n=-40dB:d=0.18', '-f', 'null', '-'], { encoding: 'utf8' });
    const out = [];
    let s0 = null;
    for (const m of r.stderr.matchAll(/silence_(start|end): ([\d.]+)/g)) {
      if (m[1] === 'start') s0 = Number(m[2]);
      else if (s0 !== null) {
        const last = out[out.length - 1];
        if (last && s0 - last.b < 0.05) last.b = Number(m[2]);   // two pieces of one pause
        else out.push({ a: s0, b: Number(m[2]) });
        s0 = null;
      }
    }
    return out;
  };
  const words = (x) => x.split(/\s+/).filter(Boolean).length;
  const have = segs.filter((x) => existsSync(path.join(outDir, `${x.id}.wav`)));
  const rate = have.reduce((a, x) => a + words(x.text), 0) / Math.max(1, have.reduce((a, x) => a + dur(path.join(outDir, `${x.id}.wav`)), 0)) || 2.5;
  const scenes = {};
  let t = 0, missing = 0;
  for (const seg of segs) {
    const f = path.join(outDir, `${seg.id}.wav`);
    if (!existsSync(f)) {
      // not generated yet: duration from the measured words per second, sentences spaced by word count
      missing++;
      const sents = seg.text.split(/(?<=[.?!;…])\s+/).filter((x) => x.trim());
      const lead = seg.lead ?? cfg.lead ?? 0.6, tail = seg.tail ?? cfg.tail ?? 0.9;
      const d = words(seg.text) / rate;
      const sent = [];
      let acc = 0;
      for (const x of sents) { sent.push(Number((lead + acc / rate).toFixed(3))); acc += words(x); }
      const len = Math.max(lead + d + tail, seg.min ?? 0);
      seg.start = Number((t + lead).toFixed(3));
      scenes[seg.id] = { a: Number(t.toFixed(3)), b: Number((t + len).toFixed(3)), lead, voice: Number(d.toFixed(3)), sent, estime: true };
      t += len;
      continue;
    }
    const d = dur(f);
    const lead = seg.lead ?? cfg.lead ?? 0.6, tail = seg.tail ?? cfg.tail ?? 0.9;
    // each sentence boundary: expected where its share of characters falls in the spoken span, then snapped to the
    // nearest real pause (pauses after a colon or a comma are shorter, and further from the expected time)
    const sents = seg.text.split(/(?<=[.?!;…])\s+/).filter((x) => x.trim());
    const all = silences(f);
    const s0 = all.find((x) => x.a <= 0.05)?.b ?? 0, s1 = all.find((x) => x.b >= d - 0.05)?.a ?? d;
    const sil = all.filter((x) => x.a > 0.05 && x.b < d - 0.05);
    const spoken = (x) => x.replace(/\d/g, 'xxxxx').replace(/[²%]/g, 'xxxxxx').replace(/\s/g, '').length;   // digits are long to say
    const chars = sents.map(spoken), total = chars.reduce((a, b) => a + b, 0);
    // dynamic programming over the pauses: sentence i ends at pause j; score = 2 x pause length (capped at 0.7 s)
    // - 0.6 x |speech time of the sentence - its expected speech time| (expected = its share of the characters)
    const speech = s1 - s0 - sil.reduce((a, x) => a + (x.b - x.a), 0);
    const spokenBetween = (t1, t2) => t2 - t1 - sil.reduce((a, x) => a + (x.a >= t1 && x.b <= t2 ? x.b - x.a : 0), 0);
    const expd = chars.map((c) => c / total * speech);
    const K = sents.length - 1, J = sil.length;
    const bonus = (j) => 2 * Math.min(0.7, sil[j].b - sil[j].a);
    let cuts = [];
    if (K > 0 && J >= K) {
      const f = Array.from({ length: K }, () => new Array(J).fill(-Infinity)), from = Array.from({ length: K }, () => new Array(J).fill(-1));
      for (let j = 0; j < J; j++) f[0][j] = bonus(j) - 0.6 * Math.abs(spokenBetween(s0, sil[j].a) - expd[0]);
      for (let i = 1; i < K; i++) for (let j = i; j < J; j++) for (let q = i - 1; q < j; q++) {
        const v = f[i - 1][q] + bonus(j) - 0.6 * Math.abs(spokenBetween(sil[q].b, sil[j].a) - expd[i]);
        if (v > f[i][j]) { f[i][j] = v; from[i][j] = q; }
      }
      let bj = -1, bv = -Infinity;
      for (let j = K - 1; j < J; j++) {
        const v = f[K - 1][j] - 0.6 * Math.abs(spokenBetween(sil[j].b, s1) - expd[K]);
        if (v > bv) { bv = v; bj = j; }
      }
      cuts = new Array(K);
      for (let i = K - 1, j = bj; i >= 0; i--) { cuts[i] = sil[j].b; j = from[i][j]; }
    } else {
      for (let i = 0, acc = 0; i < K; i++) { acc += expd[i]; cuts.push(s0 + acc / speech * (s1 - s0)); }
    }
    const len = Math.max(lead + d + tail, seg.min ?? 0);
    seg.start = Number((t + lead).toFixed(3));
    scenes[seg.id] = { a: Number(t.toFixed(3)), b: Number((t + len).toFixed(3)), lead, voice: Number(d.toFixed(3)),
      sent: [lead, ...cuts.map((c) => Number((lead + c).toFixed(3)))] };
    t += len;
  }
  writeFileSync(path.join(dir, 'timing.js'), `// generated by tts.mjs --timeline — do not edit\nwindow.TIMING = ${JSON.stringify({ total: Number(t.toFixed(3)), scenes }, null, 1)};\n`);
  writeFileSync(path.join(dir, 'voice.json'), JSON.stringify(cfg, null, 2) + '\n');
  console.log(`timeline: ${segs.length} scenes, ${t.toFixed(1)} s (${missing} estimated at ${rate.toFixed(2)} words/s) -> ${path.join(dir, 'timing.js')}`);
}

if (args.includes('--mux')) {
  // place every clip at its start time, loudness -14 LUFS / -1 dBTP, mux under out/anim.mp4
  const video = path.join(dir, 'out', 'anim.mp4');
  const mx = segs.filter((s) => existsSync(path.join(outDir, `${s.id}.wav`)));
  const inputs = mx.flatMap((s) => ['-i', path.join(outDir, `${s.id}.wav`)]);
  const delayed = mx.map((s, i) => `[${i + 1}:a]aresample=48000,adelay=${Math.round(s.start * 1000)}:all=1[v${i}]`).join(';');
  const mix = mx.map((_, i) => `[v${i}]`).join('') + `amix=inputs=${mx.length}:normalize=0:duration=longest,apad,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, ...inputs, '-filter_complex', `${delayed};${mix}`,
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart',
    path.join(dir, 'out', 'anim_voice.mp4')], { stdio: 'inherit' });
  console.log('-> ' + path.join(dir, 'out', 'anim_voice.mp4'));
}

console.log('\nid     start   dur    end    next   gap');
segs.forEach((seg, i) => {
  if (!existsSync(path.join(outDir, `${seg.id}.wav`))) { console.log(`${seg.id.padEnd(6)} ${seg.start.toFixed(2).padStart(6)}  (not generated yet)`); return; }
  const d = dur(path.join(outDir, `${seg.id}.wav`));
  const next = segs[i + 1]?.start;
  const end = seg.start + d;
  const gap = next === undefined ? '' : (next - end).toFixed(2) + (next - end < 0.3 ? '  <-- too tight' : '');
  console.log(`${seg.id.padEnd(6)} ${seg.start.toFixed(2).padStart(6)} ${d.toFixed(2).padStart(6)} ${end.toFixed(2).padStart(6)} ${next === undefined ? '      ' : next.toFixed(2).padStart(6)} ${gap}`);
});
