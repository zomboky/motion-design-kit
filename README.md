# Motion Design Kit

Make motion design videos from code, with [Claude Code](https://code.claude.com/docs). Describe the video in plain words; Claude writes the animation; two scripts turn it into an MP4 or a GIF.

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
| [Claude Code](https://code.claude.com/docs) (Claude subscription or API key) | writing the animations | |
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

Install Claude Code as described in the [official documentation](https://code.claude.com/docs) (desktop app or terminal).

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

## Connect Claude Code

Opening Claude Code inside the repository folder is enough: it reads the rules in [`.claude/CLAUDE.md`](.claude/CLAUDE.md).

To ask for a video **from any other project**, also install the skill. Run this from the repository folder:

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

1. **Content.** Claude reads the project sources. Numbers are computed by a script into `data.js`, not typed by hand.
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
.claude/CLAUDE.md        rules read by Claude
skill/motion-design/     Claude Code skill (optional install)
render.mjs               page -> PNG frames
stills.mjs               review pictures, per scene
export.ps1               frames -> MP4 / GIF / contact sheet
tts.mjs                  voice-over
motion.js                reference easings and springs
videos/00-demo/          minimal example to copy
videos/01-presentation/  source of the GIF above
docs/                    demo GIF, PDF setup guide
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
