// Chill: idle "spending time" scenes drawn around the parked critter (hot tub / beach / golf). ~45 s each.
(() => {
  const TOTAL = 45, VOL = 0.3;
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')'; };

  SM.registerAction('chill', (params) => {
    const C = SM.critter, p = C.pose, u0 = SM.u();
    const variant = ['hottub', 'beach', 'golf'].includes(params.variant) ? params.variant : ['hottub', 'beach', 'golf'][Math.floor(Math.random() * 3)];
    const dir = C.x < SM.W / 2 ? 1 : -1; // golf: putt toward the side with more room
    // footprint in u: [left, right, top]
    const ext = { hottub: [13, 13, 16], beach: [21, 21, 27], golf: dir > 0 ? [8, 31, 18] : [31, 8, 18] }[variant];
    C.x = SM.clamp(C.x, ext[0] * u0 + 4, SM.W - ext[1] * u0 - 4);
    const gy = SM.clamp(SM.groundY(), ext[2] * u0 + 8, SM.floorY);
    C.vx = C.vy = 0; p.walking = false; p.squash = 1;
    let T = 0, fade = 0;

    // critter-space helpers that respect tilt (core's SM.hand ignores tilt)
    const rot = (lx, ly) => { const c = Math.cos(p.tilt), s = Math.sin(p.tilt); return { x: C.x + lx * c - ly * s, y: C.y + lx * s + ly * c }; };
    const shoulder = (side) => rot((side === 'L' ? -5.5 : 5.5) * SM.u(), -6 * SM.u());
    const hand = (side) => { const s = shoulder(side), a = side === 'L' ? p.armL : p.armR, l = (a.len + 0.2) * SM.u(); return { x: s.x + Math.cos(a.a) * l, y: s.y + Math.sin(a.a) * l }; };
    const aim = (side, x, y) => { const s = shoulder(side), a = side === 'L' ? p.armL : p.armR; a.a = Math.atan2(y - s.y, x - s.x); a.len = SM.clamp(SM.dist(s.x, s.y, x, y) / SM.u() - 0.3, 1.5, 6); };
    const ell = (g, x, y, rx, ry, a0 = 0, a1 = Math.PI * 2, ccw = false) => g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, a0, a1, ccw);

    // sip: arm to mouth and back (shared by tub + beach)
    let sipT = -1, nextSip = SM.rand(4, 7);
    function drinkArm(dt, restA, restLen) {
      const u = SM.u();
      if (sipT < 0 && T > nextSip) sipT = 0;
      if (sipT >= 0) {
        sipT += dt; const k = Math.sin(Math.PI * SM.clamp(sipT / 1.8, 0, 1)); const m = rot(-0.2 * u, -5 * u);
        const s = shoulder('R'), ra = { x: s.x + Math.cos(restA) * restLen * u, y: s.y + Math.sin(restA) * restLen * u };
        aim('R', SM.lerp(ra.x, m.x + 1.5 * u, k), SM.lerp(ra.y, m.y, k));
        if (sipT > 0.9 && sipT - dt <= 0.9) SM.sfx('pop', { vol: VOL, pitch: 1.4 });
        if (sipT > 1.8) { sipT = -1; nextSip = T + SM.rand(6, 10); }
      } else { p.armR.a = restA + Math.sin(T * 1.3) * 0.04; p.armR.len = restLen; }
    }
    function drink(g, juice, umbrella) {
      const u = SM.u(), h = hand('R'), x = h.x, y = h.y - 1.2 * u;
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x - 0.9 * u, y - 1.4 * u, 1.8 * u, 2.6 * u);
      g.fillStyle = juice; g.fillRect(x - 0.7 * u, y - 0.8 * u, 1.4 * u, 1.8 * u);
      g.strokeStyle = '#ff5a8a'; g.lineWidth = 0.3 * u; g.beginPath(); g.moveTo(x + 0.2 * u, y + 0.6 * u); g.lineTo(x - 0.4 * u, y - 2.4 * u); g.lineTo(x - 1.2 * u, y - 2.8 * u); g.stroke();
      if (umbrella) {
        g.strokeStyle = '#8a5a2b'; g.lineWidth = 0.2 * u; g.beginPath(); g.moveTo(x + 0.5 * u, y); g.lineTo(x + 0.9 * u, y - 2.6 * u); g.stroke();
        g.fillStyle = '#ffd23a'; g.beginPath(); g.moveTo(x - 0.4 * u, y - 2.2 * u); g.lineTo(x + 0.95 * u, y - 3.3 * u); g.lineTo(x + 2.2 * u, y - 2.2 * u); g.closePath(); g.fill();
      }
    }

    // ---------------- hot tub ----------------
    const bubbles = [], steam = []; let bubT = 0, steamT = 0, bigT = SM.rand(5, 9);
    function tubGeo() { const u = SM.u(); return { u, cx: C.x, R: gy - 6.5 * u, rx: 11 * u, ry: 1.8 * u }; }
    function tubUpdate(dt) {
      const u = SM.u(); C.y = gy; p.tilt = 0;
      p.eyes = (T % 9) > 7.5 ? 'closed' : 'happy'; p.lookX = 0; p.lookY = 0;
      p.armL.a = Math.PI + 0.12 + Math.sin(T * 0.9) * 0.04; p.armL.len = 3.2; // resting on the rim
      drinkArm(dt, -1.15, 3);
      bubT -= dt; if (bubT <= 0) { bubT = SM.rand(0.15, 0.4); bubbles.push({ fx: SM.rand(-1, 1), fy: SM.rand(-0.6, 0.6), r: 0, max: SM.rand(0.25, 0.5), age: 0 }); }
      if (T > bigT) { bigT = T + SM.rand(6, 10); bubbles.push({ fx: SM.rand(-1, 1) > 0 ? 0.7 : -0.7, fy: 0.1, r: 0, max: 1.1, age: 0, big: true }); }
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i]; b.age += dt; b.r = b.max * Math.min(1, b.age / (b.big ? 1.6 : 0.5));
        if (b.age > (b.big ? 1.8 : 0.7)) {
          if (b.big) { const g = tubGeo(); SM.fx.ring(g.cx + b.fx * (g.rx - 2 * u), g.R + 0.4 * u + b.fy * g.ry, 'rgba(220,255,255,0.8)', 2.5 * u, 0.35, 0.3 * u); SM.sfx('pop', { vol: VOL }); }
          bubbles.splice(i, 1);
        }
      }
      steamT -= dt; if (steamT <= 0) { steamT = SM.rand(0.35, 0.7); steam.push({ x: C.x + SM.rand(-9, 9) * u, y: gy - 7 * u, age: 0, life: SM.rand(2.2, 3.2), ph: Math.random() * 6 }); }
      for (let i = steam.length - 1; i >= 0; i--) { const s = steam[i]; s.age += dt; s.y -= 4 * u * dt; s.x += Math.sin(s.age * 2 + s.ph) * 1.2 * u * dt; if (s.age > s.life) steam.splice(i, 1); }
    }
    function tubBehind(g) {
      const { u, cx, R, rx, ry } = tubGeo();
      g.fillStyle = '#5e3519'; g.beginPath(); ell(g, cx, R, rx, ry); g.fill();
      g.fillStyle = '#2ec4c4'; g.beginPath(); ell(g, cx, R + 0.4 * u, rx - 0.9 * u, ry - 0.5 * u); g.fill();
      g.strokeStyle = 'rgba(230,255,255,0.8)'; g.lineWidth = Math.max(1, 0.2 * u);
      for (const b of bubbles) { g.beginPath(); g.arc(cx + b.fx * (rx - 2 * u), R + 0.4 * u + b.fy * (ry - 0.8 * u), Math.max(0.1, b.r * u), 0, 7); g.stroke(); }
      g.strokeStyle = '#c98a52'; g.lineWidth = 0.9 * u; g.beginPath(); ell(g, cx, R, rx, ry, Math.PI, Math.PI * 2); g.stroke();
    }
    function tubFront(g) {
      const { u, cx, R, rx, ry } = tubGeo(), by = gy - ry * 0.6;
      g.fillStyle = 'rgba(46,196,196,0.6)'; g.beginPath(); ell(g, cx, R + 0.4 * u, rx - 0.9 * u, ry - 0.5 * u, 0, Math.PI); g.fill();
      g.fillStyle = '#a0622f'; g.beginPath(); g.moveTo(cx - rx, R); g.lineTo(cx - rx * 0.92, by); ell(g, cx, by, rx * 0.92, ry * 0.6, Math.PI, 0, true);
      g.lineTo(cx + rx, R); ell(g, cx, R, rx, ry, 0, Math.PI); g.closePath(); g.fill();
      g.strokeStyle = '#74421d'; g.lineWidth = Math.max(1, 0.25 * u); g.beginPath();
      for (let k = -4; k <= 4; k++) { const f = Math.sin(k * 0.34), x = cx + f * rx * 0.93, q = Math.sqrt(1 - f * f); g.moveTo(x, R + ry * q); g.lineTo(x, by + ry * 0.6 * q); }
      g.stroke();
      g.strokeStyle = '#3a3a3a'; g.lineWidth = 0.6 * u;
      for (const f of [0.3, 0.75]) { g.beginPath(); ell(g, cx, R + (gy - R) * f, rx * (1 - 0.08 * f), ry * (1 - 0.4 * f), 0, Math.PI); g.stroke(); }
      g.strokeStyle = '#c98a52'; g.lineWidth = 0.9 * u; g.beginPath(); ell(g, cx, R, rx, ry, 0, Math.PI); g.stroke();
      drink(g, '#ff9f43', true);
      g.fillStyle = '#fff';
      for (const s of steam) { const k = s.age / s.life; g.globalAlpha = fade * 0.16 * Math.sin(Math.PI * k); g.beginPath(); g.arc(s.x, s.y, Math.max(0.1, (0.5 + 1.1 * k) * u), 0, 7); g.fill(); }
    }

    // ---------------- beach ----------------
    const BASE = C.color, TAN = '#B5532E'; let zT = SM.rand(8, 12); const zs = [];
    function beachUpdate(dt) {
      const u = SM.u(); p.tilt = -0.5; C.y = gy - 6 * u;
      p.eyes = 'closed'; p.lookX = 0; p.lookY = 0;
      p.armL.a = -2.3 + Math.sin(T * 0.8) * 0.03; p.armL.len = 2.6; // hand behind head
      drinkArm(dt, 0.15, 2.6);
      C.tint = mix(BASE, TAN, SM.clamp(T / 40, 0, 1) * 0.8);
      if (T > zT) { zT = T + SM.rand(8, 12); for (let i = 0; i < 3; i++) zs.push({ age: -i * 0.5 }); }
      for (let i = zs.length - 1; i >= 0; i--) { zs[i].age += dt; if (zs[i].age > 2.2) zs.splice(i, 1); }
    }
    function beachBehind(g) {
      const u = SM.u(), sx = C.x + 16 * u, sy = gy - 24 * u;
      const gr = g.createRadialGradient(sx, sy, 0, sx, sy, 16 * u); gr.addColorStop(0, 'rgba(255,220,90,0.55)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
      g.fillStyle = gr; g.fillRect(sx - 16 * u, sy - 16 * u, 32 * u, 32 * u);
      g.strokeStyle = 'rgba(255,214,80,0.75)'; g.lineWidth = 0.5 * u; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + T * 0.15, r0 = 3.6 * u, r1 = (5.5 + Math.sin(T * 2 + i) * 0.6) * u; g.moveTo(sx + Math.cos(a) * r0, sy + Math.sin(a) * r0); g.lineTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1); }
      g.stroke(); g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(sx, sy, 2.8 * u, 0, 7); g.fill();
      g.fillStyle = '#e8cf8f'; g.beginPath(); ell(g, C.x, gy, 20 * u, 2.4 * u); g.fill();
      g.fillStyle = '#cdb070'; for (let i = 0; i < 9; i++) g.fillRect(C.x + (i * 4.1 - 17) * u, gy + ((i * 7) % 3 - 1) * 0.6 * u, 0.5 * u, 0.4 * u);
      // umbrella
      const px = C.x - 12 * u, top = { x: px + 2 * u, y: gy - 20 * u };
      g.strokeStyle = '#eee'; g.lineWidth = 0.5 * u; g.beginPath(); g.moveTo(px, gy); g.lineTo(top.x, top.y); g.stroke();
      g.save(); g.translate(top.x, top.y); g.rotate(0.12);
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff' : '#e8453c'; g.beginPath(); g.moveTo(0, 0); ell(g, 0, 0.5 * u, 9 * u, 4.5 * u, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6); g.closePath(); g.fill(); }
      g.restore();
      // lounger, in the critter's tilted frame
      const a = rot(-6.5 * u, 1 * u), b = rot(7 * u, 1 * u);
      g.strokeStyle = '#d8d8d8'; g.lineWidth = 0.5 * u; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x + u, gy); g.moveTo(b.x, b.y); g.lineTo(b.x - u, gy); g.stroke();
      g.save(); g.translate(C.x, C.y); g.rotate(p.tilt);
      g.fillStyle = '#2f86d6'; g.fillRect(-7.6 * u, -11 * u, 1.6 * u, 12 * u); g.fillRect(-7.6 * u, 0, 16.5 * u, 1.2 * u);
      g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) g.fillRect((-4 + i * 3.5) * u, 0, 1.2 * u, 1.2 * u);
      g.restore();
    }
    function beachFront(g) {
      const u = SM.u();
      g.save(); g.translate(C.x, C.y); g.rotate(p.tilt); g.fillStyle = '#111';
      g.fillRect(-4.4 * u, -8.6 * u, 2.8 * u, 2.2 * u); g.fillRect(1.6 * u, -8.6 * u, 2.8 * u, 2.2 * u); g.fillRect(-1.6 * u, -8.3 * u, 3.2 * u, 0.5 * u);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(-3.9 * u, -8.2 * u, 0.6 * u, 0.5 * u); g.fillRect(2.1 * u, -8.2 * u, 0.6 * u, 0.5 * u);
      g.restore();
      drink(g, '#ffb020', false);
      const h = rot(0, -11 * u); g.fillStyle = '#fff'; g.font = `bold ${Math.round(2.2 * u)}px monospace`;
      for (const z of zs) if (z.age > 0) { g.globalAlpha = fade * (1 - z.age / 2.2); g.fillText('z', h.x + z.age * 2.5 * u, h.y - z.age * 3 * u); }
    }

    // ---------------- golf ----------------
    const P = 6.2, DEC = 30; // cycle s, ball friction in u/s^2
    const holeX = () => C.x + dir * 25 * SM.u(), ball0 = () => C.x + dir * 9.2 * SM.u();
    let cyc = -1, phi = 0, bx = 0, bv = 0, bz = 0, bzv = 0, success = true, inHole = false, lipped = false, hopT = -1, shakeT = -1, hit = false;
    function golfUpdate(dt) {
      const u = SM.u(), n = Math.floor(T / P), ct = T - n * P;
      if (n !== cyc) { cyc = n; bx = ball0(); bv = 0; bz = 0; bzv = 0; inHole = lipped = hit = false; success = Math.random() < 0.6; }
      C.y = gy; p.tilt = 0;
      p.eyes = 'open'; p.lookX = dir * (ct < 0.9 ? 1 : 0.4); p.lookY = ct < 0.9 ? -0.2 : 0.9;
      const prev = phi;
      if (ct < 1.6) phi = 0.1 * Math.sin(ct * 7) * (ct < 1.3 ? 1 : 0);
      else if (ct < 2.4) phi = -0.55 * SM.ease.inOutQuad((ct - 1.6) / 0.8);
      else if (ct < 2.6) phi = SM.lerp(-0.55, 0.5, SM.ease.inQuad((ct - 2.4) / 0.2));
      else phi = 0.5 * (1 - SM.ease.inOutQuad(SM.clamp((ct - 3.2) / 1.2, 0, 1)));
      if (!hit && prev < 0 && phi >= 0 && ct > 2.3) {
        hit = true; SM.sfx('hit', { vol: VOL });
        const d = Math.abs(holeX() - bx) / u; bv = Math.sqrt(2 * DEC * (d + (success ? 1.5 : 3.5)));
      }
      if (bv > 0 && !inHole) {
        bx += dir * bv * u * dt; bv = Math.max(0, bv - DEC * dt);
        if (!lipped && dir * (bx - holeX()) > -0.3 * u) {
          if (success) { inHole = true; bv = 0; hopT = 0; SM.sfx('cheer', { vol: VOL }); SM.fx.burst(holeX(), gy - u, 6, { color: '#ffd54a', size: 0.6 * u, gravity: 300, maxSpeed: 120, life: 0.6 }); }
          else { lipped = true; bv *= 0.7; bzv = 9 * u; }
        }
        if (bv <= 0 && lipped && shakeT < 0) shakeT = 0;
      }
      if (bz > 0 || bzv > 0) { bz += bzv * dt; bzv -= 60 * u * dt; if (bz <= 0) { bz = 0; bzv = 0; } }
      if (hopT >= 0) { hopT += dt; const k = SM.clamp(hopT / 0.5, 0, 1); C.y = gy - Math.sin(Math.PI * k) * 3 * u; p.eyes = 'happy'; if (hopT > 1.2) hopT = -1; }
      if (shakeT >= 0) { shakeT += dt; p.tilt = 0.12 * Math.sin(shakeT * 18) * (1 - shakeT); p.eyes = 'closed'; p.lookY = 0; if (shakeT > 1) { shakeT = -1; p.tilt = 0; } }
      if (inHole && hopT < 0) p.eyes = 'happy';
      const g = grip(); aim('L', g.x, g.y); aim('R', g.x, g.y);
    }
    const pivot = () => ({ x: C.x + dir * 8 * SM.u(), y: C.y - 8 * SM.u() });
    const grip = () => { const o = pivot(), u = SM.u(); return { x: o.x + dir * Math.sin(phi) * 3 * u, y: o.y + Math.cos(phi) * 3 * u }; };
    function golfBehind(g) {
      const u = SM.u(), hx = holeX(), cx = C.x + dir * 12 * u;
      g.fillStyle = '#3f9a45'; g.beginPath(); ell(g, cx, gy, 20 * u, 2.8 * u); g.fill();
      g.fillStyle = '#5cc062'; g.beginPath(); ell(g, cx, gy - 0.2 * u, 18.5 * u, 2.2 * u); g.fill();
      g.fillStyle = '#16301a'; g.beginPath(); ell(g, hx, gy, 1.3 * u, 0.5 * u); g.fill();
      g.strokeStyle = '#f2f2f2'; g.lineWidth = 0.35 * u; g.beginPath(); g.moveTo(hx, gy); g.lineTo(hx, gy - 16 * u); g.stroke();
      const fl = Math.sin(T * 3) * 0.6 * u; g.fillStyle = '#e8453c'; g.beginPath();
      g.moveTo(hx, gy - 16 * u); g.lineTo(hx - dir * 5 * u, gy - 14.5 * u + fl); g.lineTo(hx, gy - 13 * u); g.closePath(); g.fill();
      if (!inHole) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); ell(g, bx, gy, 0.7 * u, 0.25 * u); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, gy - 0.6 * u - bz, 0.6 * u, 0, 7); g.fill(); }
    }
    function golfFront(g) {
      const u = SM.u(), o = pivot(), gp = grip(), hx = o.x + dir * Math.sin(phi) * 8 * u, hy = o.y + Math.cos(phi) * 8 * u - 0.4 * u;
      g.strokeStyle = '#bfc5cc'; g.lineWidth = 0.35 * u; g.beginPath(); g.moveTo(gp.x, gp.y - u); g.lineTo(hx, hy); g.stroke();
      g.fillStyle = '#222'; g.fillRect(gp.x - 0.35 * u, gp.y - 1.6 * u, 0.7 * u, 1.6 * u);
      g.fillStyle = '#9aa1a8'; g.fillRect(hx - (dir > 0 ? 1.2 : 0.3) * u, hy - 0.4 * u, 1.5 * u, 0.8 * u);
    }

    const V = { hottub: [tubUpdate, tubBehind, tubFront], beach: [beachUpdate, beachBehind, beachFront], golf: [golfUpdate, golfBehind, golfFront] }[variant];
    const layer = (fn) => (g) => { g.globalAlpha = fade; fn(g); };
    return {
      update(dt, t) { T = t; fade = Math.min(1, t / 0.6); V[0](dt); return t >= TOTAL; },
      drawBehind: layer(V[1]),
      drawFront: layer(V[2]),
      end() { C.tint = null; p.tilt = 0; C.y = gy; }, // interrupted mid-hop or lounging: feet back on the ground
    };
  }, { test: () => ({ variant: 'hottub' }) });
})();
