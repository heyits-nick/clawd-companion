// Core engine: canvas, critter, actions/effects, particles, input. Agents: read CONTRACT.md, don't edit this file.
(() => {
  const SM = window.SM = {};
  const cvs = document.getElementById('c');
  const ctx = cvs.getContext('2d');
  const bridge = window.bridge || { info: () => null, onSys() {}, onCmd() {}, capture() {}, menu() {} };
  const info = bridge.info() || { width: innerWidth, height: innerHeight, workArea: { x: 0, y: 0, width: innerWidth, height: innerHeight - 48 }, test: null };
  SM.W = info.width; SM.H = info.height; SM.floorY = info.workArea.y + info.workArea.height; SM.testMode = !!info.test;
  const dpr = SM.testMode ? 1 : (window.devicePixelRatio || 1);
  cvs.width = SM.W * dpr; cvs.height = SM.H * dpr; cvs.style.width = SM.W + 'px'; cvs.style.height = SM.H + 'px';
  SM.ctx = ctx; SM.bridge = bridge; SM.time = 0;
  // ---------- settings / placement ----------
  SM.settings = Object.assign({ size: 'M', mode: 'roam', chill: true, quotaAlertFrom: 80, threadOpen: 'app' }, info.settings || {});
  SM.claude = { busy: false, quota: {} };
  SM.home = SM.settings.home ? { x: Math.min(Math.max(SM.settings.home.x, 20), SM.W - 20), y: Math.min(Math.max(SM.settings.home.y, 60), SM.floorY) } : null; // feet, when parked
  SM.parked = () => SM.settings.mode === 'stay' && !!SM.home;
  SM.groundY = () => SM.parked() ? SM.home.y : SM.floorY;
  const SIZES = { S: 0.7, M: 1, L: 1.5 };
  SM.baseScale = () => SIZES[SM.settings.size] || 1;
  SM.saveSettings = (patch) => { Object.assign(SM.settings, patch); if (bridge.saveSettings) bridge.saveSettings(patch); };

  // ---------- math ----------
  SM.lerp = (a, b, t) => a + (b - a) * t;
  SM.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  SM.rand = (a, b) => a + Math.random() * (b - a);
  SM.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  SM.ease = {
    linear: t => t, inQuad: t => t * t, outQuad: t => t * (2 - t), inOutQuad: t => t < .5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
    inCubic: t => t * t * t, outCubic: t => (--t) * t * t + 1, inOutCubic: t => t < .5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1,
    outBack: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    inBack: t => { const c = 1.70158; return (c + 1) * t * t * t - c * t * t; },
    outElastic: t => t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1,
  };
  // position on a parabola from a to b peaking `h` px above the higher end, t in [0,1]
  SM.arc = (ax, ay, bx, by, h, t) => ({ x: SM.lerp(ax, bx, t), y: SM.lerp(ay, by, t) - h * 4 * t * (1 - t) });

  // ---------- critter ----------
  const P = SM.P = 5; // one "pixel" of the critter in screen px (at scale 1)
  const REST = () => ({ armL: { a: Math.PI, len: 2 }, armR: { a: 0, len: 2 }, eyes: 'open', tilt: 0, squash: 1, legPhase: 0, walking: false, lookX: 0, lookY: 0 });
  const C = SM.critter = { x: SM.parked() ? SM.home.x : SM.W * 0.75, y: SM.groundY(), vx: 0, vy: 0, facing: 1, scale: SM.baseScale(), onGround: true, hidden: false,
    color: '#D97757', tint: null, glow: 0, glowColor: '#ffd54a', pose: REST() };
  SM.resetPose = () => { C.pose = REST(); C.scale = SM.baseScale(); C.tint = null; C.glow = 0; C.hidden = false; };
  SM.u = () => P * C.scale;
  // body box in world coords (ignores tilt/squash): feet at C.y, body 12u wide x 8u tall on 2u legs
  SM.critterBox = () => { const u = SM.u(); return { left: C.x - 6 * u, right: C.x + 6 * u, top: C.y - 10 * u, bottom: C.y, cx: C.x, cy: C.y - 6 * u }; };
  SM.shoulder = (side) => { const u = SM.u(); return { x: C.x + (side === 'L' ? -6 : 6) * u, y: C.y - 6 * u }; };
  SM.hand = (side) => { const s = SM.shoulder(side), arm = side === 'L' ? C.pose.armL : C.pose.armR, l = arm.len * SM.u(); return { x: s.x + Math.cos(arm.a) * l, y: s.y + Math.sin(arm.a) * l }; };
  SM.aimArm = (side, tx, ty) => { const s = SM.shoulder(side); (side === 'L' ? C.pose.armL : C.pose.armR).a = Math.atan2(ty - s.y, tx - s.x); };

  function drawEye(g, ex, ey, u, kind) {
    g.fillStyle = '#1b1b1b';
    if (kind === 'closed') g.fillRect(ex - 0.2 * u, ey + 0.9 * u, 1.4 * u, 0.45 * u);
    else if (kind === 'happy') { g.fillRect(ex - 0.3 * u, ey + 0.9 * u, 0.5 * u, 0.5 * u); g.fillRect(ex + 0.2 * u, ey + 0.4 * u, 0.6 * u, 0.5 * u); g.fillRect(ex + 0.8 * u, ey + 0.9 * u, 0.5 * u, 0.5 * u); }
    else if (kind === 'angry') { g.fillRect(ex, ey + 0.5 * u, u, 1.5 * u); g.fillStyle = C.tint || C.color; g.beginPath(); g.moveTo(ex - 0.1 * u, ey + 0.3 * u); g.lineTo(ex + 1.1 * u, ey + 0.3 * u); g.lineTo(ex + (ex < C.x ? 1.1 : -0.1) * u, ey + 1.1 * u); g.fill(); }
    else if (kind === 'wide') { g.fillRect(ex - 0.25 * u, ey - 0.25 * u, 1.5 * u, 2.5 * u); g.fillStyle = '#fff'; g.fillRect(ex + 0.1 * u, ey + 0.1 * u, 0.5 * u, 0.5 * u); }
    else g.fillRect(ex, ey, u, 2 * u);
  }
  SM.drawCritter = (g) => {
    if (C.hidden) return;
    const p = C.pose, u = SM.u(), col = C.tint || C.color;
    g.save();
    g.translate(C.x, C.y); g.rotate(p.tilt); g.scale(1, p.squash);
    if (C.glow > 0) { g.shadowColor = C.glowColor; g.shadowBlur = C.glow; }
    g.fillStyle = col;
    const w = p.walking ? Math.sin(p.legPhase) : 0;
    [-5, -3, 2, 4].forEach((lx, i) => { const lift = Math.max(0, (i % 2 ? w : -w)) * 0.9 * u; g.fillRect(lx * u, -2 * u - 0.1, u, 2 * u - lift + 0.1); });
    for (const side of ['L', 'R']) { // arms use absolute screen angles, undo body tilt
      const arm = side === 'L' ? p.armL : p.armR;
      g.save(); g.translate((side === 'L' ? -5.5 : 5.5) * u, -6 * u); g.scale(1, 1 / p.squash); g.rotate(arm.a - p.tilt);
      g.fillRect(0, -u, arm.len * u + 0.5 * u, 2 * u); g.restore();
    }
    g.fillRect(-6 * u, -10 * u, 12 * u, 8 * u);
    g.shadowBlur = 0;
    const lx = SM.clamp(p.lookX, -1, 1) * 0.6 * u, ly = SM.clamp(p.lookY, -1, 1) * 0.5 * u;
    drawEye(g, -3.5 * u + lx, -8 * u + ly, u, p.eyes); drawEye(g, 2.5 * u + lx, -8 * u + ly, u, p.eyes);
    g.restore();
  };
  // walk toward x; returns true when arrived. Call every frame from an action's update.
  SM.walkTo = (dt, x, speed = 260) => {
    const d = x - C.x; C.facing = d >= 0 ? 1 : -1; C.pose.walking = Math.abs(d) > 2;
    const step = Math.min(Math.abs(d), speed * dt); C.x += Math.sign(d) * step; C.pose.legPhase += dt * speed / 12;
    if (Math.abs(x - C.x) <= 1) { C.pose.walking = false; return true; } return false;
  };

  // ---------- particles ----------
  const parts = [];
  SM.fx = {
    // {x,y,vx,vy,life,size,color,gravity,drag,shape:'sq'|'circle'|'spark',glow,grow}
    spawn(o) { parts.push(Object.assign({ vx: 0, vy: 0, life: 1, size: 4, color: '#fff', gravity: 0, drag: 0, shape: 'sq', glow: 0, grow: 0, t: 0 }, o)); },
    burst(x, y, n, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = SM.rand(o.minSpeed || 80, o.maxSpeed || 320); this.spawn(Object.assign({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: SM.rand(0.4, 0.9) }, o)); } },
    ring(x, y, color = '#fff', maxR = 120, life = 0.5, width = 4) { parts.push({ ring: true, x, y, color, maxR, life, width, t: 0 }); },
  };
  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.t += dt; if (q.t >= q.life) { parts.splice(i, 1); continue; }
      if (q.ring) continue;
      q.vy += q.gravity * dt; q.vx *= 1 - q.drag * dt; q.vy *= 1 - q.drag * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.size = Math.max(0, q.size + q.grow * dt);
    }
  }
  function drawParts(g) {
    for (const q of parts) {
      const k = 1 - q.t / q.life; g.save(); g.globalAlpha = Math.max(0, k);
      if (q.ring) { g.strokeStyle = q.color; g.lineWidth = q.width * k + 0.5; g.beginPath(); g.arc(q.x, q.y, q.maxR * SM.ease.outCubic(q.t / q.life), 0, Math.PI * 2); g.stroke(); g.restore(); continue; }
      if (q.glow) { g.shadowColor = q.color; g.shadowBlur = q.glow; }
      g.fillStyle = q.color;
      if (q.shape === 'circle') { g.beginPath(); g.arc(q.x, q.y, q.size, 0, Math.PI * 2); g.fill(); }
      else if (q.shape === 'spark') { g.strokeStyle = q.color; g.lineWidth = q.size * 0.5; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * 0.04, q.y - q.vy * 0.04); g.stroke(); }
      else g.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
      g.restore();
    }
  }

  // ---------- sound (sfx.js replaces these) ----------
  SM.sfx = (name, opts) => {};
  SM.sfxLoop = (name, opts) => ({ stop() {} });

  // ---------- speech bubble ----------
  let bubble = null;
  SM.say = (text, ms = 1800) => { bubble = { text, t: 0, life: ms / 1000 }; SM.sfx('blip'); };
  function drawBubble(g) {
    if (!bubble || C.hidden) return;
    const b = SM.critterBox(); g.save(); g.font = 'bold 14px "Segoe UI", sans-serif';
    const w = g.measureText(bubble.text).width + 20, h = 28, x = SM.clamp(b.cx - w / 2, 4, SM.W - w - 4), y = b.top - h - 16;
    g.globalAlpha = Math.min(1, (bubble.life - bubble.t) * 4, bubble.t * 8);
    g.fillStyle = '#fffdf8'; g.strokeStyle = '#2a2a2a'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(b.cx - 6, y + h - 1); g.lineTo(b.cx, y + h + 9); g.lineTo(b.cx + 6, y + h - 1); g.fill();
    g.fillStyle = '#222'; g.textBaseline = 'middle'; g.fillText(bubble.text, x + 10, y + h / 2 + 1); g.restore();
  }

  // ---------- input ----------
  const I = SM.input = { x: -1, y: -1, down: false, justDown: false, justUp: false, vx: 0, vy: 0 };
  let captured = false, modal = false;
  SM.capture = (on, isModal = false) => { captured = on; modal = on && isModal; bridge.capture(on, modal); };
  SM.isModal = () => modal;
  const overCritter = (x, y) => { const b = SM.critterBox(); return !C.hidden && x > b.left - 6 && x < b.right + 6 && y > b.top - 6 && y < b.bottom + 4; };
  SM.applySettings = (s) => { Object.assign(SM.settings, s); C.scale = SM.baseScale(); if (SM.settings.mode === 'stay' && !SM.home) { SM.home = { x: C.x, y: C.y }; SM.saveSettings({ home: SM.home }); } };
  // clickable regions modules draw (notification bubbles, buttons): {rect: () => ({x,y,w,h}), onClick}
  const hotspots = [];
  SM.addHotspot = (h) => { hotspots.push(h); return () => { const i = hotspots.indexOf(h); if (i >= 0) hotspots.splice(i, 1); }; };
  const hotAt = (x, y) => { for (let i = hotspots.length - 1; i >= 0; i--) { let r; try { r = hotspots[i].rect(); } catch (e) { continue; } if (r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return hotspots[i]; } return null; };
  // drag = critter hangs from the cursor; press = left button down on critter, not yet a drag
  let drag = null, press = null, clicks = [];
  addEventListener('mousemove', (e) => {
    I.vx = e.clientX - I.x; I.vy = e.clientY - I.y; I.x = e.clientX; I.y = e.clientY;
    if (press && !drag && SM.dist(press.x, press.y, I.x, I.y) > 6) startDrag();
    if (!modal && !drag && !press) { const o = overCritter(I.x, I.y) || !!hotAt(I.x, I.y); if (o !== captured) SM.capture(o, false); }
  });
  addEventListener('mousedown', (e) => {
    I.down = true; I.justDown = true;
    if (modal || e.button !== 0) return;
    const h = hotAt(e.clientX, e.clientY);
    if (h) { try { h.onClick(); } catch (err) { console.error('hotspot', err); } return; }
    if (overCritter(e.clientX, e.clientY)) press = { x: e.clientX, y: e.clientY };
  });
  addEventListener('mouseup', () => {
    I.down = false; I.justUp = true;
    if (drag) endDrag(); else if (press) poke();
    press = null;
    if (!modal && !overCritter(I.x, I.y) && !hotAt(I.x, I.y)) SM.capture(false);
  });
  addEventListener('contextmenu', (e) => { e.preventDefault(); if (!modal && overCritter(e.clientX, e.clientY)) { SM.capture(false); bridge.menu(); } });
  function startDrag() { endCur(); drag = { swing: 0, sv: 0, px: I.x, py: I.y, vx: 0, vy: 0 }; C.idleTarget = null; C.onGround = false; SM.capture(true, false); SM.sfx('grab'); }
  function endDrag() {
    const speed = Math.hypot(drag.vx, drag.vy), rest = REST(); C.pose.tilt = 0; C.pose.armL = rest.armL; C.pose.armR = rest.armR; // drop the hanging reach
    // "stay" mode: a gentle release parks it right there (any edge, top, middle); a fling still drops it
    if (SM.settings.mode === 'stay' && speed < 700) { drag = null; C.vx = C.vy = 0; C.onGround = true; SM.home = { x: C.x, y: C.y }; SM.saveSettings({ home: SM.home }); SM.sfx('land'); return; }
    C.vx = SM.clamp(drag.vx * 0.6, -900, 900); C.vy = SM.clamp(drag.vy * 0.6, -900, 900); C.onGround = false;
    C.landHome = SM.settings.mode === 'stay'; drag = null; SM.sfx('whoosh');
  }
  function dragUpdate(dt) {
    const p = C.pose, u = SM.u(), reach = 13 * u;
    drag.vx = SM.lerp(drag.vx, (I.x - drag.px) / Math.max(dt, 1e-3), 0.3); drag.vy = SM.lerp(drag.vy, (I.y - drag.py) / Math.max(dt, 1e-3), 0.3);
    drag.px = I.x; drag.py = I.y;
    drag.sv += (-drag.vx * 0.004 - drag.swing * 40 - drag.sv * 4) * dt; drag.swing = SM.clamp(drag.swing + drag.sv * dt, -0.9, 0.9); // pendulum
    p.tilt = drag.swing; C.x = I.x - Math.sin(p.tilt) * reach; C.y = I.y + Math.cos(p.tilt) * reach;
    for (const s of ['L', 'R']) { const sh = SM.shoulder(s), hx = I.x + (s === 'L' ? -3 : 3); SM.aimArm(s, hx, I.y); (s === 'L' ? p.armL : p.armR).len = SM.dist(sh.x, sh.y, hx, I.y) / u; }
    p.eyes = 'wide'; p.walking = true; p.legPhase += dt * 16; p.lookX = 0; p.lookY = 1;
  }
  // left click (no drag): little hop; 4 quick clicks makes it angry
  function poke() {
    clicks = clicks.filter(t => SM.time - t < 2); clicks.push(SM.time);
    if (clicks.length >= 4) { clicks = []; SM.run('angry', {}); return; }
    if (!cur && C.onGround && !SM.parked()) { C.vy = -420; C.onGround = false; C.y -= 1; SM.sfx('pop'); } else if (!cur) { C.pose.squash = 0.75; SM.sfx('pop'); }
  }

  // ---------- events ----------
  const listeners = {};
  SM.on = (ev, fn) => (listeners[ev] = listeners[ev] || []).push(fn);
  SM.emit = (ev, d) => (listeners[ev] || []).forEach(fn => { try { fn(d); } catch (e) { console.error('listener', ev, e); } });
  SM.sys = { ac: null, resize: { active: false, hwnd: 0, startRect: null, rect: null } };

  // ---------- actions & effects ----------
  const actions = {}; let cur = null; const effects = [];
  SM.registerAction = (name, factory, opts = {}) => { actions[name] = { factory, opts }; };
  SM.current = () => cur && cur.name;
  // in the user's hand, flying from a throw, or floating back to where it was parked: start nothing until it settles
  SM.moving = () => !!drag || (!cur && (!C.onGround || Math.abs(C.y - SM.groundY()) > 2 || (SM.parked() && Math.abs(SM.home.x - C.x) > 2)));
  SM.hasAction = (n) => !!actions[n];
  SM.currentInst = () => cur && cur.inst;
  function endCur() {
    if (!cur) return; const c = cur; cur = null;
    try { c.inst.end && c.inst.end(); } catch (e) { console.error('end', c.name, e); }
    if (captured) SM.capture(false); SM.resetPose();
  }
  SM.stop = endCur;
  SM.run = (name, params) => {
    const a = actions[name]; if (!a) { console.warn('no action', name); return; }
    endCur();
    try { cur = { name, inst: a.factory(params || {}), t: 0 }; } catch (e) { console.error('start', name, e); cur = null; SM.resetPose(); }
  };
  SM.runTest = (name, override) => { const a = actions[name]; if (!a) return console.warn('no action', name); SM.run(name, override || (a.opts.test ? a.opts.test() : {})); };
  SM.addEffect = (inst) => { effects.push(inst); return inst; }; // {update(dt)->done, drawBehind?, drawFront?, end?}
  SM.removeEffect = (inst) => { const i = effects.indexOf(inst); if (i >= 0) { effects.splice(i, 1); try { inst.end && inst.end(); } catch (e) { console.error(e); } } };

  // ---------- idle ----------
  let idleT = 2, blinkT = 3, blinking = 0;
  function idle(dt) {
    const p = C.pose;
    if (SM.parked() && !C.landHome) { // float back to where the user parked it
      const dx = SM.home.x - C.x, dy = SM.home.y - C.y, d = Math.hypot(dx, dy);
      if (d > 1.5) { const s = Math.min(d, Math.max(420, d * 5) * dt); C.x += dx / d * s; C.y += dy / d * s; p.tilt = SM.clamp(dx / 400, -0.3, 0.3); }
      else { C.x = SM.home.x; C.y = SM.home.y; p.tilt = SM.lerp(p.tilt, 0, Math.min(1, dt * 8)); }
      C.vx = C.vy = 0; C.onGround = true; p.walking = false;
    } else if (!C.onGround || C.y < SM.floorY) {
      C.vy += 2200 * dt; C.y += C.vy * dt; C.x += C.vx * dt;
      if (C.x < 40 || C.x > SM.W - 40) { C.x = SM.clamp(C.x, 40, SM.W - 40); C.vx *= -0.5; }
      p.tilt = SM.lerp(p.tilt, 0, Math.min(1, dt * 8));
      if (C.y >= SM.floorY) { const hard = C.vy > 600; C.y = SM.floorY; C.vy = 0; C.vx = 0; C.onGround = true; p.squash = hard ? 0.65 : 0.8; p.tilt = 0; SM.sfx('land'); if (hard) SM.fx.burst(C.x, C.y, 10, { color: '#c9b8a8', size: 4, gravity: 600, maxSpeed: 200, life: 0.5 }); C.idleTarget = null; idleT = 1; if (C.landHome) { C.landHome = false; SM.home = { x: C.x, y: SM.floorY }; SM.saveSettings({ home: SM.home }); } }
      else { C.onGround = false; p.eyes = 'wide'; p.armL.a = -2.4; p.armR.a = -0.7; return; }
    }
    p.squash = SM.lerp(p.squash, 1, Math.min(1, dt * 10));
    idleT -= dt;
    if (!SM.parked() && C.idleTarget == null && idleT <= 0) { C.idleTarget = SM.clamp(C.x + SM.rand(-400, 400), 60, SM.W - 60); }
    if (!SM.parked() && C.idleTarget != null && C.onGround) { if (SM.walkTo(dt, C.idleTarget, 70)) { C.idleTarget = null; idleT = SM.rand(2.5, 7); } }
    if (I.x >= 0) { const b = SM.critterBox(); p.lookX = SM.clamp((I.x - b.cx) / 300, -1, 1); p.lookY = SM.clamp((I.y - b.cy) / 300, -1, 1); }
    p.armL.a = Math.PI - 0.15 + Math.sin(SM.time * 2) * 0.05; p.armR.a = 0.15 - Math.sin(SM.time * 2) * 0.05;
    blinkT -= dt; if (blinkT <= 0) { blinking = 0.12; blinkT = SM.rand(2.5, 5); }
    if (blinking > 0) { blinking -= dt; p.eyes = 'closed'; } else p.eyes = 'open';
  }

  // ---------- loop ----------
  function safe(fn, label) { try { return fn(); } catch (e) { console.error(label, e); if (cur) { cur = null; if (captured) SM.capture(false); SM.resetPose(); } return true; } }
  SM.tick = (dt) => {
    SM.time += dt;
    if (drag) dragUpdate(dt);
    else if (cur) { cur.t += dt; const inst = cur.inst, name = cur.name; const done = safe(() => inst.update(dt, cur ? cur.t : 0), name + '.update'); if (done && cur && cur.inst === inst) endCur(); }
    else idle(dt);
    for (let i = effects.length - 1; i >= 0; i--) { const ef = effects[i]; if (safe(() => ef.update(dt), 'effect.update')) SM.removeEffect(ef); }
    updateParts(dt);
    if (bubble) { bubble.t += dt; if (bubble.t > bubble.life) bubble = null; }
    I.justDown = I.justUp = false;
  };
  SM.render = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, SM.W, SM.H);
    if (SM.testMode) { const gr = ctx.createLinearGradient(0, 0, 0, SM.H); gr.addColorStop(0, '#2b5876'); gr.addColorStop(1, '#4e4376'); ctx.fillStyle = gr; ctx.fillRect(0, 0, SM.W, SM.H); ctx.fillStyle = '#1c1c22'; ctx.fillRect(0, SM.floorY, SM.W, SM.H - SM.floorY); }
    const inst = cur && cur.inst, wa = info.workArea;
    ctx.save(); ctx.beginPath(); ctx.rect(wa.x, wa.y, wa.width, wa.height); ctx.clip(); // never paint over the taskbar
    for (const ef of effects) if (ef.drawBehind) safe(() => { ctx.save(); ef.drawBehind(ctx); ctx.restore(); }, 'effect.drawBehind');
    if (inst && inst.drawBehind) safe(() => { ctx.save(); inst.drawBehind(ctx); ctx.restore(); }, 'drawBehind');
    SM.drawCritter(ctx);
    if (inst && inst.drawFront) safe(() => { ctx.save(); inst.drawFront(ctx); ctx.restore(); }, 'drawFront');
    for (const ef of effects) if (ef.drawFront) safe(() => { ctx.save(); ef.drawFront(ctx); ctx.restore(); }, 'effect.drawFront');
    drawParts(ctx); drawBubble(ctx);
    ctx.restore();
  };
  let last = performance.now(), looping = true;
  function frame(now) { if (!looping) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; SM.tick(dt); SM.render(); requestAnimationFrame(frame); }
  requestAnimationFrame(frame);

  // ---------- test harness (electron . --test=name) ----------
  let simT = 0;
  SM.test = (name, params) => { looping = false; C.x = SM.W * 0.5; SM.runTest(name, params || undefined); return true; };
  SM.stepTo = (t) => { while (simT < t - 1e-6) { SM.tick(1 / 60); SM.render(); simT += 1 / 60; } SM.render(); /* render every frame so draw errors surface */ return cvs.toDataURL('image/png'); };
})();
