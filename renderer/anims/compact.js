// 'compact' — Claude compacting its context: an 8 s hydraulic-press gag.
SM.registerAction('compact', (params) => {
  const C = SM.critter, p = C.pose, E = SM.ease;
  const session = params && params.session && params.session.name;
  const LEVELS = [14, 8.2, 6.4, 4.7, 3]; // plate height above the feet, in u (10u = critter top)
  const P0 = 1, PULSE = 1.125;            // 4 pulses between 1 s and 5.5 s
  const scraps = [];
  let beat = -1, popT = -1, released = false, sparkled = false, left = false, h = 14;

  function plateH(t) {
    if (t < P0) return LEVELS[0];
    if (t < 5.5) {
      const k = Math.min(3, Math.floor((t - P0) / PULSE)), f = ((t - P0) - k * PULSE) / PULSE;
      return SM.lerp(LEVELS[k], LEVELS[k + 1], E.inQuad(SM.clamp(f / 0.35, 0, 1)));
    }
    return SM.lerp(LEVELS[4], LEVELS[0], E.outCubic(SM.clamp((t - 5.5) / 0.3, 0, 1)));
  }
  function offY(t) { // whole press drops in from above, leaves upward
    const far = SM.groundY() + 50 * SM.u();
    if (t < 0.8) return -far * (1 - E.outCubic(t / 0.8));
    if (t > 7) return -far * E.inCubic(SM.clamp(t - 7, 0, 1));
    return 0;
  }
  function steam(x, y, n, spd) {
    for (let i = 0; i < n; i++) SM.fx.spawn({ x, y, vx: SM.rand(-spd, spd), vy: SM.rand(-spd * 1.2, -spd * 0.3), life: SM.rand(0.5, 0.9), size: SM.u() * SM.rand(1, 1.8), color: 'rgba(235,240,245,0.8)', shape: 'circle', drag: 2, grow: 2 });
  }

  let dy = 0, t0 = 0;
  return {
    update(dt, t) {
      t0 = t; dy = offY(t); h = plateH(t);
      const u = SM.u(), gy = SM.groundY(), cylTop = gy - 40 * u + dy;
      if (t < P0) {
        if (beat < 0) { beat = 0; SM.sfx('creak'); }
        p.eyes = 'wide'; p.lookY = -1; p.armL.a = -2.3; p.armR.a = -0.85;
      } else if (t < 5.5) {
        const k = Math.min(3, Math.floor((t - P0) / PULSE));
        if (k + 1 > beat) { beat = k + 1; SM.sfx('slam', { vol: 0.35, pitch: 1 - k * 0.08 }); steam(C.x + 5 * u, cylTop, 6, 120); steam(C.x - 5 * u, cylTop, 6, 120); }
        p.eyes = 'closed'; p.lookY = 0; p.armL.a = Math.PI; p.armR.a = 0; p.armL.len = p.armR.len = 2.5;
        p.tilt = Math.sin(t * 40) * 0.02;
        if (Math.random() < dt * 6) SM.fx.spawn({ x: C.x + SM.rand(-7, 7) * u, y: gy - h * u, vx: SM.rand(-120, 120), vy: SM.rand(-160, -40), life: 0.35, size: u * 0.6, color: '#ffe066', shape: 'spark', glow: 6, gravity: 400 });
        if (Math.random() < dt * 5) { const s = Math.random() < 0.5 ? -1 : 1; scraps.push({ x: C.x + s * 6 * u, y: gy - h * u * 0.5, vx: s * SM.rand(160, 300), vy: SM.rand(-180, -60), a: SM.rand(-0.5, 0.5), va: SM.rand(-6, 6), life: 0.7, age: 0, lines: 2 + (Math.random() * 2 | 0) }); }
      } else {
        if (!released) { released = true; SM.sfx('whoosh'); SM.sfx('pop', { vol: 0.6 }); steam(C.x - 5 * u, cylTop, 14, 260); steam(C.x + 5 * u, cylTop, 14, 260); steam(C.x, gy - 14 * u, 10, 200); }
        p.tilt = 0; p.armL.len = p.armR.len = 2;
        p.eyes = t > 6.2 ? 'happy' : 'open'; p.armL.a = 2.4; p.armR.a = 0.75;
        if (t > 6.2 && !sparkled) { sparkled = true; popT = t; SM.sfx('coin'); SM.fx.burst(C.x, gy - 6 * u, 16, { color: '#fff3a0', shape: 'spark', glow: 8, size: u * 0.7, minSpeed: 80, maxSpeed: 240, life: 0.7 }); SM.fx.ring(C.x, gy - 5 * u, '#ffe9a0', 14 * u, 0.6, 2); }
        if (t > 7 && !left) { left = true; SM.sfx('whoosh', { vol: 0.5 }); }
      }
      // squash follows the plate during pressing; springs back on release
      p.squash = t < 5.5 ? Math.min(1, h / 10) : SM.lerp(0.3, 1, E.outElastic(SM.clamp((t - 5.5) / 1, 0, 1)));
      for (let i = scraps.length - 1; i >= 0; i--) { const s = scraps[i]; s.age += dt; s.vy += 500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt; if (s.age > s.life) scraps.splice(i, 1); }
      return t >= 8;
    },
    drawBehind(g) { // frame + columns + bed sit behind the critter
      const u = SM.u(), x = C.x, gy = SM.groundY() + dy, top = gy - 30 * u;
      g.save();
      g.fillStyle = '#3d434b'; g.fillRect(x - 19 * u, gy, 38 * u, 2 * u);                       // bed
      g.fillStyle = '#59616b'; g.fillRect(x - 17 * u, top, 3 * u, 30 * u); g.fillRect(x + 14 * u, top, 3 * u, 30 * u); // columns
      g.fillStyle = '#7a838e'; g.fillRect(x - 16.5 * u, top, u, 30 * u); g.fillRect(x + 14.5 * u, top, u, 30 * u);
      g.restore();
    },
    drawFront(g) {
      const u = SM.u(), x = C.x, gy = SM.groundY() + dy, top = gy - 30 * u, plateB = gy - h * u;
      g.save();
      // piston rod + plate
      g.fillStyle = '#9aa3ad'; g.fillRect(x - 1.5 * u, top + 4 * u, 3 * u, Math.max(0, plateB - 3 * u - (top + 4 * u)));
      g.fillStyle = '#2a2a2a'; g.fillRect(x - 13 * u, plateB - 3 * u, 26 * u, 3 * u);
      g.save(); g.beginPath(); g.rect(x - 13 * u, plateB - 3 * u, 26 * u, 3 * u); g.clip();
      g.fillStyle = '#f5c518';
      for (let i = -16; i < 16; i += 3) { g.beginPath(); g.moveTo(x + i * u, plateB); g.lineTo(x + (i + 1.5) * u, plateB); g.lineTo(x + (i + 4.5) * u, plateB - 3 * u); g.lineTo(x + (i + 3) * u, plateB - 3 * u); g.fill(); }
      g.restore();
      // top beam
      g.fillStyle = '#4a5159'; g.fillRect(x - 19 * u, top, 38 * u, 4 * u);
      g.fillStyle = '#6b737d'; g.fillRect(x - 19 * u, top, 38 * u, u);
      // hydraulic cylinder
      g.fillStyle = '#b23a2e'; g.fillRect(x - 5 * u, top - 10 * u, 10 * u, 10 * u);
      g.fillStyle = '#d4574a'; g.fillRect(x - 4 * u, top - 10 * u, 2 * u, 10 * u);
      g.fillStyle = '#3d434b'; g.fillRect(x - 6 * u, top - 11 * u, 12 * u, 1.5 * u);
      // pressure gauge
      const gx = x + 9 * u, gyy = top - 4 * u, r = 2.6 * u;
      const pres = SM.clamp((14 - h) / 11, 0, 1) + (h < 14 ? Math.sin(t0 * 30) * 0.02 : 0);
      g.fillStyle = '#3d434b'; g.fillRect(x + 5 * u, gyy - 0.5 * u, 2 * u, u);
      g.fillStyle = '#e8e8e8'; g.strokeStyle = '#2a2a2a'; g.lineWidth = Math.max(1, 0.5 * u);
      g.beginPath(); g.arc(gx, gyy, r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#d33'; g.beginPath(); g.arc(gx, gyy, Math.max(0.1, r * 0.75), -0.6, 0); g.stroke();
      const na = SM.lerp(-Math.PI + 0.3, -0.1, pres);
      g.strokeStyle = '#111'; g.lineWidth = Math.max(1, 0.35 * u);
      g.beginPath(); g.moveTo(gx, gyy); g.lineTo(gx + Math.cos(na) * r * 0.85, gyy + Math.sin(na) * r * 0.85); g.stroke();
      // paper scraps (conversation lines) squirting out
      for (const s of scraps) {
        g.save(); g.globalAlpha = 1 - s.age / s.life; g.translate(s.x, s.y); g.rotate(s.a);
        g.fillStyle = '#fafafa'; g.fillRect(-1.6 * u, -1.1 * u, 3.2 * u, 2.2 * u);
        g.fillStyle = '#8a8f96'; for (let l = 0; l < s.lines; l++) g.fillRect(-1.2 * u, (-0.7 + l * 0.6) * u, (l % 2 ? 1.6 : 2.4) * u, 0.25 * u);
        g.restore();
      }
      // label tag above the cylinder
      if (t0 < 7.2) {
        const label = 'COMPACTING CONTEXT…' + (session ? '  · ' + session : '');
        g.font = 'bold 13px Consolas, monospace'; const tw = g.measureText(label).width;
        const ty = Math.max(4, top - 11 * u - 30);
        g.globalAlpha = t0 > 6.8 ? 1 - (t0 - 6.8) / 0.4 : 1;
        g.fillStyle = '#f5c518'; g.fillRect(x - tw / 2 - 8, ty, tw + 16, 22);
        g.fillStyle = '#222'; g.fillRect(x - tw / 2 - 8, ty + 20, tw + 16, 2);
        g.fillText(label, x - tw / 2, ty + 15);
        g.globalAlpha = 1;
      }
      // "Compacted!" pop
      if (popT >= 0) {
        const k = t0 - popT, s = E.outBack(SM.clamp(k / 0.3, 0, 1));
        g.globalAlpha = SM.clamp(1.6 - k, 0, 1);
        g.translate(x + 20 * u, SM.groundY() - 8 * u - k * 20); g.scale(s, s);
        g.font = 'bold 18px "Segoe UI", sans-serif'; g.textAlign = 'left';
        g.lineWidth = 4; g.strokeStyle = '#222'; g.strokeText('Compacted! ✨', 0, 0);
        g.fillStyle = '#fff3a0'; g.fillText('Compacted! ✨', 0, 0);
      }
      g.restore();
    },
    end() {},
  };
}, { test: () => ({ session: { name: 'helperV' } }) });
