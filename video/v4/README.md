# Project video, version 4

88 seconds, 1920x1080, 60 fps. Lyra changes from the old flat drawing to the 3D one and explains the project herself. The script, scenes, music and code were made with Claude Opus 5.6 in Claude Code, and the voice with ElevenLabs.

The film is a web page. `render(t)` in `film.js` draws the picture for any second `t`, so every picture can be made again and checked alone. Run `npm ci --ignore-scripts` once for the fonts, then open `film.html` in a browser to watch it without sound.

| File | What it does |
|---|---|
| `voice.py` | Makes the narration with ElevenLabs and writes `timeline.json` and `timeline.js`: scenes, subtitles and mouth timing. The key comes from `ELEVENLABS_API_KEY` and is never written to disk. |
| `film.html`, `film.js` | The scenes. Lyra and the sky come from `look/lyra3d.js`. |
| `audio.py` | Music and sound effects, made with numpy, and the mix with the voice. |
| `render.js` | Draws all pictures with several browsers at once. |
| `frames.js` | Saves single moments, for example `node frames.js 9.62 49`. |
| `build.js` | Runs everything after the narration and writes `out/lyra.mp4` and `out/lyra.srt`. |

## Build it

You need Windows, a graphics card, Node.js, Python with numpy, ffmpeg, and a Chromium browser. The scripts use Playwright's headless Chromium if it is installed. Otherwise set `LYRA_BROWSER` to the path of your browser. Keep the repository in a folder with a short path: Windows does not open the font files when the full path is longer than 260 characters.

```powershell
npm ci --ignore-scripts
python voice.py
node build.js
```

`python voice.py` uses about 1,100 ElevenLabs characters. The narration, the pictures and the finished video are not stored in this repository.

The conversation in the film is an example, and the name and account ID in the privacy scene are made up. Fonts: Unbounded, Manrope and JetBrains Mono, all under the SIL Open Font License.
