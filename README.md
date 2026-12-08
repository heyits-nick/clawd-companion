# Clawd Companion

A little pixel critter that lives on your screen and is your sidekick for Claude. It tells you when Claude needs you, keeps an eye on your usage, and reacts to what you do on your computer with fun arcade animations. Inspired by Clawd.

Made by Nikhil Shankar ([@heyits-nick](https://github.com/heyits-nick)).

> Unofficial fan project. Not affiliated with or endorsed by Anthropic.

![Clawd Companion demo: jetpack minimize, slam-dunk close and air hockey, then a grid of 16 more: Super Saiyan, getting weak, Claude alert, surfing, typing along, thinking, working, compacting, limit wall, energy drink, window resize, old age, angry, hoops, weather and chilling](docs/demo.gif)

**Needs:** Node.js 18+, and Windows 10/11 or macOS (not every feature runs on Mac yet, see below). On Windows the window watcher compiles with the C# compiler that ships with Windows (.NET Framework 4).

**Run on Windows:** double-click `start.cmd`. The first run installs Electron and builds `helper\winwatch.exe`. Quit from the tray icon.

**Run on Mac:** in Terminal, run `./start.sh` from this folder. The first run installs Electron. Quit from the menu bar icon.

**On Mac:** the Claude sidekick (alerts, usage, the three buttons, opening threads), dragging and parking it, the games, weather, the idle animations and the charger animations all run there. Reacting to windows (minimize, close, resize), typing along with you, surfing when you open Chrome, and starting dictation for you are Windows-only for now (on Mac the mic button opens a new chat, then you click the mic). Mac support is new and hasn't been tried on a real Mac yet: an automated Mac check makes sure it installs, starts and draws every animation. If something looks off, open an issue with `clawd.log` from this folder. PRs that bring the rest to Mac are very welcome.

| You do | It does |
|---|---|
| Minimize a window | Straps on a jetpack and pushes the window down into the taskbar |
| Close a window | Grabs it, crumples it, slam-dunks it into a trash hoop |
| Resize a window | Teleports to the other side and "resizes" it with magnetic mind powers |
| Plug in the charger | Super Saiyan aura for 10 s |
| Unplug the charger | Turns old (beard, cane) for 10 s |
| Type anywhere | Types along on its tiny keyboard, and the letters you type fly out of it (hidden in password boxes; turn off with *Show the keys I type*) |
| Switch to Chrome | Surfs a wave across the screen for 6 s (at most every 20 s) |
| Drag it | Hangs from your cursor, drops when you let go |
| Click it 4x fast | Gets angry |
| Right-click it → What's the weather? | Temp / humidity / wind card + outfit (jacket under 62°F, shorts over 76°F, hoodie between) |
| Right-click it / tray icon | Menu: weather, Hoops, Air Hockey, size, movement, chill, quota alerts, test each animation, sound on/off, show the keys I type |
| Drop it anywhere (Movement: *Stay where I put it*) | Stays put: sides, top, middle. A fast throw still drops it |
| Leave it alone for 20 s | Chills: hot tub with a drink, beach chair tanning, or putting golf (menu toggle) |

### Buttons beside it
Three small buttons fade in when your mouse is near:
- **New chat**: opens a new Claude chat in the Claude app.
- **Mic**: opens a new chat and starts Claude's own dictation (Ctrl+D). Claude has no way to start *voice mode* from outside the app, so this is dictation. The keys are sent only if the Claude app is in front at that moment. On Mac it opens the new chat and you click the mic.
- **Threads**: your recent Claude Code sessions. Opens them in the Claude app (`claude://resume?session=…`) or in a terminal (`claude --resume …`); pick under *Open threads in*.

### Claude Code integration (clawd-bridge mod)
The `clawd-bridge` mod sends Claude Code events to the critter over `127.0.0.1:47321`, and nothing leaves your machine. Install it once:

```
claude plugin marketplace add <path-to-this-repo>/clawd-bridge
claude plugin install clawd-bridge@clawd-companion
```

Tested with Claude Code 2.1.335 (the version inside the Claude desktop app). An older terminal `claude` (2.1.263) loads the mod but sends no events. Run `claude update` if your terminal sessions don't wake the critter.

| Claude does | It does |
|---|---|
| Thinks | Taps its chin with three bouncing dots |
| Uses tools / runs background work | Nerdy smart glasses, typing on a little laptop |
| Needs permission, input, a dialog, or asks a question | Its own gesture + a speech card; click the card to open that thread |
| Errors, refuses, finishes a long turn, or a background agent finishes | Its own gesture + card |
| Compacts the conversation | 8 s hydraulic press |
| 5-hour / weekly limit passes your threshold (default 80%) | Quota card, then again every 5% |
| 90–99% used | Gets weaker and paler with every percent |
| 100% used | A wall appears; your next prompt makes it run into it |
| Limit resets | Cracks an energy drink, chugs it, flexes, eyes glow |

Games: Esc quits. Hoops: click anywhere, pull back, release. Every action has synthesized arcade sounds (no audio files).

Weather uses [Open-Meteo](https://open-meteo.com) (no API key). The location is set in `main.js` (`weather()`, San Francisco by default).

## How it's built
- `main.js`: transparent click-through overlay, tray, weather fetch, spawns the watcher.
- `helper/winwatch.cs` → `winwatch.exe`: Windows event hooks (minimize, close, resize, foreground app, keypresses, AC power). The typed letter is passed only to the overlay to draw it, never stored or sent anywhere. It is left out for shortcuts (Ctrl/Alt/Win), for password boxes (via UI Automation; if that can't tell, letters stay hidden) and while a password manager or Windows sign-in prompt is in front. *Show the keys I type* in the menu turns letters off entirely. Known gap: a terminal password prompt (ssh, sudo) looks like normal typing, so turn the option off before typing one while screen sharing. `start.cmd` builds it (and rebuilds it after a `git pull` changes the source); manual rebuild:
  `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /target:winexe /out:helper\winwatch.exe /r:System.Windows.Forms.dll /r:C:\Windows\Microsoft.NET\Framework64\v4.0.30319\WPF\UIAutomationClient.dll /r:C:\Windows\Microsoft.NET\Framework64\v4.0.30319\WPF\UIAutomationTypes.dll helper\winwatch.cs`
- `renderer/core.js`: engine, critter, particles, input, drag, placement, sizes. `renderer/app.js`: event → action routing and priorities. `renderer/buttons.js`: the three buttons. `renderer/sfx.js`: WebAudio chiptune sounds.
- `clawd-bridge/`: the Claude Code mod (`hooks/register.ts`) that posts session events to the local event server in `main.js`.
- One file per animation/game in `renderer/anims/` and `renderer/games/`. Module contract: `CONTRACT.md`.
- Preview any action offscreen to PNGs: `npx electron . --test=dunk --times=0.5,1,2 --out=shots/dunk`

## Contributing
Want to improve it or add a feature (a new animation, a game, the window reactions and typing on Mac, Linux support, more Claude events)? Pull requests are welcome, and I'd be happy to look into them. For something big, open an issue first so we can talk it through. To add an animation, follow `CONTRACT.md` and preview it with the `--test` command above.

If you use it or like it, don't forget to star the repo ⭐

## License
[MIT](LICENSE) © 2026 Nikhil Shankar
