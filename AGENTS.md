# Code-rendered motion design

HTML + SVG + Canvas -> PNG frames (Playwright) -> MP4 / GIF (ffmpeg).
Method inspired by "Opus 5.5 Motion Lab" (@flxrnc): https://x.com/flxrnc/status/2105311836190978392

## One folder per video
`videos/<nn>-<slug>/`: `brief.md`, `anim.html`, `data.js`, `img/`, `prep/`, `voice.json` (optional), `out/`
(generated, never edit by hand). Only shared tools stay at the root. Starting template: `videos/00-demo/`.

## Render contract (anim.html)
- Every frame is a pure function of time t (seconds), exposed as `window.renderAt(t)`.
- No `Date.now`, no `setTimeout`/`setInterval` driving motion, no unseeded randomness.
- No relative ES modules (blocked over `file://`); load data with `<script src="data.js">`.
- `window.__ready = false`, then `true` once fonts, images and DOM are ready.
- `window.DURATION` and `window.SCENES` ([{id, a, b}]) for `stills.mjs`.
- Optional playback bar: `<script src="../../player.js"></script>` before the page script; the page must then skip its
  own preview loop when `window.PLAYER` is set. Options are listed at the top of `player.js`.

## brief.md (before writing the page)
GOAL (one sentence), OUTPUT (size), TIME (length, fps), LOOK (hex colours, font), MOTION (easings, springs),
SHOTS (scene by scene), BANNED (what to avoid), QA (stills to check), numbers and sources, review log.

## Rules
- Numbers are computed by `prep/prep_data.py` -> `data.js`. No number typed by hand into anim.html.
- Text stays on screen at least 0.3 s per word + 0.5 s; text does not move while being read.
- Banned: decorative gradients, glow, particles, everything appearing at once.

## Commands (from the repository root)
1. `node stills.mjs videos/<x>/anim.html [ids] --at=end,mid`, then look at the PNGs. Expect 2-3 rounds of fixes.
2. `node render.mjs videos/<x>/anim.html <seconds> 30 1920 1080`
3. `powershell -File export.ps1 -Dir videos/<x> -Fps 30 -What mp4,contact` -> `out/anim.mp4`
4. Voice-over: `node tts.mjs videos/<x>`; `--timeline` writes `timing.js`; `--mux` -> `out/anim_voice.mp4`.
   `GEMINI_API_KEY` lives in `.env`: never print it or share it.

## Pitfalls
- Images with a z-index showing above text: set `isolation: isolate` on their container.
- Rendering in parallel slices (`--from=`): empty `out/frames` first.
