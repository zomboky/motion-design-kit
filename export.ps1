# export.ps1   usage: .\export.ps1 -Dir videos/<x> [-Fps 24] [-What mp4,gif,contact,loop]
# Turns <Dir>/out/frames/%04d.png into the deliverables from "Opus 5.5 Motion Lab".
param(
  [string]$Dir = '.',
  [int]$Fps = 24,
  [string[]]$What = @('mp4', 'contact')
)
$ErrorActionPreference = 'Stop'
$What = $What -split ','
Push-Location $Dir
try {
$in = 'out/frames/%04d.png'

if ($What -contains 'mp4') {
  # MP4 for an X post: H.264 High, yuv420p, starts playing at once
  ffmpeg -y -loglevel error -framerate $Fps -i $in -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 18 -movflags +faststart out/anim.mp4
  Write-Host 'out/anim.mp4'
}
if ($What -contains 'gif') {
  # GIF for an X Article: one palette for the whole clip, 1200 px wide
  ffmpeg -y -loglevel error -framerate $Fps -i $in -vf "scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" -loop 0 out/anim.gif
  Write-Host 'out/anim.gif'
}
if ($What -contains 'contact') {
  # Contact sheet: every 12th frame, 4 across, 3 down
  ffmpeg -y -loglevel error -framerate $Fps -i $in -vf "select='not(mod(n\,12))',scale=400:-1,tile=4x3" -frames:v 1 out/contact.png
  Write-Host 'out/contact.png'
}
if ($What -contains 'loop') {
  # Loop check: play it three times back to back and watch the seam
  ffmpeg -y -loglevel error -stream_loop 2 -i out/anim.mp4 -c copy out/loop_check.mp4
  Write-Host 'out/loop_check.mp4'
}
} finally { Pop-Location }
