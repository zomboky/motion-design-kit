# Prompt for chat assistants without file access

Copy everything below the line into the chat, replace the last section with the request, and save the answer as `videos/<name>/anim.html`.

---

Write a motion design video as ONE HTML file. It will be captured frame by frame by a script, so follow this contract exactly.

- Canvas size 1920 x 1080, dark background, one accent colour.
- Every frame is a pure function of time. Expose `window.renderAt(t)` (t in seconds) that draws exactly that instant.
- No timers, no CSS animations or transitions, no Date.now, no unseeded Math.random.
- No ES modules and no libraries. Google Fonts are the only network request allowed.
- Set `window.DURATION` (seconds) and `window.SCENES` (a list of {id, a, b}: scene name, start, end).
- Set `window.__ready = true` only once fonts and DOM are ready.
- One idea per scene. Text stays on screen at least 0.3 s per word + 0.5 s and does not move while being read.
- No decorative gradients, glow or particles. Not everything appearing at once.
- Do not invent numbers: use only the ones given in the request.

Start from this skeleton and keep its last block unchanged:

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #0A0A0B; color: #EDEDEA; font-family: sans-serif; }
  h1 { position: absolute; left: 160px; top: 420px; font-size: 96px; margin: 0; }
</style>
</head>
<body>
<h1 id="title">Title</h1>
<script src="../../player.js"></script>
<script>
const clamp = (v) => Math.max(0, Math.min(1, v));
window.DURATION = 4;
window.SCENES = [{ id: 's01', a: 0, b: 4 }];
window.renderAt = (t) => {
  document.getElementById('title').style.opacity = clamp(t / 0.7);
};

// keep this block unchanged
window.__ready = false;
document.fonts.ready.then(() => {
  const q = new URLSearchParams(location.search);
  if (q.has('t')) window.renderAt(Number(q.get('t')));
  else if (!window.PLAYER) {
    const t0 = performance.now();
    const loop = (now) => { window.renderAt(((now - t0) / 1000) % window.DURATION); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  window.__ready = true;
});
</script>
</body>
</html>
```

Answer with the complete HTML file only.

## Request

(Describe the video here: subject, audience, length, colours, and every number or sentence that must appear.)
