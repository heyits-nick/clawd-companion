// 'typing': the critter types along on a tiny keyboard whenever the user types.
(() => {
  let lastKey = -99, count = 0;
  const chars = []; // what was typed, in order; null for keys with no letter (space, enter) or hidden ones (password fields)
  // a letter is kept only until the critter's finger hits a key for it; nothing is held while another action plays
  SM.on('key', (ev) => { lastKey = SM.time; count++; if (SM.current() !== 'typing') chars.length = 0; chars.push((ev && ev.ch) || null); if (chars.length > 64) chars.shift(); });

  const COLS = 9, ROWS = 3;
  const GCOL = ['#ffe27a', '#8ff0c0', '#8fd0ff', '#ff9ec7', '#ffffff'];

  SM.registerAction('typing', (params) => {
    const E = SM.ease, C = SM.critter;
    let now = 0, seen = Math.max(0, count - 1), p = 0, up = true, tLeave = 0, hand = 0, nextSteam = 0, nextSweat = 0;
    const times = [];                       // recent press times (for typing speed)
    const side = { L: { t: -9, x: 0, y: 0 }, R: { t: -9, x: 0, y: 0 } };
    const keyT = Array.from({ length: ROWS * COLS }, () => -9);
    const glyphs = [];
    lastKey = Math.max(lastKey, SM.time);

    const geom = () => {
      const u = SM.u(), w = 26 * u, h = 5 * u;
      return { u, w, h, l: C.x - w / 2, top: C.y - h, kw: (w - 1 * u) / COLS, kh: (h - 1 * u) / ROWS };
    };
    const keyPos = (g, r, c) => ({ x: g.l + 0.5 * g.u + (c + 0.5) * g.kw, y: g.top + 0.5 * g.u + (r + 0.5) * g.kh });

    function press(t) {
      const g = geom(), s = hand++ % 2 ? 'R' : 'L';
      const r = Math.floor(SM.rand(0, ROWS)), c = Math.floor(SM.rand(0, 5)) + (s === "R" ? 4 : 0);
      const k = keyPos(g, r, c);
      keyT[r * COLS + c] = t; Object.assign(side[s], { t, x: k.x, y: k.y });
      times.push(t);
      const ch = chars.shift(); // the letter the user actually typed; nothing flies out for keys without one
      if (ch) glyphs.push({ x: k.x, y: g.top - 4, vx: SM.rand(-25, 25), t: 0, ch, col: GCOL[Math.floor(SM.rand(0, GCOL.length))] });
    }
    const rate = (t) => { while (times.length && t - times[0] > 0.8) times.shift(); return times.length / 0.8; };
    const pressAmt = (s, t) => { const a = t - s.t; return a < 0 ? 0 : a < 0.08 ? a / 0.08 : Math.max(0, 1 - (a - 0.08) / 0.12); };

    return {
      update(dt, t) {
        if (params.simulate) params.simulate(t);
        while (seen < count) { seen++; if (!up) up = true; press(t); }
        if (up && (SM.time - lastKey > 1.5 || t > 60)) { up = false; tLeave = t; }
        p = SM.clamp(p + (up ? dt / 0.3 : -dt / 0.25), 0, 1);
        if (!up && p <= 0) return true;

        const g = geom(), u = g.u, pose = C.pose, r = rate(t), hot = SM.clamp((r - 4) / 5, 0, 1);
        now = t; const sc = this.sc = up ? E.outBack(p) : Math.max(0, 1 - E.inBack(1 - p));
        pose.walking = false;
        const aA = pressAmt(side.L, t), aB = pressAmt(side.R, t);
        pose.squash = 0.94 - 0.02 * Math.max(aA, aB) * (0.5 + hot) * sc;
        pose.tilt = 0.035 * sc + (hot > 0.5 ? Math.sin(t * 60) * 0.012 : 0);
        pose.eyes = hot > 0.6 ? 'angry' : 'open'; pose.lookY = 0.9; pose.lookX = 0;
        // arms: hover over a key, dip onto it on press, back to rest as the keyboard goes away
        for (const s of ['L', 'R']) {
          const arm = s === 'L' ? pose.armL : pose.armR, S = side[s], a = s === 'L' ? aA : aB;
          if (sc < 0.3) { arm.a = s === 'L' ? Math.PI - 0.15 : 0.15; arm.len = 2; continue; }
          const hx = S.t > -9 ? S.x : C.x + (s === 'L' ? -3 : 3) * u, hy = g.top - 1.4 * u + a * 2 * u;
          SM.aimArm(s, hx, hy);
          const sh = SM.shoulder(s); arm.len = SM.clamp(Math.hypot(hx - sh.x, hy - sh.y) / u, 1.5, 6);
        }
        // intensity effects
        if (hot > 0 && up) {
          if (t > nextSweat) { nextSweat = t + 0.18 / hot; const sx = Math.random() < 0.5 ? -1 : 1;
            SM.fx.spawn({ x: C.x + sx * 5.5 * u, y: C.y - 9 * u, vx: sx * SM.rand(30, 90), vy: SM.rand(-190, -120), gravity: 700, life: 0.6, size: 3, color: '#8fd8ff', shape: 'circle' }); }
          if (hot > 0.6 && t > nextSteam) { nextSteam = t + 0.12;
            SM.fx.spawn({ x: C.x + SM.rand(-4, 4) * u, y: C.y - 10.5 * u, vx: SM.rand(-15, 15), vy: -70, life: 0.7, size: 4, grow: 8, color: 'rgba(235,235,245,0.75)', shape: 'circle' });
            SM.fx.spawn({ x: C.x + (Math.random() < 0.5 ? -1 : 1) * 11 * u, y: C.y - SM.rand(3, 9) * u, vx: 0, vy: 0, life: 0.15, size: 18, color: '#ffffff', shape: 'spark' }); }
        }
        for (let i = glyphs.length - 1; i >= 0; i--) { const q = glyphs[i]; q.t += dt; q.x += q.vx * dt; if (q.t > 0.8) glyphs.splice(i, 1); }
      },
      drawFront(ctx) {
        const g = geom(), u = g.u, sc = this.sc || 0;
        if (sc > 0.01) {
          ctx.save(); ctx.translate(C.x, C.y); ctx.scale(sc, sc); ctx.translate(-C.x, -C.y);
          ctx.fillStyle = '#12121a'; ctx.fillRect(g.l - 0.5 * u, C.y - 0.2 * u, g.w + u, 0.7 * u); // shadow
          ctx.fillStyle = '#cfd2dc'; ctx.fillRect(g.l, g.top, g.w, g.h);
          ctx.fillStyle = '#9094a6'; ctx.fillRect(g.l, g.top + g.h - 0.5 * u, g.w, 0.5 * u);
          for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
            const k = keyPos(g, r, c), a = now - keyT[r * COLS + c];
            const lit = a < 0.25 ? 1 - a / 0.25 : 0, dy = a < 0.12 ? 0.35 * u : 0;
            const kw = g.kw - 0.3 * u, kh = g.kh - 0.3 * u;
            ctx.fillStyle = lit > 0 ? `rgb(${69 + 186 * lit | 0},${74 + 152 * lit | 0},${92 + 30 * lit | 0})` : '#454a5c';
            if (lit > 0.5) { ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 8; }
            ctx.fillRect(k.x - kw / 2, k.y - kh / 2 + dy, kw, kh - dy * 0.5); ctx.shadowBlur = 0;
          }
          ctx.restore();
          // little hands on the keys
          ctx.fillStyle = C.color;
          if (sc > 0.5) for (const s of ['L', 'R']) { const h = SM.hand(s); ctx.fillRect(h.x - u, h.y - u, 2 * u, 2 * u); }
        }
        ctx.font = `bold ${Math.round(2.8 * u)}px "Consolas", monospace`; ctx.textAlign = 'center';
        for (const q of glyphs) { const k = q.t / 0.8; ctx.globalAlpha = 1 - k * k; ctx.fillStyle = q.col;
          ctx.fillText(q.ch, q.x, q.y - E.outCubic(k) * 38); }
        ctx.globalAlpha = 1;
      },
    };
  }, { test: () => { let next = 0, i = 0; const word = 'hello claude'; return { simulate: (t) => { if (t < 1.5 && t >= next) { next = t + 0.12; SM.emit('key', { ch: word[i++ % word.length].trim() || null }); } } }; } });
})();
