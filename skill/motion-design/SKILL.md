---
name: motion-design
description: Makes a code-rendered motion design video (HTML + SVG + Canvas to PNG frames, then MP4 or GIF, with Playwright and ffmpeg). Use whenever the user asks for a video, motion design, an animation, an MP4 or an animated GIF made from data or text.
---

# Code-rendered motion design video

Pipeline folder: `__ROOT__`. Read `__ROOT__\.claude\CLAUDE.md` first.

1. Read the sources in the user's project; recompute every number with `prep/prep_data.py` -> `data.js`.
2. Write `brief.md`; have the scene plan approved if the subject is ambiguous.
3. Create `videos/<nn>-<slug>/anim.html` from `videos/00-demo/anim.html`.
4. Render stills (`stills.mjs`), look at them, fix, and log each defect in `brief.md`.
5. Render (`render.mjs`) in the background, export (`export.ps1`), copy the MP4 under a clear name into the user's project.
