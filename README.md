# Clawd Companion

A little orange pixel critter that lives on your Windows desktop: a desktop pet built in about an hour, inspired by Clawd.

> Unofficial fan project. Not affiliated with or endorsed by Anthropic.

![Clawd Companion demo: jetpack minimize, slam-dunk close, Magneto resize, Super Saiyan, old age, web surfing, weather, hoops and air hockey](docs/demo.gif)

**Needs:** Windows 10/11 and Node.js 18+. The window watcher compiles with the C# compiler that ships with Windows (.NET Framework 4).

**Run:** double-click `start.cmd`. The first run installs Electron and builds `helper\winwatch.exe`. Quit from the tray icon.

| You do | It does |
|---|---|
| Minimize a window | Straps on a jetpack and pushes the window down into the taskbar |
| Close a window | Grabs it, crumples it, slam-dunks it into a trash hoop |
| Resize a window | Teleports to the other side and "resizes" it with magnetic mind powers |
| Plug in the charger | Super Saiyan aura for 10 s |
| Unplug the charger | Turns old (beard, cane) for 10 s |
| Type anywhere | Types along on its tiny keyboard |
| Switch to Chrome | Surfs a wave across the screen for 10 s (at most every 20 s) |
| Drag it | Hangs from your cursor, drops when you let go |
| Click it 4x fast | Gets angry |
| Right-click it → What's the weather? | Temp / humidity / wind card + outfit (jacket under 62°F, shorts over 76°F, hoodie between) |
| Right-click it / tray icon | Menu: weather, Hoops, Air Hockey, test each animation, sound on/off |

Games: Esc quits. Hoops: click anywhere, pull back, release. Every action has synthesized arcade sounds (no audio files).

Weather uses [Open-Meteo](https://open-meteo.com) (no API key). The location is set in `main.js` (`weather()`, San Francisco by default).

## How it's built
- `main.js`: transparent click-through overlay, tray, weather fetch, spawns the watcher.
- `helper/winwatch.cs` → `winwatch.exe`: Windows event hooks (minimize, close, resize, foreground app, keypress *count only, never which key*, AC power). `start.cmd` builds it; manual rebuild:
  `C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /out:helper\winwatch.exe /r:System.Windows.Forms.dll helper\winwatch.cs`
- `renderer/core.js`: engine, critter, particles, input, drag. `renderer/app.js`: event → action routing. `renderer/sfx.js`: WebAudio chiptune sounds.
- One file per animation/game in `renderer/anims/` and `renderer/games/`. Module contract: `CONTRACT.md`.
- Preview any action offscreen to PNGs: `npx electron . --test=dunk --times=0.5,1,2 --out=shots/dunk`
