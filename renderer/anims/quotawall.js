// Quota wall: persistent brick wall beside the critter while usage is at 100% (SM.setWall), plus the
// 'quotawall' action where the critter bonks into it when the user prompts while out of quota.
(() => {
  const WW = 6, WH = 20;  // wall size in u
  let live = null;        // persistent wall effect
  let pin = null;         // {x, dir} while the bonk action holds the wall still

  // near face of the wall for a critter at x facing dir; flips side if it would leave the screen
  function wallX(x, dir) {
    const u = SM.u(); let wx = x + dir * 10 * u;
    if (wx + dir * WW * u < 0 || wx + dir * WW * u > SM.W) { dir = -dir; wx = x + dir * 10 * u; }
    return { x: wx, dir };
  }

  // k = build-in 0..1, crumble = 0..1, shake px
  function drawWall(g, nx, base, dir, k, crumble, shake) {
    const u = SM.u(), bw = 3 * u, bh = 1.5 * u, rows = Math.round(WH / 1.5);
    const left = dir > 0 ? nx : nx - WW * u, w = WW * u;
    const shown = Math.ceil(rows * SM.clamp(k, 0, 1));
    g.save(); g.translate(shake, 0); g.globalAlpha = 1 - crumble;
    for (let r = 0; r < shown; r++) {
      const y = base - (r + 1) * bh, off = r % 2 ? bw / 2 : 0;
      for (let x = -off; x < w; x += bw) {
        const x0 = Math.max(0, x), x1 = Math.min(w, x + bw), seed = Math.sin(r * 12.9 + x * 0.78) * 43758.5;
        const h = seed - Math.floor(seed), fall = crumble * crumble * (60 + 120 * h) * (1 + r * 0.05);
        const dx = crumble * (h - 0.5) * 40;
        g.fillStyle = '#8c8578'; g.fillRect(left + x0 + dx, y + fall, x1 - x0, bh);               // mortar
        g.fillStyle = h < 0.33 ? '#a34a32' : h < 0.66 ? '#b5563a' : '#963f2b';
        g.fillRect(left + x0 + dx + 0.25 * u, y + fall + 0.25 * u, Math.max(0, x1 - x0 - 0.5 * u), bh - 0.5 * u);
        g.fillStyle = 'rgba(255,220,190,0.25)'; g.fillRect(left + x0 + dx + 0.25 * u, y + fall + 0.25 * u, Math.max(0, x1 - x0 - 0.5 * u), 0.3 * u);
      }
    }
    if (k >= 1) { // red LIMIT sign on the face
      const sw = 9 * u, sh = 3.2 * u, sx = left + w / 2 - sw / 2, sy = base - 15 * u + crumble * crumble * 150;
      g.fillStyle = '#fff'; g.fillRect(sx - 0.3 * u, sy - 0.3 * u, sw + 0.6 * u, sh + 0.6 * u);
      g.fillStyle = '#d62828'; g.fillRect(sx, sy, sw, sh);
      g.fillStyle = '#fff'; g.font = `bold ${Math.round(2.4 * u)}px "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('🚫LIMIT', sx + sw / 2, sy + sh / 2 + 0.1 * u);
    }
    g.restore();
  }

  function makeWall() {
    let t = 0;
    const ef = {
      off: false, ct: 0, shake: 0,
      update(dt) {
        t += dt; if (ef.off) ef.ct += dt; ef.shake = Math.max(0, ef.shake - dt);
        if (ef.off && ef.ct >= 0.6) return true;
        return false;
      },
      drawBehind(g) {
        const C = SM.critter, w = pin || wallX(C.x, C.facing);
        drawWall(g, w.x, SM.groundY(), w.dir, t / 0.3, SM.clamp(ef.ct / 0.6, 0, 1), Math.sin(t * 90) * ef.shake * 12);
      },
      end() { if (live === ef) live = null; },
    };
    return ef;
  }

  SM.setWall = (on) => {
    if (on) { if (live) { live.off = false; live.ct = 0; } else live = SM.addEffect(makeWall()); }
    else if (live && !live.off) { live.off = true; live.ct = 0; SM.sfx('crumple'); }
  };

  function timeLeft(resetsAt) {
    if (resetsAt == null || resetsAt === '') return null;
    let ms = typeof resetsAt === 'number' || /^\d+(\.\d+)?$/.test(resetsAt) ? Number(resetsAt) : Date.parse(resetsAt);
    if (!isFinite(ms)) return null;
    if (ms < 1e12) ms *= 1000; // unix seconds
    const mins = Math.max(1, Math.round((ms - Date.now()) / 60000));
    if (ms <= Date.now()) return null;
    const h = Math.floor(mins / 60), m = mins % 60;
    return h ? `${h}h ${m}m` : `${m}m`;
  }

  SM.registerAction('quotawall', (params) => {
    const C = SM.critter, u = SM.u(), base = SM.groundY();
    const x0 = C.x, w = wallX(C.x, C.facing), dir = w.dir; pin = w;
    C.facing = dir; C.y = base;
    const contact = w.x - dir * 6 * u, back = contact - dir * 14 * u, rest = contact - dir * 8 * u;
    const own = !live; // no persistent wall: draw a temporary one
    const left = timeLeft(params.resetsAt);
    let bonked = false, said = false, t = 0;
    return {
      update(dt, tt) {
        t = tt; const p = C.pose;
        p.lookY = 0.5; p.lookX = dir * 0.6; p.eyes = 'open'; C.tint = '#c98f78'; // pale & tired
        if (t < 0.7) { // shuffle backwards
          const k = SM.ease.inOutQuad(t / 0.7); C.x = SM.lerp(x0, back, k);
          p.walking = true; p.legPhase -= dt * 14; p.squash = 0.94;
          p.armL = { a: Math.PI * 0.62, len: 2 }; p.armR = { a: Math.PI * 0.38, len: 2 }; // droopy
          C.facing = dir;
        } else if (t < 1.05) { // charge!
          const k = SM.ease.inQuad((t - 0.7) / 0.35); C.x = SM.lerp(back, contact, k);
          p.walking = true; p.legPhase += dt * 40; p.eyes = 'angry'; p.lookY = 0; p.squash = 1;
          p.tilt = dir * 0.15; const sweep = dir > 0 ? Math.PI * 0.85 : Math.PI * 0.15; // arms swept back
          p.armL = { a: sweep, len: 2.2 }; p.armR = { a: sweep, len: 2.2 };
        } else if (t < 1.6) { // BONK and bounce back
          if (!bonked) {
            bonked = true; SM.sfx('slam'); SM.sfx('oof', { vol: 0.6 });
            const hx = contact + dir * 6 * u, hy = base - 7 * u;
            SM.fx.ring(hx, hy, '#ffffff', 60 * C.scale, 0.35, 4);
            SM.fx.burst(hx, hy, 10, { color: '#fff2a0', shape: 'spark', size: 3, minSpeed: 100, maxSpeed: 260, life: 0.3 });
            SM.fx.burst(hx, base - 2, 12, { color: '#b9a998', size: 4, gravity: 500, minSpeed: 60, maxSpeed: 200, life: 0.6 });
            SM.fx.burst(hx, base - 14 * u, 5, { color: '#a34a32', size: 3 * C.scale, gravity: 900, minSpeed: 60, maxSpeed: 160, life: 0.7 });
            if (live) live.shake = 0.3;
          }
          const k = (t - 1.05) / 0.55, a = SM.arc(contact, base, rest, base, 5 * u, SM.ease.outQuad(k));
          C.x = a.x; C.y = a.y; p.walking = false; p.eyes = 'wide';
          p.squash = k < 0.2 ? SM.lerp(0.6, 1.1, k / 0.2) : SM.lerp(1.1, 0.85, (k - 0.2) / 0.8);
          p.tilt = -dir * 0.35 * Math.sin(k * Math.PI);
          p.armL = { a: -2.4, len: 2.4 }; p.armR = { a: -0.7, len: 2.4 };
          if (k >= 0.95 && C.y >= base - 1) SM.sfx('land', { vol: 0.4 });
        } else { // sit dazed
          C.x = rest; C.y = base; p.walking = false; p.eyes = 'closed';
          p.squash = SM.lerp(p.squash, 0.82, Math.min(1, dt * 10)); p.tilt = Math.sin(t * 3) * 0.08;
          p.armL = { a: Math.PI * 0.8, len: 1.8 }; p.armR = { a: Math.PI * 0.2, len: 1.8 };
          if (!said && t > 1.8) { said = true; SM.say(left ? `Out of quota! Back in ${left}` : 'Out of quota!', 2200); }
        }
        return t >= 3.5;
      },
      drawBehind(g) {
        if (!own) return;
        const k = SM.clamp(t / 0.25, 0, 1), fade = SM.clamp((t - 3.1) / 0.4, 0, 1);
        const shake = t > 1.05 && t < 1.35 ? Math.sin(t * 90) * (1.35 - t) * 30 : 0;
        drawWall(g, w.x, base, dir, k, fade, shake);
      },
      drawFront(g) {
        if (t < 1.1) return;
        const u2 = SM.u(), cx = C.x, cy = C.y - 10 * u2 * C.pose.squash - 2 * u2, k = SM.clamp((t - 1.1) / 0.3, 0, 1) * SM.clamp((3.5 - t) / 0.3, 0, 1);
        g.globalAlpha = k;
        for (let i = 0; i < 4; i++) { // stars + a bird orbiting the head
          const a = t * 5 + i * Math.PI / 2, x = cx + Math.cos(a) * 7 * u2, y = cy + Math.sin(a) * 1.8 * u2, s = u2 * (Math.sin(a) > 0 ? 1 : 0.75);
          if (i === 3) { g.fillStyle = '#5ab0ff'; g.fillRect(x - s, y - s * 0.4, 2 * s, s * 0.8); g.fillRect(x - s * 1.4, y - s * (0.9 + 0.4 * Math.sin(t * 20)), s * 0.8, s * 0.6); g.fillRect(x + s * 0.6, y - s * (0.9 + 0.4 * Math.sin(t * 20)), s * 0.8, s * 0.6); g.fillStyle = '#ffb02e'; g.fillRect(x + s, y - s * 0.2, s * 0.5, s * 0.4); continue; }
          g.fillStyle = '#ffe14a'; g.fillRect(x - s * 0.4, y - s * 1.2, s * 0.8, s * 2.4); g.fillRect(x - s * 1.2, y - s * 0.4, s * 2.4, s * 0.8);
          g.fillStyle = '#fff'; g.fillRect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8);
        }
      },
      end() { pin = null; },
    };
  }, { test: () => ({ resetsAt: new Date(Date.now() + 2.2 * 3600e3).toISOString() }) });
})();
