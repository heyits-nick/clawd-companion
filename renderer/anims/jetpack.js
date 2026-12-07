// jetpack: window minimized -> critter straps on a jetpack, flies above the window ghost, flips and pushes it down into the taskbar.
SM.registerAction('jetpack', (params) => {
  const C = SM.critter, E = SM.ease, cl = SM.clamp, L = SM.lerp;
  const W = SM.W, F = SM.floorY, u = SM.u();
  const title = String(params.title || 'Window').slice(0, 60);
  // clamp the rect: on screen, above the floor, sane size
  const r0 = Object.assign({ x: W / 2 - 200, y: 150, width: 400, height: 280 }, params.rect || {});
  const rw = cl(r0.width, 60, W - 20), rh = cl(r0.height, 40, F - 14 * u - 40);
  const R = { x: cl(r0.x, 10 - rw * 0.5, W - 10 - rw * 0.5), y: cl(r0.y, 14 * u + 20, F - rh), width: rw, height: rh };
  const cx0 = cl(R.x + R.width / 2, 60, W - 60);           // top-edge centre the critter flies to
  const tx = cl(cx0, 80, W - 80);                          // taskbar point the window shrinks into
  const x0 = C.x, y0 = C.y;
  const T = { fly: 0.35, flip: 0.95, push: 1.1, slam: 2.0, float: 2.25, land: 2.75, end: 3.0 };
  const SPEED = 1.4;
  const ph = (t, a, b) => cl((t - a) / (b - a), 0, 1);
  const played = {}, sfx = (n, key = n) => { if (!played[key]) { played[key] = 1; SM.sfx && SM.sfx(n); } };
  let now = 0, loop = null, pack = 0, landed = false, puffed = false, popT = -9, emitAcc = 0;
  const flyH = Math.min(cl(Math.abs(cx0 - x0), 0, 700) * 0.3 + 80, 260);

  // ghost rect at push progress k (0 = original, 1 = squished into taskbar)
  function ghost(k) {
    const w = L(R.width, 24, E.inQuad(k)), h = L(R.height, 4, k);
    const top = L(R.y, F - 4, E.inQuad(k));
    return { x: L(R.x + R.width / 2, tx, E.inQuad(k)) - w / 2, y: top, w, h: Math.min(h, F - top) };
  }
  function pushK(t) { return E.inOutQuad(ph(t, T.push, T.slam)); }
  // nozzle world point (in body frame: behind the back, below the tank)
  function nozzle() {
    const p = C.pose, lx = -C.facing * 7.5 * u, ly = -2 * u * p.squash;
    const c = Math.cos(p.tilt), s = Math.sin(p.tilt);
    return { x: C.x + lx * c - ly * s, y: C.y + lx * s + ly * c, dx: -s, dy: c };   // dx,dy = jet direction (body "down")
  }
  function jet(dt, n, power) {
    const z = nozzle();
    emitAcc += dt * n;
    while (emitAcc >= 1) {
      emitAcc--;
      const sp = SM.rand(220, 380) * power, j = SM.rand(-0.25, 0.25);
      const vx = (z.dx + j * z.dy) * sp, vy = (z.dy - j * z.dx) * sp;
      SM.fx.spawn({ x: z.x, y: z.y, vx, vy, life: SM.rand(0.15, 0.3), size: SM.rand(3, 6), color: Math.random() < 0.5 ? '#ffd54a' : '#ff7a1a', shape: 'circle', glow: 10, drag: 2 });
      if (Math.random() < 0.4) SM.fx.spawn({ x: z.x, y: z.y, vx: vx * 0.4, vy: vy * 0.4, life: 0.6, size: 5, color: 'rgba(200,200,205,0.6)', shape: 'circle', grow: 8, drag: 3 });
    }
  }

  return {
    update(dt, t) {
      dt *= SPEED; t *= SPEED; // whole timeline 1.4x faster, per user
      now = t; const p = C.pose;
      const hoverY = cl(R.y - 13 * u, 16 * u, F - 40);      // upright feet height above the top edge
      if (t < T.fly) {                                      // jetpack pops on, crouch
        sfx('pop'); pack = E.outBack(ph(t, 0, 0.2));
        C.facing = cx0 >= C.x ? 1 : -1; p.squash = L(1, 0.8, ph(t, 0, T.fly)); p.eyes = 'wide'; p.lookY = -1;
      } else if (t < T.flip) {                              // blast off in an arc
        sfx('whoosh'); const k = E.inOutQuad(ph(t, T.fly, T.flip));
        const q = SM.arc(x0, y0, cx0, hoverY, flyH, k);
        C.x = q.x; C.y = q.y; C.onGround = false; p.squash = 1.1; p.eyes = 'open';
        p.tilt = 0.3 * C.facing * Math.sin(k * Math.PI);
        p.armL.a = Math.PI - 0.5; p.armR.a = 0.5; p.armL.len = p.armR.len = 3;
        jet(dt, 90, 1);
      } else if (t < T.slam) {                              // flip, then push the window down
        const fk = E.inOutCubic(ph(t, T.flip, T.push));
        const g = ghost(pushK(t));
        p.tilt = L(0, Math.PI, fk) * C.facing; p.squash = 1; p.eyes = 'angry';
        C.x = L(cx0, g.x + g.w / 2, fk);
        C.y = L(hoverY, g.y - 10.5 * u, fk);                  // upside down: head rests on the edge
        if (t >= T.push) {
          sfx('slam', 'grip');
          if (!loop && SM.sfxLoop) loop = SM.sfxLoop('beam');
          C.x += SM.rand(-1, 1) * 1.5;
        }
        SM.aimArm('L', C.x - 4 * u, g.y + 2); SM.aimArm('R', C.x + 4 * u, g.y + 2); p.armL.len = p.armR.len = 4;
        jet(dt, t >= T.push ? 160 : 60, t >= T.push ? 1.4 : 0.8);
      } else if (t < T.land) {                              // slam, flip upright, float down
        if (!played.slamFx) {
          played.slamFx = 1; sfx('slam', 'slam2'); sfx('pop', 'pop2'); popT = t;
          if (loop) { loop.stop(); loop = null; }
          SM.fx.ring(tx, F, '#ffffff', 120, 0.5, 4);
          SM.fx.ring(tx, F, '#ff7a1a', 80, 0.4, 3);
          SM.fx.burst(tx, F - 2, 22, { color: '#d9d2c8', size: 4, life: 0.5, minSpeed: 80, maxSpeed: 320, gravity: 500, shape: 'sq' });
        }
        const fk = E.inOutCubic(ph(t, T.slam, T.float)), dk = E.inOutQuad(ph(t, T.slam, T.land));
        const yHead = F - 4 - 10.5 * u;
        p.tilt = L(Math.PI, 0, fk) * C.facing; p.eyes = 'happy';
        C.x = L(C.x, tx, 0.1); C.y = L(yHead, F, dk);
        p.armL.a = Math.PI + 0.6; p.armR.a = -0.6; p.armL.len = p.armR.len = 2.5;
        if (t < T.land - 0.1) jet(dt, 40, 0.5);
      } else {                                              // landed, jetpack pops off
        if (!landed) { landed = true; sfx('land'); SM.fx.burst(C.x, F, 8, { color: '#ddd', size: 3, life: 0.3, maxSpeed: 140, gravity: 300 }); }
        if (!puffed && t > T.land + 0.08) {
          puffed = true; sfx('pop', 'pop3');
          const z = nozzle(); SM.fx.burst(z.x, z.y - 3 * u, 12, { color: 'rgba(230,230,235,0.8)', size: 5, life: 0.4, maxSpeed: 120, shape: 'circle', grow: 6 });
        }
        pack = puffed ? 0 : 1;
        C.y = F; p.tilt = 0; p.eyes = 'happy';
        p.squash = L(0.75, 1, E.outBack(ph(t, T.land, T.land + 0.2)));
      }
      if (t >= T.end) { C.y = F; C.vy = 0; C.onGround = true; return true; }
      return false;
    },

    drawBehind(g) {
      const t = now;
      if (t < T.slam) drawGhost(g, ghost(pushK(t)), cl(t / 0.12, 0, 1));
      if (pack > 0.01) drawPack(g);
    },

    drawFront(g) {
      const t = now;
      if (t > T.push && t < T.slam) {                       // speed lines above the critter
        g.save(); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3; g.lineCap = 'round';
        const top = C.y - 6 * u;
        for (let i = -2; i <= 2; i++) {
          const x = C.x + i * 16, y = top - 20 - ((t * 400 + i * 37) % 60);
          g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 30); g.stroke();
        }
        g.restore();
      }
      const pt = t - popT;
      if (pt >= 0 && pt < 0.9) {
        const s = E.outBack(cl(pt / 0.25, 0, 1)), a = cl((0.9 - pt) / 0.25, 0, 1);
        g.save(); g.globalAlpha = a; g.translate(cl(tx, 110, W - 110), F - 140 - pt * 20); g.rotate(-0.08); g.scale(s, s);
        g.font = '900 28px "Segoe UI", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 6; g.strokeStyle = '#1b1b1b'; g.fillStyle = '#ffd54a';
        g.strokeText('MINIMIZED!', 0, 0); g.fillText('MINIMIZED!', 0, 0); g.restore();
      }
    },

    end() { if (loop) { loop.stop(); loop = null; } },
  };

  function drawPack(g) {
    const p = C.pose, s = pack, f = C.facing;
    g.save(); g.translate(C.x, C.y); g.rotate(p.tilt); g.scale(1, p.squash);
    g.translate(-f * 7.5 * u, -6 * u); g.scale(s, s);
    const tw = 3 * u, th = 6 * u;
    g.fillStyle = '#9aa0a6'; g.fillRect(-tw / 2, -th / 2, tw, th);                 // tank
    g.fillStyle = '#e53935'; g.fillRect(-tw / 2, -th / 2, tw, u);                  // red cap
    g.fillRect(-tw / 2, -u * 0.5, tw, u * 0.8);                                     // red band
    g.fillStyle = '#5b6270';                                                        // two nozzles
    g.fillRect(-tw / 2, th / 2, u * 1.1, u); g.fillRect(tw / 2 - u * 1.1, th / 2, u * 1.1, u);
    g.fillStyle = '#c8ccd2'; g.fillRect(-tw / 2 + u * 0.4, -th / 2 + u * 1.3, u * 0.5, th - u * 2.4); // shine
    g.restore();
  }

  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function drawGhost(g, b, alpha) {
    const { x, y, w, h } = b;
    if (h < 1) return;
    g.save(); g.globalAlpha = alpha;
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
    rr(g, x, y, w, h, 8); g.fillStyle = '#f7f7f9'; g.fill();
    g.shadowColor = 'transparent';
    g.clip();
    const tb = Math.min(32, h * 0.25);
    if (tb > 2) {
      g.fillStyle = '#e6e9ef'; g.fillRect(x, y, w, tb);
      g.fillStyle = '#333'; g.font = `${Math.max(9, tb * 0.42)}px "Segoe UI", sans-serif`; g.textBaseline = 'middle';
      if (w > 140) g.fillText(title, x + 12, y + tb / 2, Math.max(10, w - 130));
      for (let i = 0; i < 3; i++) { g.fillStyle = '#9aa0a6'; g.beginPath(); g.arc(x + w - 18 - (2 - i) * 22, y + tb / 2, tb * 0.17, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,0.08)';
      for (let yy = y + tb + 14, i = 0; yy < y + h - 10 && i < 14; yy += 18, i++) g.fillRect(x + 14, yy, (w - 28) * (0.4 + 0.5 * ((i * 37) % 10) / 10), 6);
    }
    g.restore();
  }
}, { test: () => ({ rect: { x: 380, y: 120, width: 520, height: 340 }, title: 'Untitled - Notepad', kind: 'minimize' }) });
