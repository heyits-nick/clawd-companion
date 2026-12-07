// 'thinking': Claude got a prompt. Hand propping the chin, eyes up-and-aside, a typing-dots bubble above.
// Loops until core/app replaces it (60 s safety).
SM.registerAction('thinking', (params) => {
  const C = SM.critter, E = SM.ease;
  let now = 0, said = false, blinkAt = 2.2;
  SM.sfx('blip', { vol: 0.3 });
  return {
    update(dt, t) {
      now = t;
      const p = C.pose;
      p.walking = false; p.squash = 1;
      p.tilt = -0.07 * E.outCubic(Math.min(1, t / 0.5)) + Math.sin(t * 0.9) * 0.012;
      p.lookX = -0.8; p.lookY = -1;
      if (t > blinkAt + 0.16) blinkAt = t + SM.rand(2.5, 4.5);
      p.eyes = t > blinkAt ? 'closed' : 'open';
      p.armL.a = Math.PI * 0.72; p.armL.len = 2;   // relaxed, hanging down-left
      p.armR.a = 1.35; p.armR.len = 0;             // drawn bent (hand on chin) in drawFront
      if (!said && t > 4) { said = true; SM.say('hmm…', 1200); }
      return t > 60;
    },
    drawFront(ctx) {
      const u = SM.u(), t = now, p = C.pose;
      // --- bent right arm, hand under the chin with a slow periodic tap (body-local coords, like core)
      const tapPh = (t % 1.1) / 1.1, tap = tapPh < 0.18 ? Math.sin(tapPh / 0.18 * Math.PI) : 0;
      const sh = [5.5 * u, -6 * u], el = [6.4 * u, -2.0 * u], hd = [3.8 * u, (-3.3 - 0.35 * tap) * u];
      ctx.save(); ctx.translate(C.x, C.y); ctx.rotate(p.tilt); ctx.scale(1, p.squash);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const limb = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...sh); ctx.lineTo(...el); ctx.lineTo(...hd); ctx.stroke(); };
      limb(2 * u + 3, 'rgba(60,25,10,0.55)'); limb(2 * u, C.tint || C.color);
      ctx.fillStyle = 'rgba(60,25,10,0.55)'; ctx.fillRect(hd[0] - 1.1 * u - 1.5, hd[1] - 1.1 * u - 1.5, 2.2 * u + 3, 2.2 * u + 3);
      ctx.fillStyle = C.tint || C.color; ctx.fillRect(hd[0] - 1.1 * u, hd[1] - 1.1 * u, 2.2 * u, 2.2 * u);
      ctx.fillStyle = 'rgba(60,25,10,0.55)'; ctx.fillRect(hd[0] - 1.1 * u, hd[1] - 1.6 * u - 0.6 * tap * u, 0.6 * u, 0.6 * u); // tapping finger
      ctx.restore();

      // --- typing-dots bubble, up-and-aside where the eyes look
      const k = Math.min(1, t / 0.4), sc = Math.max(0, E.outBack(k));
      if (sc <= 0.01) return;
      const bw = 10 * u, bh = 4.6 * u;
      const bx = SM.clamp(C.x - 10 * u, bw / 2 + 4, SM.W - bw / 2 - 4), by = Math.max(bh / 2 + 4, C.y - 16 * u);
      ctx.save(); ctx.globalAlpha = k;
      ctx.translate(bx, by); ctx.scale(sc, sc);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = Math.max(1.5, 0.35 * u);
      const tails = [[(C.x - 6.2 * u - bx), (C.y - 11.2 * u - by), 0.55 * u], [(C.x - 7.6 * u - bx), (C.y - 12.8 * u - by), 0.85 * u]];
      for (const [x, y, r] of tails) { ctx.beginPath(); ctx.arc(x / sc, y / sc, Math.max(0, r), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, Math.max(0, bh / 2)); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const b = Math.max(0, Math.sin(t * 6 - i * 0.9));
        ctx.globalAlpha = k * (0.45 + 0.55 * b);
        ctx.fillStyle = '#6b7080';
        ctx.beginPath(); ctx.arc((i - 1) * 2.4 * u, -b * 0.8 * u + 0.2 * u, Math.max(0, 0.7 * u), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    },
  };
}, { test: () => ({}) });
