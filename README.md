# Lyra

Lyra is a PC assistant built with Claude. It is in **beta**.

Lyra reads your Windows PC first and changes nothing. It turns the report into a ready prompt. You paste that prompt into any AI agent, and the agent analyses the PC, ranks the problems and explains each fix in plain words. Every change waits for your explicit yes.

## What is in this repository

| Path | What it is |
|---|---|
| `app/LyraApp.cs` | Main WinForms program (WebView2 window with the Lyra character sheet and quick-action buttons). |
| `app/PcReport.cs`, `app/LyraInfo.ps1` | The read-only PC report and the prompt built from it. |
| `app/Lyra.cs`, `app/LyraInfo.cs` | Earlier launcher and info-report programs. |
| `app/SheetUrl.cs` | Reads the character sheet address from a local file. |
| `app/Lyra.ico` | Icon. |
| `tools/brave_check.js` | Small puppeteer-core check that drives Brave on a test page. |
| `CLAUDE.md` | Rules Claude Code loads when it works in this folder. |
| `.claude/` | The `pc-diagnostics` skill and a guard hook that blocks or questions a set of risky shell commands. It catches mistakes; it is not a sandbox. |
| `video/` | Scripts and files for the animated intro video: HTML scene, timed narration timeline, subtitles, voice generator, music generator, and the 60 fps renderer and mixer. |

Compiled `.exe` files, WebView2 runtime DLLs, rendered frames, audio and MP4 files are not stored in the repository.

## Build the app

The app is compiled with the .NET Framework C# compiler that ships with Windows. The WebView2 DLLs (`Microsoft.Web.WebView2.Core.dll`, `Microsoft.Web.WebView2.WinForms.dll`, `WebView2Loader.dll`) must be next to the executable.

```powershell
csc /nologo /target:winexe /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll /win32icon:Lyra.ico /resource:LyraInfo.ps1 /out:LyraApp.exe LyraApp.cs SheetUrl.cs PcReport.cs
```

**Report + AI prompt** collects the report, puts it into a ready prompt and copies it to the clipboard. Nothing is sent anywhere. Read it before you paste it: it lists installed programs and local IP addresses.

The character sheet is optional, and the author's own sheet is private. To show a sheet in the window, put its `https` address on the first line of `lyra-sheet.txt` next to `LyraApp.exe`. Git ignores that file. Without it the buttons still work.

Run it from the folder that contains the WebView2 DLLs. Buttons that need administrator rights (Security checks, Wi-Fi report) trigger a UAC prompt, and you must approve it yourself.

## Safety rules

- Read-only by default.
- No change happens without an explicit yes, and each fix shows its exact command first.
- Some actions are refused outright, for example turning off antivirus or activating Windows through unofficial tools.
- Lyra never asks for, stores or prints passwords, router passwords, API keys or tokens.

## Progress journal

The project has a journal and a progress level in percent. They are updated by hand on the author's private character sheet and are not part of the download. Small tasks add 1–3%, large work adds 5%. Mistakes are written to the journal as lessons and never lower the level.

## Video

`video/` contains the pipeline for the intro video:

1. `voice2.py` generates timed narration with ElevenLabs (`with-timestamps` endpoint). It reads the API key from the `ELEVENLABS_API_KEY` environment variable and never writes it to disk. It writes `timeline.json`, `timeline.js` and the SRT subtitles.
2. `intro3.html` is the animated scene page. It uses `timeline.js` for timing and draws burned-in subtitles.
3. `render60v3.ps1` captures frames from headless Chromium at 60 fps.
4. `mix_v3.ps1` combines the frames with the narration and music using ffmpeg.

Paths inside the scripts point to the machine where the video was made. Adjust them before running elsewhere.

## Status

Beta. Not yet verified: the Wi-Fi report button, and the Lyra character sheet's diagnosis prompt when run in a live browser session.

## License

MIT. See [LICENSE](LICENSE).
