# Motion Design Kit

Make motion design videos from code, with the AI assistant of your choice. Describe the video in plain words; the AI writes the animation; two scripts turn it into an MP4 or a GIF.

[Installation](#installation) · [Use with any AI](#connect-an-ai-assistant) · [Options](#options)

![Demo animation made with this kit](docs/demo.gif)

*This GIF was made with the kit. Its source is [`videos/01-presentation/anim.html`](videos/01-presentation/anim.html).*

## How it works

```
request  ->  anim.html (HTML + SVG + Canvas)  ->  PNG frames (Playwright)  ->  MP4 / GIF (ffmpeg)
```

The video is a web page that can draw any instant `t`. A headless browser captures one picture per frame, and ffmpeg assembles them. No video editor needed.

## Requirements

| Tool | Used for | Tested version |
|---|---|---|
| [Git](https://git-scm.com/) | getting this repository | any recent |
| [Node.js](https://nodejs.org/) | running the scripts | 24 |
| [Playwright](https://playwright.dev/) + Chromium | capturing frames | 1.64+ |
| [ffmpeg](https://ffmpeg.org/) (with ffprobe) | building video and audio | 9.0 |
| An AI assistant ([see the list](#connect-an-ai-assistant)) | writing the animations | |
| Python (optional) | computing the numbers shown in a video | 3.12 |
| Gemini API key (optional) | voice-over | |

The instructions below are for **Windows 10/11 with PowerShell**. macOS and Linux have not been tested.

## Installation

### 1. Install the tools

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
```

Then **close the terminal and open a new one**, so the new commands are found.

Install the AI assistant to be used, following its own documentation.

### 2. Allow local PowerShell scripts

Windows blocks scripts by default, including `npm`. This allows local scripts for the current user only:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### 3. Get the kit

```powershell
git clone https://github.com/zomboky/motion-design-kit.git "$HOME\motion-design"
```

```powershell
cd "$HOME\motion-design"
```

```powershell
npm install
```

```powershell
npx playwright install chromium
```

### 4. Check the installation

Each command should print a version number:

```powershell
node -v
```

```powershell
ffmpeg -version
```

```powershell
ffprobe -version
```

## First render

Run these from the repository folder.

**Preview one picture per scene.** The command also prints the video length in seconds.

```powershell
node stills.mjs videos/00-demo/anim.html
```

**Render all frames.** Arguments: page, length in seconds, frames per second, width, height.

```powershell
node render.mjs videos/00-demo/anim.html 9.9 30 1920 1080
```

**Build the video.**

```powershell
powershell -File export.ps1 -Dir videos/00-demo -Fps 30 -What mp4,gif
```

The results are `videos/00-demo/out/anim.mp4` and `anim.gif`. If this works, the whole pipeline works.

## Connect an AI assistant

The rules of the pipeline live in one file, [`AGENTS.md`](AGENTS.md). Open the assistant **inside the repository folder** and ask for a video.

| Assistant | How it gets the rules |
|---|---|
| [Claude Code](https://code.claude.com/docs) | `.claude/CLAUDE.md`, which imports `AGENTS.md` |
| OpenAI Codex, Cursor, GitHub Copilot, Google Antigravity CLI | read `AGENTS.md` |
| Gemini CLI | `GEMINI.md`, which imports `AGENTS.md` |
| Other coding agents | ask: "Read AGENTS.md, then make a video about ..." |
| Chat only (ChatGPT, Claude, Gemini, Le Chat, local models...) | paste [`prompts/chat-prompt.md`](prompts/chat-prompt.md), save the answer as `videos/<name>/anim.html`, then run the render commands |

The kit has been built and used with Claude Code. The other routes follow each tool's usual convention but have not been tested.

### Claude Code skill (optional)

To ask Claude Code for a video **from any other project**, install the skill. Run this from the repository folder:

```powershell
$dest = "$env:USERPROFILE\.claude\skills\motion-design"
New-Item -ItemType Directory -Force $dest
$text = (Get-Content skill\motion-design\SKILL.md -Raw -Encoding UTF8).Replace('__ROOT__', $PWD.Path)
[IO.File]::WriteAllText("$dest\SKILL.md", $text)
```

Then start a new Claude Code session. Allow access to the kit folder when Claude asks.

## Make a video

Example request:

> Make a one-minute motion design video presenting the progress of this project.
> Audience: non-specialists. Dark background, one accent colour, no voice-over.
> Show me the scene plan before writing any code.

What happens next:

1. **Content.** The AI reads the project sources. Numbers are computed by a script into `data.js`, not typed by hand.
2. **Brief.** `brief.md` sets goal, size, length, colours, motion and scenes.
3. **Animation.** `anim.html` is written from the demo. Opening it in a browser plays a looping preview.
4. **Review on stills.** Fast, before any full render. Expect two or three rounds.
5. **Render and export.** The commands above.

Precise feedback works best: "scene s02: the legend is hidden behind the chart" rather than "it looks off". Check every number and sentence before sharing a video.

## Write a scene by hand

```html
<section class="scene" data-id="s03" data-min="6">
  <div class="title" data-fx="rise" style="top:200px">Title</div>
  <div class="p" data-fx="fade" data-read="2" style="top:360px">Detail</div>
</section>
```

| Attribute or object | Meaning |
|---|---|
| `data-fx` | `rise` (text rises from behind a mask) or `fade`. Elements appear one after another. |
| `data-read` | Seconds before the next element (default: 0.3 s per word + 0.5 s). |
| `data-min` | Minimum scene length in seconds. |
| `B.s03` / `U.s03(t)` | Custom animation: build once, then update. `t` counts from the start of the scene. |

**The one rule:** the same `t` must always give the same picture. No timers, no free-running CSS animations, no unseeded randomness.

## Options

### Video player

A playback bar can sit under the preview: play/pause, seek bar with one mark per scene, time, speed, loop and full screen. It only shows when the page is opened in a browser, **never in the exported video**.

![Playback bar under the preview](docs/player.png)

It is already on in the demo. To add it to another page, put this line before the page's own script:

```html
<script src="../../player.js" data-position="bottom"></script>
```

| Option | Values | Default |
|---|---|---|
| `data-position` | `bottom`, `top` | `bottom` |
| `data-autoplay` | `true`, `false` | `true` |
| `data-loop` | `true`, `false` | `true` |
| `data-chapters` | `true`, `false` (scene marks on the seek bar) | `true` |
| `data-accent` | any CSS colour, for example `#5CC8D7` | `#FF6B3D` |

Keyboard: `Space` play/pause, `Left` / `Right` jump 5 s, `F` full screen. A page that has its own preview loop must skip it when `window.PLAYER` is set (the demo shows how).

### Format and rendering

`node render.mjs <page> <seconds> <fps> <width> <height>`

| Option | Effect |
|---|---|
| `1920 1080` | Landscape |
| `1080 1080` | Square (default when width and height are left out) |
| `1080 1920` | Vertical |
| `30` or `60` fps | Standard or extra smooth (twice the render time) |
| `--from=12` | Re-render only from second 12 |
| `--gpu` | Use the graphics card, for WebGL or three.js pages |

The page layout must be designed for the chosen size: the demo is laid out for 1920 × 1080.

### Export

`powershell -File export.ps1 -Dir videos/<name> -Fps 30 -What mp4,gif`

| `-What` | Output in `out/` |
|---|---|
| `mp4` | `anim.mp4` (H.264) |
| `gif` | `anim.gif`, 1200 px wide |
| `contact` | `contact.png`, a sheet of the first frames |
| `loop` | `loop_check.mp4`, the video three times in a row, to check the seam (needs `mp4`) |

### Review

| Command | Shows |
|---|---|
| `node stills.mjs <page>` | The end of every scene |
| `node stills.mjs <page> s02 --at=mid,end` | Chosen instants of one scene (`mid`, `end`, `0.25`, `+3` seconds) |
| `anim.html?t=2.5` in a browser | The exact frame at 2.5 s |

### Animation and look

| Option | Where |
|---|---|
| Entrance effect, reading time, scene length | `data-fx`, `data-read`, `data-min`, `data-tail` in the page ([Write a scene by hand](#write-a-scene-by-hand)) |
| Easings, springs, stagger delays | Reference values in `motion.js`, to copy into the page |
| Colours, font, banned effects | `LOOK` and `BANNED` lines of `brief.md`, or simply say it in the request |

### Voice-over

| Option | Effect |
|---|---|
| `voice`, `style`, `model` in `voice.json` | Choose the voice and how it speaks |
| `--mux` | Mix the voice into `out/anim.mp4` |
| `--timeline` | Compute scene lengths from the voice and write `timing.js` (the page must read it) |
| `--force` | Generate every clip again |
| `--offline` | No API call: use the WAV files already in `out/voice/` |

## Voice-over (optional)

1. Create a key at [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `.env.example` to `.env` and paste the key. Never share or commit this file (it is already in `.gitignore`).
3. Write the narration in `videos/<name>/voice.json`, one segment per scene (see the demo).
4. After exporting the MP4:

```powershell
node tts.mjs videos/00-demo
```

```powershell
node tts.mjs videos/00-demo --mux
```

The result is `out/anim_voice.mp4`. The text is sent to Google, so keep confidential content out of it. The free tier limits the number of clips per day; generated clips are cached.

**Another voice AI** (or a recorded voice) works too, without a Gemini key: save one WAV per segment as `videos/<name>/out/voice/<id>.wav`, then run:

```powershell
node tts.mjs videos/00-demo --offline --mux
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| `ffmpeg` or `node` not recognised | Open a new terminal after installing. |
| `running scripts is disabled on this system` | See step 2 of the installation. |
| `Executable doesn't exist` | Run `npx playwright install chromium`. |
| `Cannot find package 'playwright'` | Run `npm install`, then run the scripts from the repository folder. |
| Blank or frozen picture | JavaScript error: `stills.mjs` prints it as `pageerror`. |
| Wrong font | Google Fonts need an internet connection during rendering. |
| Square 1080 × 1080 video | Width and height were left out of the `render.mjs` command. |
| An imported `.js` module is ignored | ES modules are blocked over `file://`: put the code inside the page. |

## Repository layout

```
AGENTS.md                rules read by AI assistants
.claude/CLAUDE.md        points Claude Code to AGENTS.md
GEMINI.md                points Gemini CLI to AGENTS.md
prompts/chat-prompt.md   prompt for chat assistants
skill/motion-design/     Claude Code skill (optional install)
render.mjs               page -> PNG frames
stills.mjs               review pictures, per scene
player.js                optional playback bar
export.ps1               frames -> MP4 / GIF / contact sheet
tts.mjs                  voice-over
motion.js                reference easings and springs
videos/00-demo/          minimal example to copy
videos/01-presentation/  source of the GIF above
docs/                    images, PDF setup guide
```

To rebuild the GIF above:

```powershell
node render.mjs videos/01-presentation/anim.html 16.5 20 1920 1080
```

```powershell
powershell -File export.ps1 -Dir videos/01-presentation -Fps 20 -What gif
```

## Credits

The method, the renderer `render.mjs` and the motion tokens in `motion.js` build on [Opus 5.5 Motion Lab](https://x.com/flxrnc/status/2105311836190978392) by @flxrnc.
