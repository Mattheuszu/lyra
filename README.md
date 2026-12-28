# Lyra

![Lyra, a pink 3D planet with a face, a ring and a small moon](docs/lyra.jpg)

Lyra is a PC assistant built with Claude. It is in **beta**.

Lyra reads your Windows PC first and changes nothing. It turns the report into a ready prompt. You paste that prompt into any AI agent, and the agent analyses the PC, ranks the problems and explains each fix in plain words. Every change waits for your explicit yes.

## What is in this repository

| Path | What it is |
|---|---|
| `app/LyraApp.cs` | Main WinForms program (WebView2 window with the Lyra character sheet and quick-action buttons). |
| `app/PcReport.cs`, `app/LyraInfo.ps1` | The read-only PC report and the prompt built from it. |
| `mcp/` | The MCP server: seven read-only checks that an AI app can call, the privacy filter, the tests and the bundle builder. |
| `.claude-plugin/` | Makes this repository a Claude Code plugin and its own marketplace. |
| `app/Lyra.cs`, `app/LyraInfo.cs` | Earlier launcher and info-report programs. |
| `app/SheetUrl.cs` | Reads the character sheet address from a local file. |
| `app/Lyra.ico` | Icon. |
| `look/` | Lyra herself: a 3D planet drawn by one WebGL2 shader, with 56 moods. Open `look/demo.html` in a browser. |
| `tools/brave_check.js` | Small puppeteer-core check that drives Brave on a test page. |
| `CLAUDE.md` | Rules Claude Code loads when it works in this folder. |
| `.claude/` | The `pc-diagnostics` skill and a guard hook that blocks or questions a set of risky shell commands. It catches mistakes; it is not a sandbox. |
| `video/v4/` | Sources of the project video: scenes, narration script, music generator and the 60 fps renderer. |
| `video/` | The same for the earlier intro video. |

Compiled `.exe` files, WebView2 runtime DLLs, rendered frames, audio and MP4 files are not stored in the repository.

## Build the app

The app is compiled with the .NET Framework C# compiler that ships with Windows. The WebView2 DLLs (`Microsoft.Web.WebView2.Core.dll`, `Microsoft.Web.WebView2.WinForms.dll`, `WebView2Loader.dll`) must be next to the executable.

```powershell
csc /nologo /target:winexe /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll /win32icon:Lyra.ico /resource:LyraInfo.ps1 /out:LyraApp.exe LyraApp.cs SheetUrl.cs PcReport.cs
```

**Report + AI prompt** collects the report, puts it into a ready prompt and copies it to the clipboard. Nothing is sent anywhere. Read it before you paste it: it lists installed programs and local IP addresses.

The character sheet is optional, and the author's own sheet is private. To show a sheet in the window, put its `https` address on the first line of `lyra-sheet.txt` next to `LyraApp.exe`. Git ignores that file. Without it the buttons still work.

Run it from the folder that contains the WebView2 DLLs. Buttons that need administrator rights (Security checks, Wi-Fi report) trigger a UAC prompt, and you must approve it yourself.

## Use Lyra from an AI app (MCP)

The MCP server lets a model read the PC by itself, so you do not have to paste a report. It runs on your PC, opens no network port and has no dependencies except Node.js 18 or newer.

| Tool | What it reads |
|---|---|
| `pc_report` | Windows, activation, board, BIOS, processor, memory, graphics, disks, network adapters |
| `current_load` | What uses the processor and memory right now |
| `disk_space` | Free space, temporary files, Downloads, Recycle Bin, page files |
| `recent_errors` | Windows errors and program crashes, grouped, 1 to 30 days back |
| `startup_programs` | What starts with Windows and what is switched off |
| `security_status` | Antivirus, tamper protection, firewall, UAC, Secure Boot, updates |
| `network_check` | Pings the router and 1.1.1.1, to show on which side a problem is |

**Claude Code**: the plugin adds the tools and the `pc-diagnostics` skill. While that skill is in use, the guard hook checks shell commands too.

```
/plugin install lyra --marketplace Mattheuszu/lyra
```

**Claude desktop app**: build the bundle, then double-click `dist\lyra.mcpb`.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File mcp\pack.ps1
```

**Google Antigravity and other apps that start local MCP servers**: add this to the app's MCP configuration, with your own path.

```json
{ "mcpServers": { "lyra": { "command": "node", "args": ["C:/path/to/lyra/mcp/server.js"] } } }
```

What it does not do:

- It has no tool that runs a free command, and it changes nothing. A model can only pick one of the checks above.
- Results go to the AI app you use, and from there to its model. The user name, the PC name, account IDs, email addresses, MAC addresses, local IPv4 addresses and all IPv6 addresses are replaced with labels first. This is best effort: program names and the text of Windows events stay readable.
- It does not work with apps that only accept a server on the internet.

Tests: `node --test mcp/test.js`. They start the real server and read the PC they run on. GitHub runs them on a clean Windows PC for every pull request.

## Safety rules

- Read-only by default.
- No change happens without an explicit yes, and each fix shows its exact command first.
- Some actions are refused outright, for example turning off antivirus or activating Windows through unofficial tools.
- Lyra never asks for, stores or prints passwords, router passwords, API keys or tokens.

## Progress journal

The project has a journal and a progress level in percent. They are updated by hand on the author's private character sheet and are not part of the download. Small tasks add 1–3%, large work adds 5%. Mistakes are written to the journal as lessons and never lower the level.

## Lyra's look

`look/lyra3d.js` draws Lyra with a single fragment shader, without 3D models or libraries. `look/portrait.js` puts her on a page: it reads a mood such as `open · smile · bob` and moves her face there. Without WebGL2 the page keeps its flat drawing.

Test: `node look/test.js`. It draws all 56 moods and needs a graphics card, so GitHub does not run it.

## Video

`video/v4/` holds the sources of the current project video. How to build it is in [video/v4/README.md](video/v4/README.md).

`video/` also keeps the pipeline for the first intro video:

1. `voice2.py` generates timed narration with ElevenLabs (`with-timestamps` endpoint). It reads the API key from the `ELEVENLABS_API_KEY` environment variable and never writes it to disk. It writes `timeline.json`, `timeline.js` and the SRT subtitles.
2. `intro3.html` is the animated scene page. It uses `timeline.js` for timing and draws burned-in subtitles.
3. `render60v3.ps1` captures frames from headless Chromium at 60 fps.
4. `mix_v3.ps1` combines the frames with the narration and music using ffmpeg.

Paths inside these older scripts point to the machine where the video was made. Adjust them before running elsewhere.

## Status

Beta. The MCP server was tested on one Windows 11 PC with Claude Code and the MCP Inspector (old and current protocol). Not yet verified: installing the bundle in the Claude desktop app, Google Antigravity, the Wi-Fi report button, and the Lyra character sheet's diagnosis prompt when run in a live browser session.

## Made with

Lyra is developed with **Claude Opus 5.6** in Claude Code: the MCP server, the plugin, the guard hook, the 3D look and the project video. The first two commits were made with Claude Haiku 5.5. Every commit names its model. The voice in the videos comes from ElevenLabs.

You do not need this model to use Lyra. The MCP server works with the model of your own AI app.

## License

MIT. See [LICENSE](LICENSE).
