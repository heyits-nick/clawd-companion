// 'angry': 4 rapid clicks -> freeze, flush red, steam, stomp, fist shake, scribble, then sulk with back turned (~3 s).
SM.registerAction('angry', () => {
  const C = SM.critter, p = C.pose, u0 = SM.u();
  const A = [0xd9, 0x77, 0x57], B = [0xe0, 0x48, 0x3a];
  const hex = (k) => '#' + A.map((a, i) => Math.round(a + (B[i] - a) * k).toString(16).padStart(2, '0')).join('');
  const DUR = 3.0;
  let said1 = false, said2 = false, steamT = 0, stompT = 0, stompN = 0, sfxFlush = false, hmph = false;
  let dir = 1, k = 0, scrib = 0, tt = 0;
  C.vx = 0; C.facing = (SM.input.x >= C.x) ? 1 : -1; dir = C.facing;

  const head = () => ({ x: C.x, y: C.y - 10 * SM.u() });
  const inp = () => ({ x: SM.input.x >= 0 ? SM.input.x : C.x + dir * 200, y: SM.input.y >= 0 ? SM.input.y : C.y - 40 });

  const drawVein = (g, x, y, s, col) => {
    g.save(); g.translate(x, y); g.strokeStyle = col; g.lineWidth = Math.max(2, s * 0.22); g.lineCap = 'round';
    for (const sg of [-1, 1]) for (const dy of [-1, 1]) { // four curved ">" corners of the anime cross
      g.beginPath(); g.moveTo(sg * s * 0.15, dy * s * 0.15); g.quadraticCurveTo(sg * s * 0.55, dy * s * 0.2, sg * s * 0.6, dy * s * 0.6); g.stroke();
    }
    g.restore();
  };

  return {
    update(dt, t) {
      const u = SM.u(), I = inp(), h = head();
      p.walking = false; tt = t;
      if (t < 0.4) { // beat 1: freeze, look, "!"
        p.eyes = 'wide'; p.lookX = SM.clamp((I.x - C.x) / 200, -1, 1); C.facing = I.x >= C.x ? 1 : -1;
        p.squash = SM.lerp(p.squash, 0.92, Math.min(1, dt * 20));
      } else if (t < 2.2) { // beat 2: rage
        const e = t - 0.4;
        k = Math.min(1, e / 0.5); C.tint = hex(k);
        if (!sfxFlush) { sfxFlush = true; SM.sfx('zap', { vol: 0.5 }); SM.fx.ring(h.x, h.y + 3 * u, '#ff5a40', 70, 0.4, 3); }
        p.eyes = 'angry'; p.lookX = SM.clamp((I.x - C.x) / 200, -1, 1); C.facing = I.x >= C.x ? 1 : -1;
        // stomp every 0.3 s: quick squash + dust
        stompT += dt;
        if (stompT >= 0.3) {
          stompT -= 0.3; stompN++; p.squash = 0.78;
          C.x += (stompN % 2 ? 1 : -1) * 1.5;
          SM.sfx(stompN % 3 === 0 ? 'slam' : 'hit', { vol: 0.35 });
          for (const s of [-1, 1]) SM.fx.burst(C.x + s * 5 * u, C.y, 4, { color: '#c9b8a8', size: 4, vx: s * 60, gravity: 300, maxSpeed: 110, life: 0.4 });
        }
        p.squash = SM.lerp(p.squash, 1, Math.min(1, dt * 14));
        // steam from both sides of head
        steamT += dt;
        while (steamT > 0.04) {
          steamT -= 0.04;
          for (const s of [-1, 1]) SM.fx.spawn({ x: h.x + s * 6.5 * u, y: h.y + 3 * u, vx: s * SM.rand(30, 80), vy: SM.rand(-190, -100), life: SM.rand(0.5, 0.8),
            size: SM.rand(5, 9), color: Math.random() < 0.5 ? '#ffffff' : '#cfcfcf', shape: 'circle', gravity: -60, drag: 1.2, grow: 8 });
        }
        // right arm shakes a fist at the cursor, left arm stays on hip-ish
        SM.aimArm('R', I.x, I.y); p.armR.a += Math.sin(t * 40) * 0.25; p.armR.len = 3 + Math.sin(t * 40) * 0.4;
        p.armL.a = Math.PI * 0.8; p.armL.len = 2;
        if (!said1) { said1 = true; SM.say('HEY!! STOP POKING ME!', 1400); }
        if (e > 1.2 && !said2) { said2 = true; scrib = 1; }
      } else { // beat 3: sulk
        const e = (t - 2.2) / 0.8;
        k = 1 - SM.ease.inOutQuad(Math.min(1, e)); C.tint = hex(k);
        p.eyes = 'closed'; p.lookX = -dir; C.facing = -dir; p.squash = SM.lerp(p.squash, 1, Math.min(1, dt * 12));
        // arms crossed: both angled inward across the body
        p.armL.a = SM.lerp(p.armL.a, 0.9, Math.min(1, dt * 14)); p.armR.a = SM.lerp(p.armR.a, Math.PI - 0.9, Math.min(1, dt * 14));
        p.armL.len = p.armR.len = 4.2;
        if (!hmph) { hmph = true; SM.say('hmph!', 900); SM.sfx('oof', { vol: 0.5 }); }
      }
      return t >= DUR;
    },
    drawFront(g) {
      const t = tt, u = SM.u(), h = head();
      if (t < 0.4) { // "!" pops
        const s = SM.ease.outBack(Math.min(1, t / 0.15));
        g.save(); g.translate(h.x, h.y - 12 * u); g.scale(s, s); g.fillStyle = '#ffd23a'; g.strokeStyle = '#7a2a10'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(-6, -22); g.lineTo(6, -22); g.lineTo(3, 2); g.lineTo(-3, 2); g.closePath(); g.stroke(); g.fill();
        g.beginPath(); g.arc(0, 11, 4, 0, 7); g.stroke(); g.fill(); g.restore();
      } else if (t < 2.2) {
        const pul = 1 + 0.25 * Math.sin(t * 22), grow = Math.min(1, (t - 0.4) / 0.2);
        drawVein(g, h.x + 4.5 * u, h.y - 0.5 * u, 5 * u * pul * grow, '#ff2a1a');
        if (scrib && t > 1.6) { // pixel-ish "#@%!" cloud
          const a = Math.min(1, (t - 1.6) / 0.15), cx = h.x, cy = h.y - 10 * u + Math.sin(t * 30) * 2;
          g.save(); g.globalAlpha = a; g.fillStyle = '#f2f2f2'; g.strokeStyle = '#555'; g.lineWidth = 2;
          for (const [dx, dy, r] of [[-26, 0, 16], [0, -8, 20], [26, 0, 16], [-10, 8, 14], [14, 8, 14]]) { g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, 7); g.fill(); }
          g.fillStyle = '#c0281a'; g.font = 'bold 22px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('#@%!', cx + Math.sin(t * 50) * 1.5, cy + 2); g.restore();
        }
      }
    },
    end() { C.tint = null; },
  };
}, { test: () => ({}) });
