// 'working': Claude is busy. Critter in smart glasses types on a little laptop (lid back faces us, screen glow
// spills on its face, code scrolls in the lenses). When SM.claude.busy goes false: close lid, glasses off, stretch.
SM.registerAction('working', (params) => {
  const C = SM.critter, E = SM.ease, P = Math.PI;
  let now = 0, tWrap = -1, wk = 0, tapN = 0, nextTap = 0.3, nextGlyph = 1, pressL = -9, pressR = -9;
  const glyphs = [];
  const geom = () => { const u = SM.u(), g = SM.groundY(); return { u, g, lw: 11 * u, lh: 3 * u }; };

  return {
    update(dt, t) {
      if (params.simulate) params.simulate(t);
      now = t;
      const { u, g, lh } = geom(), p = C.pose;
      p.walking = false;
      if (tWrap < 0 && (!SM.claude.busy || t > 600)) tWrap = t;
      wk = tWrap < 0 ? 0 : Math.min(1, (t - tWrap) / 0.6);

      if (tWrap < 0) {
        // typing in bursts: ~6 taps/s, short pause every few seconds; a click sound on about every other tap
        if (t > nextTap) {
          const pause = (t % 3.2) > 2.7;
          if (!pause) { if (tapN++ % 2) pressR = t; else pressL = t; if (tapN % 2) SM.sfx('type', { vol: 0.3, pitch: SM.rand(0.9, 1.2) }); }
          nextTap = t + SM.rand(0.13, 0.2);
        }
        const dip = (pt) => { const a = t - pt; return a < 0 ? 0 : a < 0.06 ? a / 0.06 : Math.max(0, 1 - (a - 0.06) / 0.1); };
        const kbY = g - 4.6 * u;   // keyboard sits just behind the lid top; hands disappear behind the lid
        for (const s of ['L', 'R']) {
          const d = dip(s === 'L' ? pressL : pressR), hx = C.x + (s === 'L' ? -3.2 : 3.2) * u, hy = kbY + d * 0.9 * u;
          SM.aimArm(s, hx, hy); const sh = SM.shoulder(s);
          (s === 'L' ? p.armL : p.armR).len = SM.clamp(Math.hypot(hx - sh.x, hy - sh.y) / u, 1.5, 5);
        }
        const nodPh = t % 3.7, nod = nodPh < 0.45 ? Math.sin(nodPh / 0.45 * P) : 0;
        p.tilt = 0.02 * Math.sin(t * 1.3); p.squash = 1 - 0.035 * nod;
        p.eyes = (t % 4.3) > 4.15 ? 'closed' : 'open'; p.lookX = 0; p.lookY = 0.7 + 0.3 * nod;
        if (t > nextGlyph) {
          nextGlyph = t + SM.rand(0.9, 1.6);
          glyphs.push({ x: C.x + SM.rand(-5, 5) * u, t: 0, ch: Math.random() < 0.7 ? '</>' : '⚙', vx: SM.rand(-12, 12) });
        }
      } else {
        // wrap-up: lid closes (0-0.35), glasses lift off (0.15-0.55), big stretch (0.3-1)
        const s = E.outBack(SM.clamp((wk - 0.3) / 0.5, 0, 1));
        p.armL.a = SM.lerp(P * 0.75, -P / 2 - 0.35, s); p.armR.a = SM.lerp(P * 0.25, -P / 2 + 0.35, s);
        p.armL.len = p.armR.len = SM.lerp(2, 3.6, s);
        p.squash = 1 + 0.08 * Math.sin(Math.min(1, s) * P / 2); p.tilt = 0;
        p.eyes = wk > 0.35 ? 'happy' : 'open'; p.lookY = 0;
        if (wk >= 1) return true;
      }
      for (let i = glyphs.length - 1; i >= 0; i--) { const q = glyphs[i]; q.t += dt; q.x += q.vx * dt; if (q.t > 1.2) glyphs.splice(i, 1); }
      return false;
    },

    drawFront(ctx) {
      const { u, g, lw, lh } = geom(), t = now, p = C.pose;
      const intro = E.outBack(Math.min(1, t / 0.3)), fadeOut = 1 - SM.clamp((wk - 0.75) / 0.25, 0, 1);
      const lidK = 1 - E.inOutCubic(SM.clamp(wk / 0.35, 0, 1)); // 1 = open, 0 = closed
      const glassK = SM.clamp((wk - 0.15) / 0.4, 0, 1);

      // --- smart glasses (body-local coords, same transform as core's critter)
      if (glassK < 1) {
        const lx = SM.clamp(p.lookX, -1, 1) * 0.6 * u, ly = SM.clamp(p.lookY, -1, 1) * 0.5 * u;
        ctx.save(); ctx.translate(C.x, C.y); ctx.rotate(p.tilt); ctx.scale(1, p.squash);
        ctx.translate(0, -E.inQuad(glassK) * 4 * u); ctx.globalAlpha = (1 - glassK) * Math.min(1, t / 0.3);
        const lenses = [[-4.8 * u + lx, -8.8 * u + ly], [1.4 * u + lx, -8.8 * u + ly]], LW = 3.6 * u, LH = 3.4 * u;
        ctx.fillStyle = 'rgba(120,230,255,0.22)';
        for (const [x, y] of lenses) ctx.fillRect(x, y, LW, LH);
        // HUD: code lines scrolling + a cyan scanline sweeping across both lenses
        ctx.save(); ctx.beginPath(); for (const [x, y] of lenses) ctx.rect(x, y, LW, LH); ctx.clip();
        ctx.fillStyle = 'rgba(160,255,230,0.55)';
        const step = 0.8 * u, off = (t * 2.2 * u) % step;
        for (const [x, y] of lenses) for (let i = 0; i < 6; i++) {
          const yy = y + LH - off - i * step; const w = (0.8 + ((i * 7 + Math.floor(t * 2.2)) % 5) * 0.45) * u;
          ctx.fillRect(x + 0.4 * u, yy, Math.min(w, LW - 0.8 * u), Math.max(1, 0.18 * u));
        }
        const sweep = ((t % 1.6) / 1.6) * 16 * u - 6 * u;
        const gr = ctx.createLinearGradient(sweep - 1.2 * u, 0, sweep + 1.2 * u, 0);
        gr.addColorStop(0, 'rgba(0,240,255,0)'); gr.addColorStop(0.5, 'rgba(120,250,255,0.9)'); gr.addColorStop(1, 'rgba(0,240,255,0)');
        ctx.fillStyle = gr; ctx.fillRect(-6 * u, -9 * u, 12 * u, 4 * u);
        ctx.restore();
        // thick rims, bridge, temple arms
        ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 0.6 * u;
        for (const [x, y] of lenses) ctx.strokeRect(x, y, LW, LH);
        ctx.fillStyle = '#1b1b1b';
        ctx.fillRect(lenses[0][0] + LW, -7.9 * u + ly, lenses[1][0] - lenses[0][0] - LW, 0.6 * u);
        ctx.fillRect(-6 * u, -8.2 * u + ly, lenses[0][0] + 6 * u, 0.5 * u);
        ctx.fillRect(lenses[1][0] + LW, -8.2 * u + ly, 6 * u - lenses[1][0] - LW, 0.5 * u);
        ctx.fillStyle = '#00e5ff'; ctx.fillRect(lenses[1][0] + LW - 0.9 * u, -8.8 * u + ly, 0.5 * u, 0.3 * u); // status LED
        ctx.restore();
      }

      // --- laptop: base slab on the ground, lid back faces the viewer, screen glow spills over the top edge
      if (fadeOut <= 0) return;
      ctx.save(); ctx.globalAlpha = fadeOut;
      ctx.translate(C.x, g); ctx.scale(intro, intro);
      const curLh = lh * lidK + 0.5 * u;
      if (lidK > 0.05) {
        const glow = ctx.createRadialGradient(0, -curLh, 0, 0, -curLh, Math.max(0.1, 9 * u));
        glow.addColorStop(0, `rgba(120,230,255,${0.45 * lidK})`); glow.addColorStop(1, 'rgba(120,230,255,0)');
        ctx.fillStyle = glow; ctx.fillRect(-10 * u, -curLh - 9 * u, 20 * u, 9 * u);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-lw / 2 - u, -0.3 * u, lw + 2 * u, 0.6 * u); // shadow
      ctx.fillStyle = '#9aa0b2'; ctx.fillRect(-lw / 2 - 0.6 * u, -1.1 * u, lw + 1.2 * u, 1.1 * u);   // base
      ctx.fillStyle = '#6c7184'; ctx.fillRect(-lw / 2 - 0.6 * u, -0.4 * u, lw + 1.2 * u, 0.4 * u);
      ctx.fillStyle = '#c3c8d6'; ctx.fillRect(-lw / 2, -1.1 * u - curLh, lw, curLh);                // lid back
      ctx.fillStyle = '#e3e7f0'; ctx.fillRect(-lw / 2, -1.1 * u - curLh, lw, 0.4 * u);
      if (lidK > 0.3) {
        const cy = -1.1 * u - curLh / 2, pulse = 0.6 + 0.4 * Math.sin(t * 3);
        ctx.save(); ctx.shadowColor = '#ff9a5c'; ctx.shadowBlur = 8 * pulse; ctx.fillStyle = `rgba(217,119,87,${0.7 + 0.3 * pulse})`;
        for (let i = 0; i < 4; i++) { ctx.save(); ctx.translate(0, cy - 0.4 * u); ctx.rotate(i * P / 4); ctx.fillRect(-1.1 * u, -0.22 * u, 2.2 * u, 0.44 * u); ctx.restore(); }
        ctx.restore();
        // progress bar strip
        const bw = lw - 4 * u, by = cy + 1.2 * u, prog = (t * 0.18) % 1;
        ctx.fillStyle = '#4a4f62'; ctx.fillRect(-bw / 2, by, bw, 0.5 * u);
        ctx.fillStyle = '#5ef0ff'; ctx.fillRect(-bw / 2, by, bw * prog, 0.5 * u);
      }
      ctx.restore();

      // --- little hands resting on the lid edge (on the keys behind it), dipping on each tap
      if (wk === 0) for (const s of ['L', 'R']) {
        const h = SM.hand(s);
        ctx.fillStyle = 'rgba(60,25,10,0.55)'; ctx.fillRect(h.x - u - 1.5, h.y - u - 1.5, 2 * u + 3, 2 * u + 3);
        ctx.fillStyle = C.tint || C.color; ctx.fillRect(h.x - u, h.y - u, 2 * u, 2 * u);
      }
      // --- floating '</>' / gear glyphs
      ctx.font = `bold ${Math.round(2.2 * u)}px "Consolas", monospace`; ctx.textAlign = 'center';
      for (const q of glyphs) {
        const k = q.t / 1.2; ctx.globalAlpha = Math.max(0, 1 - k * k) * fadeOut;
        ctx.fillStyle = q.ch === '⚙' ? '#ffe27a' : '#8ff0ff';
        ctx.fillText(q.ch, q.x, g - lh - 2 * u - E.outCubic(k) * 8 * u);
      }
      ctx.globalAlpha = 1;
    },
  };
}, { test: () => ({ simulate: (t) => { SM.claude.busy = t < 4; } }) });
