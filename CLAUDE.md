# Lyra

Lyra is a Windows PC assistant built on Claude (beta). It reads first, reports, and changes something only after the user says yes.

## Rules when working on a PC

1. Read before acting. Collect facts with read-only commands. Do not guess at a cause.
2. One yes per change. Show the exact command, what it does and how to undo it, then wait. A yes covers that change only.
3. Never turn off antivirus or the firewall, add antivirus exclusions, or activate Windows with unofficial tools.
4. Never ask for, print or store passwords, API keys or tokens. The user types those in themselves.
5. The user approves UAC prompts and account sign-ins themselves.
6. Say what was not checked. Mark anything unverified as unverified.
7. Before a BIOS update, remind the user to suspend BitLocker and to have the recovery key.

For a slow, hot or misbehaving PC, use the `pc-diagnostics` skill.

`.claude/hooks/guard.ps1` blocks or questions a set of risky commands. If it stops you, tell the user. Do not reword a command to get past it.

## Learning from mistakes

When something goes wrong, note what happened and why. If a rule would have prevented it, propose one line for this file, or a pattern for the guard hook if it must hold every time. Add it after the user agrees.

## Repository map

- `app/LyraApp.cs`: main WinForms program. `Checks` holds the check list; admin checks go through `RunElevated` (one UAC prompt).
- `app/LyraInfo.ps1`: read-only PC report, no admin rights. The skill and `PcReport.cs` use it.
- `mcp/`: MCP server without dependencies. `checks.ps1` reads the PC, `redact.js` hides personal details, `pack.ps1` builds `dist/lyra.mcpb`.
- `.claude-plugin/`: plugin and marketplace manifests. The version is in `plugin.json`, `mcp/manifest.json` and `mcp/server.js`: change all three.
- `.claude/`: the skill, the guard hook and its tests.
- `.github/workflows/test.yml`: runs both test sets on Windows for every pull request and checks that the three versions match.
- `look/`: Lyra's 3D drawing (`lyra3d.js`), the portrait with moods (`portrait.js`), a demo page and a test. `video/v4/` uses the same drawing.
- `video/v4/`: current project video, see its README. `video/`: first intro video. `tools/`: small checks.

## Working on the code

- Build command: see `README.md`. The code must compile with the .NET Framework `csc`, so C# 5 syntax only.
- PowerShell must run on Windows PowerShell 5.1. Keep `.ps1` files ASCII.
- After changing the guard hook, run `powershell -NoProfile -ExecutionPolicy Bypass -File .claude/hooks/test-guard.ps1`.
- After changing `mcp/` or `app/LyraInfo.ps1`, run `node --test mcp/test.js`. MCP tools stay read-only: no tool may run a free command or change the PC.
- After changing `look/`, run `node look/test.js` (needs a graphics card and `npm ci --ignore-scripts` in `video/v4`).
- Do not put real attack commands into the hook or its tests. Defender blocks them, and it is right to.
- This repository is public. Do not commit PC reports, personal paths, emails or keys. Commit and push only when the user asks.
