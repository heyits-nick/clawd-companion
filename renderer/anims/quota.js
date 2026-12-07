// Claude usage-limit alert ('quota' action: beacon + meter card) and SM.setWeak() (persistent "worn out" look).
(() => {
  const TOTAL = 4.5, POP = 0.4;
  const levelColor = (pct) => (pct >= 95 ? '#ff3b30' : pct >= 90 ? '#ff7a1a' : '#ffb02e');

  // "resets in 2h 10m" from ISO string / unix seconds / unix ms; '' when missing or unparsable
  function resetText(r) {
    if (r == null || r === '') return '';
    let ms = typeof r === 'number' || /^\d+(\.\d+)?$/.test(String(r)) ? Number(r) : Date.parse(r);
    if (!isFinite(ms)) return '';
    if (ms < 1e12) ms *= 1000; // unix seconds
    const mins = Math.max(0, Math.floor((ms - Date.now()) / 60000)), d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
    if (mins < 1) return 'resets in under a minute';
    return 'resets in ' + (d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`);
  }

  function beacon(g, x, y, u, col, ang, k) { // y = top of head; k = 0..1 pop scale
    u *= 1.5; g.save(); g.translate(x, y); g.scale(k, k);
    g.fillStyle = '#2a2a2e'; g.fillRect(-2.5 * u, -0.8 * u, 5 * u, 0.9 * u); g.fillRect(-1.8 * u, -1.4 * u, 3.6 * u, 0.7 * u);
    const cy = -1.4 * u, R = 7 * u; // rotating beams, flattened for a little perspective
    g.save(); g.translate(0, cy); g.scale(1, 0.55); g.fillStyle = col; g.globalAlpha = 0.4;
    for (let i = 0; i < 2; i++) { const a = ang + i * Math.PI; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a - 0.28, a + 0.28); g.closePath(); g.fill(); }
    g.restore();
    g.shadowColor = col; g.shadowBlur = 14 + 8 * Math.sin(ang * 2);
    g.fillStyle = col; g.beginPath(); g.arc(0, cy, 1.7 * u, Math.PI, 0); g.closePath(); g.fill();
    g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(-1 * u, cy - 1.2 * u, 0.7 * u, 0.5 * u);
    g.restore();
  }

  function card(g, x, y, w, h, s, o) {
    g.save(); g.translate(x + w / 2, y + h / 2); g.scale(s, s); g.translate(-w / 2, -h / 2);
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
    g.fillStyle = '#1f1b19'; g.beginPath(); g.roundRect(0, 0, w, h, 12); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.strokeStyle = o.col; g.lineWidth = 2; g.stroke();
    g.textBaseline = 'alphabetic';
    g.font = 'bold 14px "Segoe UI", sans-serif'; g.fillStyle = '#d9cfc7'; g.fillText(o.title, 16, 26);
    g.fillStyle = o.col; g.beginPath(); g.moveTo(w - 26, 12); g.lineTo(w - 14, 32); g.lineTo(w - 38, 32); g.closePath(); g.fill(); // warning triangle
    g.fillStyle = '#1f1b19'; g.fillRect(w - 27, 18, 2, 8); g.fillRect(w - 27, 28, 2, 2);
    g.font = 'bold 34px "Segoe UI", sans-serif'; g.fillStyle = o.col; g.fillText(`${Math.round(o.pct * o.fill)}% used`, 16, 66);
    g.fillStyle = '#3a3430'; g.beginPath(); g.roundRect(16, 78, w - 32, 14, 7); g.fill();
    const fw = (w - 32) * SM.clamp(o.pct / 100, 0, 1) * o.fill;
    if (fw >= 1) { g.fillStyle = o.col; g.beginPath(); g.roundRect(16, 78, Math.max(fw, 14), 14, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.12)'; for (let i = 1; i < 10; i++) g.fillRect(16 + (w - 32) * i / 10 - 0.5, 80, 1, 10);
    if (o.reset) { g.font = '13px "Segoe UI", sans-serif'; g.fillStyle = '#a89d94'; g.fillText(o.reset, 16, 114); }
    g.restore();
  }

  SM.registerAction('quota', (params) => {
    const C = SM.critter, pct = SM.clamp(Number(params.pct) || 0, 0, 100), col = levelColor(pct);
    const title = params.kind === 'seven_day' ? 'Weekly limit' : '5-hour limit', reset = resetText(params.resetsAt);
    const W = 250, H = 124;
    let cx = 0, cy = 0, side = 0, pop = 0, fill = 0, ang = 0, said = false;
    SM.sfx(pct >= 95 ? 'zap' : 'blip');
    const place = () => { // beside the critter, on the roomier side, always on screen
      const b = SM.critterBox(), u = SM.u();
      if (!side) { side = b.cx > SM.W / 2 ? -1 : 1; if (side > 0 ? b.right + 40 + W > SM.W - 8 : b.left - 40 - W < 8) side = -side; } // chosen once so jitter can't flip it
      cx = side > 0 ? b.right + 40 : b.left - 40 - W;
      cx = SM.clamp(cx, 8, SM.W - W - 8); cy = SM.clamp(b.bottom - H + 2 * u, 8, SM.floorY - H - 8);
    };
    place();
    return {
      update(dt, t) {
        const p = C.pose, u = SM.u(); place(); ang += dt * 7;
        p.walking = false; p.lookX = side * 0.6; p.lookY = 0; C.facing = side;
        pop = t < POP ? SM.ease.outBack(t / POP) : t > TOTAL - POP ? 1 - SM.ease.inBack(SM.clamp((t - (TOTAL - POP)) / POP, 0, 1)) : 1;
        fill = SM.ease.outCubic(SM.clamp((t - 0.35) / 0.9, 0, 1));
        p.eyes = t < 1.3 ? 'wide' : 'open';
        const a = Math.atan2(cy + H / 2 - (C.y - 6 * u), cx + (side > 0 ? 0 : W) - C.x), k = SM.ease.outCubic(SM.clamp((t - 0.7) / 0.35, 0, 1));
        const pt = { a: SM.lerp(side > 0 ? 0 : Math.PI, a, k), len: 2 + 1.2 * k }, up = { a: -Math.PI / 2 + Math.sin(t * 14) * 0.25, len: 2.4 };
        if (side > 0) { p.armR = pt; p.armL = t < 1.3 ? up : { a: Math.PI, len: 2 }; } else { p.armL = pt; p.armR = t < 1.3 ? up : { a: 0, len: 2 }; }
        p.squash = 1 - 0.06 * Math.max(0, Math.sin(t * 14)) * (t < 1.3 ? 1 : 0);
        if (!said && t > 0.3) { said = true; SM.say(`Quota at ${Math.round(pct)}%!`, 2400); }
        return t >= TOTAL;
      },
      drawFront(g) {
        if (C.hidden) return;
        const u = SM.u(), b = SM.critterBox(), k = SM.clamp(pop, 0, 1.3);
        if (k > 0.01) beacon(g, C.x, b.top, u, col, ang, k);
        if (pop > 0.02) card(g, cx, cy, W, H, Math.max(0.01, pop), { title, pct, col, fill, reset });
      },
    };
  }, { test: () => ({ kind: 'five_hour', pct: 85, resetsAt: new Date(Date.now() + 2.2 * 3600e3).toISOString() }) });

  // ---------- SM.setWeak: progressive frailty, kept alive as a module-level effect ----------
  const NORMAL = [0xD9, 0x77, 0x57], PALE = [0xC9, 0xB3, 0xA8];
  let target = 0, shown = 0, eff = null;
  const mix = (k) => '#' + NORMAL.map((c, i) => Math.round(SM.lerp(c, PALE[i], k)).toString(16).padStart(2, '0')).join('');

  function makeWeak() {
    let t = 0, jit = 0, blinkT = 2, blink = 0;
    return {
      update(dt) {
        t += dt;
        shown = target > shown ? Math.min(target, shown + dt * 2) : Math.max(target, shown - dt * 2); // fade out takes <= 0.5 s
        const C = SM.critter, p = C.pose, L = shown;
        if (L <= 0 && target <= 0) { C.x -= jit; jit = 0; C.tint = null; return true; }
        C.tint = mix(L);
        p.squash = Math.min(p.squash, SM.lerp(1, 0.82, L));
        if (Math.abs(p.tilt) < 0.05) p.tilt = 0.12 * L * (C.facing >= 0 ? 1 : -1);
        const nj = Math.sin(t * 53) * 1.4 * L * L + Math.sin(t * 31) * 0.5 * L; // trembling grows with level
        C.x += nj - jit; jit = nj;
        blinkT -= dt;
        if (blinkT <= 0) { blink = 0.2 + 0.4 * L; blinkT = SM.rand(2.2, 3.6) - 1.4 * L + blink; }
        if (blink > 0) { blink -= dt; if (p.eyes === 'open') p.eyes = 'closed'; }
        if (L > 0.8) { // arms hang low (only when they are in their idle pose)
          const droop = (L - 0.8) / 0.2;
          if (Math.abs(p.armL.a - Math.PI) < 0.3) p.armL = { a: SM.lerp(p.armL.a, Math.PI / 2 + 0.3, droop), len: 2 };
          if (Math.abs(p.armR.a) < 0.3) p.armR = { a: SM.lerp(p.armR.a, Math.PI / 2 - 0.3, droop), len: 2 };
        }
        if (L > 0.3 && !C.hidden && Math.random() < dt * (1 + 6 * L)) {
          const u = SM.u(), s = Math.random() < 0.5 ? -1 : 1;
          SM.fx.spawn({ x: C.x + s * 5.5 * u, y: C.y - 9 * u, vx: s * SM.rand(10, 40), vy: SM.rand(-60, -20), gravity: 420, life: 0.8, size: 2.5 * C.scale + 1, color: '#8fd3ff', shape: 'circle' });
        }
        return false;
      },
      drawFront(g) {
        const C = SM.critter, L = shown; if (C.hidden || L <= 0.05) return;
        const u = SM.u(), p = C.pose, lx = SM.clamp(p.lookX, -1, 1) * 0.6 * u, ly = SM.clamp(p.lookY, -1, 1) * 0.5 * u;
        g.save(); g.translate(C.x, C.y); g.rotate(p.tilt); g.scale(1, p.squash);
        for (const ex of [-3.5 * u + lx, 2.5 * u + lx]) {
          if (p.eyes === 'open') { g.fillStyle = C.tint || C.color; g.fillRect(ex - 0.1 * u, -8 * u + ly - 0.1 * u, 1.2 * u, (0.3 + 1.0 * L) * u); } // heavy eyelids
          if (L > 0.5) { g.fillStyle = 'rgba(70,40,40,' + (0.55 * SM.clamp((L - 0.5) / 0.3, 0, 1)) + ')'; g.fillRect(ex - 0.2 * u, -8 * u + ly + 2.2 * u, 1.4 * u, 0.4 * u); } // eye bags
        }
        g.restore();
        if (L > 0.8) { // faint dizzy swirl beside the head
          const k = (L - 0.8) / 0.2, b = SM.critterBox(), sx = b.cx + 4 * u, sy = b.top - 2.5 * u;
          g.fillStyle = '#e8e2dc'; g.globalAlpha = 0.5 * k;
          for (let i = 0; i < 22; i++) { const a = i * 0.55 - SM.time * 5, r = (0.4 + i * 0.16) * u; g.fillRect(sx + Math.cos(a) * r - 0.25 * u, sy + Math.sin(a) * r * 0.5 - 0.25 * u, 0.5 * u, 0.5 * u); }
        }
      },
      end() { SM.critter.tint = null; },
    };
  }

  SM.setWeak = (level) => {
    target = SM.clamp(Number(level) || 0, 0, 1);
    if (target > 0 && !eff) { eff = SM.addEffect(makeWeak()); const e = eff, end = e.end; e.end = () => { end(); if (eff === e) eff = null; }; }
  };
})();
