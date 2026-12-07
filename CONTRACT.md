# Screen Mate – module contract (read fully, it's short)

Electron overlay: a transparent, click-through, always-on-top canvas covering the primary screen. A small orange
pixel critter (Clawd-inspired) wanders along the floor (top of the taskbar). All drawing is Canvas 2D in
`renderer/core.js` (DO NOT EDIT core.js, app.js, index.html, main.js, preload.js — if you need a core change,
say so in your final report). You own exactly ONE file. Plain browser JS, no imports, no npm packages.

## Your file registers one action
```js
SM.registerAction('name', (params) => {
  // set up state here
  return {
    update(dt, t) { /* t = seconds since start. move SM.critter, set pose. return true when finished */ },
    drawBehind(ctx) { /* optional, drawn before the critter */ },
    drawFront(ctx)  { /* optional, drawn after the critter */ },
    end() { /* optional cleanup; core then resets pose & releases mouse */ },
  };
}, { test: () => ({ /* params used by the tray "Test" item and the PNG harness */ }) });
```
Only one action runs at a time (a new event replaces it). Errors are caught and end the action.
`SM.addEffect({update(dt)->done, drawBehind, drawFront, end})` runs a concurrent cosmetic layer (e.g. an aura
that keeps glowing while another action runs). Effects survive action changes.

## Globals (window.SM)
- `SM.W, SM.H` overlay size in CSS px. `SM.floorY` = y of the floor (taskbar top). `SM.time` seconds.
- `SM.critter`: `{x, y, vx, vy, facing, scale, hidden, color, tint, glow, glowColor, pose}`. `x` = centre, `y` = FEET.
  Body is 12u wide × 8u tall on 2u legs, `u = SM.u()` (= 5px × scale). Set `onGround=false` if you leave it in the air
  at the end (idle applies gravity and lands it).
- `pose`: `{armL:{a,len}, armR:{a,len}, eyes, tilt, squash, walking, legPhase, lookX, lookY}`.
  Arm `a` is an ABSOLUTE screen angle in radians (0 = right, PI/2 = down, -PI/2 = up); `len` in u (rest 2, stretch up to ~6).
  `eyes`: 'open' | 'closed' | 'happy' | 'angry' | 'wide'. `squash` scales height around the feet. `tilt` radians.
- `SM.critterBox()` → `{left,right,top,bottom,cx,cy}`; `SM.shoulder('L'|'R')`, `SM.hand('L'|'R')` → `{x,y}`;
  `SM.aimArm(side, x, y)`.
- `SM.walkTo(dt, x, speed=260)` → true on arrival (animates legs). `SM.arc(ax,ay,bx,by,h,t)` → parabola point.
- `SM.ease.{linear,inQuad,outQuad,inOutQuad,inCubic,outCubic,inOutCubic,outBack,inBack,outElastic}`,
  `SM.lerp, SM.clamp, SM.rand, SM.dist`.
- Particles: `SM.fx.spawn({x,y,vx,vy,life,size,color,gravity,drag,shape:'sq'|'circle'|'spark',glow,grow})`,
  `SM.fx.burst(x,y,n,{...same, minSpeed,maxSpeed})`, `SM.fx.ring(x,y,color,maxR,life,width)`.
- `SM.say(text, ms)` speech bubble.
- Input (games): `SM.capture(true, true)` makes the overlay take mouse input (modal; Esc / end() releases it).
  `SM.input = {x, y, down, justDown, justUp, vx, vy}`. Core releases capture when your action ends.
- OS state: `SM.sys.resize = {active, hwnd, startRect, rect}` (live while the user resizes a window; rect = {x,y,width,height}
  overlay coords). `SM.sys.ac` = on charger.

## Events → actions (app.js)
- Window minimized / closed → `SM.run('dunk', {rect:{x,y,width,height}, title, kind:'minimize'|'close'})`. The real
  window is already gone when this starts, so draw a stand-in of it at `rect` to "grab".
- User starts resizing a window → `SM.run('magneto', {})`; read `SM.sys.resize.rect` every frame, finish soon after
  `SM.sys.resize.active` goes false.
- Charger plugged in → `SM.run('saiyan', {})`, lasts 10 s total.
- Menu → `SM.run('hoops')` / `SM.run('airhockey')`; games end on Esc (core stops the action) or by returning true.

- User types anywhere (no key contents, just a tick per keydown) → `SM.emit('key')`; if nothing else is running,
  app.js does `SM.run('typing', {})`. Listen with `SM.on('key', fn)` (register once at file load).
- Chrome comes to the foreground → `SM.run('surf', {})` (10 s). Charger unplugged → `SM.run('oldage', {})` (10 s).

## v2 additions (Claude integration, placement, sizes)
- The critter may live ANYWHERE now: user setting "stay where I put it" parks it mid-air at `SM.home = {x, y}` (feet).
  Use `SM.groundY()` (= `SM.home.y` when parked, else `SM.floorY`) instead of `SM.floorY` for "the ground under it".
  When your action ends, core flies the critter back home by itself — don't fight that.
- Sizes: `SM.critter.scale` is 0.7 / 1 / 1.5 (S/M/L) and is kept by core. Always size props with `SM.u()`, never fixed px
  for things attached to the body. Text/cards can stay fixed px.
- `SM.settings` = `{size, mode:'roam'|'stay', chill, quotaAlertFrom, threadOpen:'app'|'terminal'}` (read-only for you).
- `SM.claude` = live Claude state: `{busy, quota:{five_hour:{pct, resetsAt}, seven_day:{pct, resetsAt}}}`.
- Clickable things you draw: `const off = SM.addHotspot({ rect: () => ({x, y, w, h}), onClick: () => {...} })` — core makes
  the overlay take the click there; call `off()` in end(). (E.g. a notification bubble the user clicks.)
- Persistent looks owned by modules but switched by app.js: `SM.setWeak(level 0..1)` (quota.js), `SM.setWall(bool)` (quotawall.js).

## Sound (arcade / chiptune)
`SM.sfx(name, {vol, pitch})` plays a one-shot; `SM.sfxLoop(name)` returns `{stop()}` for a hum. Both are safe no-ops
until sfx.js loads. Use ONLY these names: jump, land, step, grab, crumple, whoosh, slam, swish, cheer, boo, teleport,
zap, beam (loop), powerup, boom, aura (loop), bounce, hit, goal, win, lose, type, click, splash, wave (loop), oof,
pop, blip, coin, creak. Call them at the key beats of your animation (not every frame). Always stop loops in end().

## See your frames (do this!)
From `D:\helperV\screenmate`:
`npx electron . --test=<name> --times=0.3,0.8,1.5,2.5 --out=shots\<name>` → PNGs at those sim-times (1280×720,
floorY 672, critter starts at x=640, opaque background). Read the PNGs to check the look. Renderer errors print as
`[renderer] ...`. `--params={...json}` overrides `test()` params. To simulate a live resize or mouse in tests, do it inside
your `test()` params (e.g. pass a `simulate` function your update calls when present) — never touch core.
Ignore the "console-message arguments are deprecated" warning.
