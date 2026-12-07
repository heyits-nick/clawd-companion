// Surf: browser focused -> "surfing the web". A pixel wave rolls in, critter rides it on a board, 6 s total.
(() => {
  const TOTAL = 6, RISE = 0.8, OFF = 5, TRICK = 2.6, TRICK_LEN = 1.1; // wave rises 0..RISE, spin at TRICK, hops off at OFF
  const BOARD = ['#ff4f8b', '#ffd23a', '#3ad1ff'];

  SM.registerAction('surf', () => {
    const C = SM.critter, W = SM.W, fy = SM.groundY(), parked = SM.parked(); // the critter's level: it may be parked mid-screen
    // parked (often high up, over other windows): a small patch of sea around it, not a band across the whole screen
    const span = parked ? Math.min(W, 520) : W, lo = parked ? SM.clamp(C.x - span / 2, 0, W - span) : 0, hi = lo + span;
    const H = parked ? 60 : Math.min(85, SM.H * 0.12) /* half height, per user */, sx = parked ? 0.5 : 1, BOT = fy + 90;
    const x0 = C.x, y0 = C.y, startX = lo + span * 0.12, endX = lo + span * 0.82;
    const lift = (h, y) => Math.min(h, Math.max(20, y - 80)); // jumps stay on screen when it's parked near the top
    let T = 0, k = 0, drop = 0, crestX = startX - 60, loop = null, said = false, landed = false, trickSnd = false, offSnd = false;
    let sprayT = 0, hop = null; // hop: {ax, ay, bx, by}
    const nIcons = Math.max(parked ? 4 : 8, Math.round(span / 140));
    const icons = Array.from({ length: nIcons }, (_, i) => ({ fx: (i + Math.random() * 0.6) / nIcons, kind: i % 4, ph: Math.random() * 6, d: SM.rand(18, 60) }));

    // water surface height at x (y coordinate)
    const surf = (x, ph = 0) => {
      const dx = x - crestX, g = Math.exp(-Math.pow(dx / ((dx > 0 ? 170 : 320) * sx), 2));
      const y = fy + drop - H * k * (0.38 + 0.62 * g) + 6 * Math.sin(x * 0.018 - T * 3 + ph) + 3 * Math.sin(x * 0.05 + T * 5 + ph);
      if (!parked) return y;
      let e = Math.min(1, (x - lo) / 80, (hi - x) / 80); if (e <= 0) return BOT; // the patch tapers to nothing at its edges
      e = e * e * (3 - 2 * e); return BOT - (BOT - y) * e;
    };
    const boardPos = () => {
      const x = SM.clamp(crestX + 70 + 55 * Math.sin(T * 2.3), lo + 30, hi - 30);
      const y = surf(x) - 4, slope = (surf(x + 12) - surf(x - 12)) / 24;
      return { x, y, a: Math.atan(slope) };
    };
    let bp = { x: startX, y: fy, a: 0 }, boardA = 0, bd = { x: startX, y: fy, a: 0 }; // bd = where the board is drawn

    function waterLayer(g, ph, yOff, fill) {
      g.fillStyle = fill; g.beginPath(); g.moveTo(lo - 10, SM.H);
      for (let x = lo - 10; x <= hi + 10; x += 8) g.lineTo(x, Math.round((surf(x, ph) + yOff) / 4) * 4); // stepped = pixel look
      g.lineTo(hi + 10, SM.H); g.closePath(); g.fill();
    }

    function icon(g, kind, x, y) {
      g.save(); g.translate(x, y); g.globalAlpha = 0.85; g.strokeStyle = '#eaffff'; g.fillStyle = '#eaffff'; g.lineWidth = 2.5;
      if (kind === 0) { g.font = 'bold 16px monospace'; g.textAlign = 'center'; g.fillText('www', 0, 5); }
      else if (kind === 1) { // globe
        g.beginPath(); g.arc(0, 0, 10, 0, 7); g.stroke();
        g.beginPath(); g.ellipse(0, 0, 4.5, 10, 0, 0, 7); g.stroke();
        g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke();
      } else if (kind === 2) { // chain link
        g.rotate(-0.5);
        for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 6, 0, 8, 4.5, 0, 0, 7); g.stroke(); }
      } else { // cursor arrow
        g.rotate(-0.3); g.beginPath(); g.moveTo(0, -10); g.lineTo(0, 8); g.lineTo(4, 4); g.lineTo(7, 11); g.lineTo(10, 10);
        g.lineTo(7, 3); g.lineTo(12, 3); g.closePath(); g.fill(); g.strokeStyle = '#0b4f6c'; g.lineWidth = 1.2; g.stroke();
      }
      g.restore();
    }

    return {
      update(dt, t) {
        T = t;
        k = t < RISE ? SM.ease.outCubic(t / RISE) : 1;
        drop = t > OFF ? SM.ease.inQuad(SM.clamp((t - OFF) / 0.9, 0, 1)) * (H + 80) : 0;
        crestX = SM.lerp(startX - 60, endX, SM.ease.inOutQuad(SM.clamp((t - 0.6) / (OFF - 0.6), 0, 1)));
        const p = C.pose; p.eyes = 'happy'; p.walking = false;
        if (!said && t > 0.2) { said = true; SM.say('Surfin\' the web!', 2200); loop = SM.sfxLoop('wave'); SM.sfx('whoosh'); }
        const target = boardPos();
        bp.x = target.x; bp.y = target.y; boardA = SM.lerp(boardA, target.a, Math.min(1, dt * 8));

        if (t < RISE) { // hop from wherever we are onto the board as the wave arrives
          const f = SM.ease.inOutQuad(t / RISE), q = SM.arc(x0, y0, bp.x, bp.y, lift(90, Math.min(y0, bp.y)), f);
          C.x = q.x; C.y = q.y; p.tilt = 0; bd = { x: bp.x, y: bp.y, a: boardA }; p.armL = { a: -2.4, len: 3 }; p.armR = { a: -0.7, len: 3 };
          return false;
        }
        if (!landed) { landed = true; SM.sfx('splash'); SM.fx.burst(bp.x, bp.y, 18, { color: '#dff9ff', size: 4, minSpeed: 120, maxSpeed: 320, life: 0.6, gravity: 900, shape: 'sq' }); }

        if (t < OFF) {
          let air = 0, spin = 0;
          if (t > TRICK && t < TRICK + TRICK_LEN) { // aerial spin trick
            const f = (t - TRICK) / TRICK_LEN; air = Math.sin(f * Math.PI) * lift(130, bp.y); spin = SM.ease.inOutCubic(f) * Math.PI * 2;
            if (!trickSnd) { trickSnd = true; SM.sfx('jump'); SM.say('Woo!', 900); }
          } else if (trickSnd && t >= TRICK + TRICK_LEN) { trickSnd = false; SM.sfx('splash');
            SM.fx.burst(bp.x, bp.y, 22, { color: '#ffffff', size: 4, minSpeed: 150, maxSpeed: 360, life: 0.7, gravity: 900, shape: 'sq' }); }
          C.x = bp.x; C.y = bp.y - air; C.facing = 1; bd = { x: C.x, y: C.y, a: air > 0 ? boardA + spin : boardA };
          p.tilt = boardA * 0.8 + spin + Math.sin(t * 4.6) * 0.06;
          const wob = Math.sin(t * 5) * 0.35;
          p.armL = { a: Math.PI - 0.25 + wob, len: 4 }; p.armR = { a: -0.25 + wob, len: 4 };
          p.squash = 1 + Math.sin(t * 9) * 0.04;
          sprayT -= dt;
          if (air < 5 && sprayT <= 0) { sprayT = 0.03;
            SM.fx.spawn({ x: bp.x - 50 * Math.cos(boardA), y: bp.y + 4, vx: SM.rand(-200, -60), vy: SM.rand(-260, -90), life: SM.rand(0.4, 0.8),
              size: SM.rand(2, 5), color: Math.random() < 0.5 ? '#ffffff' : '#9fefff', gravity: 800, shape: 'sq' }); }
          return false;
        }
        // hop off onto the floor while the wave drains away
        if (!hop) { hop = { ax: C.x, ay: C.y, bx: parked ? SM.home.x : SM.clamp(C.x + (C.x > W / 2 ? -90 : 90), 40, W - 40) }; SM.sfx('jump'); } // parked: straight back to its spot
        const f = SM.clamp((t - OFF) / 0.75, 0, 1), q = SM.arc(hop.ax, hop.ay, hop.bx, fy, lift(100, Math.min(hop.ay, fy)), f);
        C.x = q.x; C.y = q.y; p.tilt = SM.lerp(p.tilt, 0, Math.min(1, dt * 10)); p.armL = { a: -2.5, len: 3 }; p.armR = { a: -0.6, len: 3 };
        if (f >= 1 && !offSnd) { offSnd = true; SM.sfx('land'); p.squash = 0.8; }
        bd = { x: bd.x, y: surf(bd.x) - 4, a: bd.a }; // board sinks away with the wave
        if (t >= TOTAL) { C.y = fy; C.onGround = true; if (loop) { loop.stop(); loop = null; } return true; }
        return false;
      },
      drawBehind(g) {
        if (k <= 0) return;
        g.save();
        g.beginPath(); g.rect(lo, 0, span, BOT); g.clip(); // sea at the critter's level, not a flooded screen
        waterLayer(g, 2.1, -18, '#1b6fa8');        // back swell
        const grd = g.createLinearGradient(0, fy - H, 0, fy + 40);
        grd.addColorStop(0, '#2fc4d8'); grd.addColorStop(1, '#0f4f8a');
        waterLayer(g, 0, 0, grd);                  // main face
        // floating web flotsam
        for (const ic of icons) {
          const x = lo + ((ic.fx * span - T * 35) % (span + 80) + span + 80) % (span + 80) - 40;
          icon(g, ic.kind, x, surf(x) + ic.d + Math.sin(T * 3 + ic.ph) * 5);
        }
        waterLayer(g, 4.2, 55, 'rgba(10,60,110,0.85)'); // deep front band
        // foam: pixel blocks along the crest and a curling lip
        g.fillStyle = '#ffffff';
        for (let x = crestX - 260; x < crestX + 200; x += 8) {
          const dx = x - crestX, a = Math.exp(-Math.pow(dx / 150, 2));
          if (a < 0.1) continue;
          g.globalAlpha = a; const y = surf(x);
          g.fillRect(Math.round(x / 4) * 4, Math.round(y / 4) * 4 - 4, 8, 4 + ((x + Math.floor(T * 12) * 8) % 24 === 0 ? 4 : 0));
        }
        // curling lip: thick white arc pitching forward off the crest
        const lx = crestX + 30, ly = surf(crestX) + 2, r = 22 * k;
        g.globalAlpha = 0.95; g.strokeStyle = '#ffffff'; g.lineWidth = 7;
        g.beginPath(); g.arc(lx, ly + r * 0.2, r, Math.PI * 1.05, Math.PI * 1.9 + Math.sin(T * 6) * 0.06); g.stroke();
        g.strokeStyle = '#bff6ff'; g.lineWidth = 3;
        g.beginPath(); g.arc(lx, ly + r * 0.2, Math.max(0, r - 6), Math.PI * 1.1, Math.PI * 1.8); g.stroke();
        g.restore();
      },
      drawFront(g) {
        if (T < 0.05) return;
        const u = SM.u(), len = 22 * u, th = 1.8 * u;
        g.save(); g.translate(bd.x, bd.y); g.rotate(bd.a);
        g.fillStyle = BOARD[0]; g.beginPath(); g.ellipse(0, th / 2, len / 2, th, 0, 0, 7); g.fill();
        g.fillStyle = BOARD[1]; g.fillRect(-len / 2 + 6, th / 2 - 2, len - 12, 4);
        g.fillStyle = BOARD[2]; g.fillRect(-len * 0.1, -th * 0.4, len * 0.2, th * 1.6);
        g.fillStyle = '#2b2b2b'; g.fillRect(-len / 2 + 8, th * 1.4, 4, 6); // fin
        g.restore();
      },
      end() { if (loop) { loop.stop(); loop = null; } },
    };
  }, { test: () => ({}) });
})();
