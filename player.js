// player.js: optional playback bar for a video page. It never appears in rendered frames.
//
// Add it in anim.html BEFORE the page's own script:
//   <script src="../../player.js" data-position="bottom"></script>
//
// Options (data- attributes on that tag):
//   data-position="bottom" | "top"   where the bar sits          (default: bottom)
//   data-autoplay="false"            start paused                 (default: true)
//   data-loop="false"                stop at the end              (default: true)
//   data-chapters="false"            hide the scene markers       (default: true)
//   data-accent="#FF6B3D"            colour of the bar
//
// The page must expose window.renderAt(t), window.DURATION, window.SCENES and window.__ready.
(function () {
  const opt = document.currentScript.dataset;
  if (new URLSearchParams(location.search).has('t')) return;   // render and stills mode: no bar
  window.PLAYER = true;                                        // tells the page to skip its own preview loop

  const H = 56;
  const accent = opt.accent || '#FF6B3D';
  const top = opt.position === 'top';

  function start() {
    const D = window.DURATION;
    let t = 0, playing = opt.autoplay !== 'false', loop = opt.loop !== 'false', speed = 1, last = null;

    const bar = document.createElement('div');
    bar.id = 'player';
    bar.style.cssText = `position:fixed;left:0;right:0;${top ? 'top' : 'bottom'}:0;height:${H}px;display:flex;align-items:center;`
      + 'gap:12px;padding:0 14px;box-sizing:border-box;background:#141416;color:#EDEDEA;font:14px Consolas,monospace;user-select:none;z-index:10';
    const button = (label, title) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.title = title;
      b.style.cssText = `height:34px;min-width:48px;border:0;border-radius:6px;background:${accent};color:#0A0A0B;font:700 14px Consolas,monospace;cursor:pointer`;
      return b;
    };
    const bPlay = button('', 'Play / pause (Space)');
    const bSpeed = button('1x', 'Playback speed');
    const bLoop = button('loop', 'Loop on / off');
    const bFull = button('full', 'Full screen (F)');
    const track = document.createElement('div');
    track.id = 'player-track';
    track.style.cssText = 'position:relative;flex:1;height:34px;cursor:pointer;touch-action:none';
    track.innerHTML = '<div style="position:absolute;left:0;right:0;top:15px;height:4px;background:#2A2A2E"></div>'
      + `<div style="position:absolute;left:0;top:15px;height:4px;width:0;background:${accent}"></div>`;
    const fill = track.lastChild;
    if (opt.chapters !== 'false') {
      for (const s of window.SCENES.slice(1)) {
        const m = document.createElement('div');
        m.className = 'player-mark';
        m.title = s.id;
        m.style.cssText = `position:absolute;top:9px;width:2px;height:16px;background:#8E8E93;left:${(s.a / D) * 100}%`;
        track.appendChild(m);
      }
    }
    const time = document.createElement('span');
    time.id = 'player-time';
    time.style.cssText = 'min-width:110px;text-align:center;color:#8E8E93';
    bar.append(bPlay, track, time, bSpeed, bLoop, bFull);
    document.documentElement.appendChild(bar);   // outside <body>, so the zoom below does not scale the bar

    const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    function show() {
      window.renderAt(t);
      fill.style.width = (t / D) * 100 + '%';
      time.textContent = `${mmss(t)} / ${mmss(D)}`;
      bPlay.textContent = playing ? 'pause' : 'play';
      bLoop.style.opacity = loop ? 1 : 0.45;
    }
    function fit() {
      const s = Math.min(innerWidth / 1920, (innerHeight - H) / 1080);
      document.body.style.zoom = s;
      document.body.style.marginTop = top ? H / s + 'px' : '0';
    }
    const seek = (v) => { t = Math.max(0, Math.min(D - 0.01, v)); show(); };
    const toggle = () => { if (!playing && t >= D - 0.02) t = 0; playing = !playing; show(); };
    const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());

    bPlay.onclick = toggle;
    bLoop.onclick = () => { loop = !loop; show(); };
    bFull.onclick = full;
    bSpeed.onclick = () => { speed = { 1: 1.5, 1.5: 2, 2: 0.5, 0.5: 1 }[speed]; bSpeed.textContent = speed + 'x'; };
    const fromPointer = (e) => { const r = track.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * D); };
    track.onpointerdown = (e) => { track.setPointerCapture(e.pointerId); fromPointer(e); };
    track.onpointermove = (e) => { if (e.buttons) fromPointer(e); };
    addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); document.activeElement.blur(); toggle(); }
      if (e.code === 'ArrowRight') seek(t + 5);
      if (e.code === 'ArrowLeft') seek(t - 5);
      if (e.code === 'KeyF') full();
    });
    addEventListener('resize', fit);

    function tick(now) {
      if (playing && last !== null) {
        t += ((now - last) / 1000) * speed;
        if (t >= D) { if (loop) t %= D; else { t = D - 0.01; playing = false; } }
        show();
      }
      last = now;
      requestAnimationFrame(tick);
    }
    fit();
    show();
    requestAnimationFrame(tick);
  }

  (function wait() { if (window.__ready === true) start(); else requestAnimationFrame(wait); })();
})();
