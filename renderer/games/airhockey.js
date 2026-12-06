// Air hockey: user (right, cyan) vs the critter (left, orange). First to 5.
SM.registerAction('airhockey', (params) => {
  const C = SM.critter, u = SM.u();
  const L = 50, R = SM.W - 50, T = 78, B = Math.max(T + 300, SM.floorY - 34);
  const CX = (L + R) / 2, CY = (T + B) / 2, GH = Math.min(190, (B - T) * 0.34);
  const RM = 36, RP = 20, MAXP = 1700, WIN = 5;
  const COL_C = '#ff9a5c', COL_U = '#4fd8ff';
  const clamp = SM.clamp;
  const mal = (x, y) => ({ x, y, px: x, py: y, vx: 0, vy: 0 });
  const ai = mal(L + 120, CY), me = mal(R - 120, CY);
  const puck = { x: CX, y: CY, vx: 0, vy: 0, trail: [] };
  const score = { c: 0, u: 0 };
  const g = { puck, ai, me, cx: CX, cy: CY, L, R, T, B };
  let aiTx = ai.x, aiTy = ai.y, aiTimer = 0, aiNoise = 0;
  let serveT = 1.2, flash = 0, flashCol = '#fff', goalT = 99, goalCol = '#fff', goalTxt = '';
  let react = null, over = false, overT = 0, winner = '', hitCd = 0, stall = 0;
  SM.capture(true, true);

  function placePuck(side) { // side: 'c' = Clawd's half, 'u' = user's half
    puck.x = side === 'c' ? L + (CX - L) * 0.55 : R - (R - CX) * 0.55; puck.y = CY + SM.rand(-80, 80);
    puck.vx = puck.vy = 0; puck.trail.length = 0; serveT = 1.0;
  }
  placePuck(Math.random() < 0.5 ? 'c' : 'u');

  function goal(who) { // who scored: 'c' or 'u'
    score[who]++; SM.sfx('goal');
    SM.sfx(who === 'c' ? 'boo' : 'cheer');
    goalCol = who === 'c' ? COL_C : COL_U; flashCol = goalCol; flash = 1; goalT = 0; goalTxt = 'GOAL!';
    const gx = who === 'c' ? R : L;
    SM.fx.burst(gx, puck.y, 46, { color: goalCol, minSpeed: 150, maxSpeed: 650, life: 1, size: 5, shape: 'spark', glow: true, drag: 1.5 });
    SM.fx.burst(gx, puck.y, 20, { color: '#ffffff', minSpeed: 80, maxSpeed: 400, life: 0.7, size: 4, shape: 'circle', glow: true, drag: 1 });
    SM.fx.ring(gx, puck.y, goalCol, 140, 0.7, 6);
    react = { t: 0, type: who === 'c' ? 'happy' : 'sad' };
    if (score[who] >= WIN) {
      over = true; overT = 0; winner = who; SM.sfx(who === 'u' ? 'win' : 'lose'); goalTxt = who === 'c' ? 'Clawd wins!' : 'You win!';
      SM.say(who === 'c' ? 'Better luck next time!' : 'You got me... gg!', 3000);
    } else {
      SM.say(who === 'c' ? ['Gotcha!', 'Too easy!', 'Ha!'][score.c % 3] : ['Noooo!', 'Lucky shot!', 'Hmph!'][score.u % 3], 1400);
      placePuck(who === 'c' ? 'u' : 'c'); // serve to the side that got scored on
    }
    if (over) { puck.x = CX; puck.y = CY; puck.vx = puck.vy = 0; puck.trail.length = 0; serveT = 99; }
  }

  function collide(m, sub) {
    const dx = puck.x - m.x, dy = puck.y - m.y, d = Math.hypot(dx, dy), min = RM + RP;
    if (d >= min || d === 0) return;
    const nx = dx / d, ny = dy / d;
    puck.x = m.x + nx * min; puck.y = m.y + ny * min;
    const rv = (puck.vx - m.vx) * nx + (puck.vy - m.vy) * ny;
    if (rv < 0) {
      puck.vx -= 1.85 * rv * nx; puck.vy -= 1.85 * rv * ny;
      if (hitCd <= 0 && -rv > 150) {
        hitCd = 0.08; SM.sfx('hit', { vol: Math.min(1, -rv / 900) });
        SM.fx.burst(puck.x - nx * RP, puck.y - ny * RP, 6, { color: m === me ? COL_U : COL_C, minSpeed: 60, maxSpeed: 260, life: 0.35, size: 3, shape: 'spark', glow: true });
      }
    }
  }

  function step(dt) {
    // --- user mallet ---
    const tx = clamp(SM.input.x < 0 ? me.x : SM.input.x, CX + RM + 4, R - RM), ty = clamp(SM.input.y < 0 ? me.y : SM.input.y, T + RM, B - RM);
    me.px = me.x; me.py = me.y;
    const ddx = tx - me.x, ddy = ty - me.y, dd = Math.hypot(ddx, ddy), mv = Math.min(dd, 2200 * dt);
    if (dd > 0) { me.x += ddx / dd * mv; me.y += ddy / dd * mv; }
    me.vx = (me.x - me.px) / dt; me.vy = (me.y - me.py) / dt;
    // --- AI mallet ---
    aiTimer -= dt;
    if (aiTimer <= 0) { // reaction lag: only re-plan ~7x/s
      aiTimer = 0.14; aiNoise = SM.rand(-26, 26);
      const onMine = puck.x < CX + 10;
      if (over || serveT > 0 && puck.x > CX) { aiTx = L + 110; aiTy = CY; }
      else if (!onMine) { aiTx = L + 95; aiTy = clamp(CY + (puck.y - CY) * 0.75 + aiNoise, CY - GH * 0.5, CY + GH * 0.5); }
      else {
        const gy = CY + SM.rand(-GH * 0.4, GH * 0.4), vx = R - puck.x, vy = gy - puck.y, vl = Math.hypot(vx, vy) || 1;
        const far = Math.hypot(puck.x - ai.x, puck.y - ai.y) > 120 || ai.x > puck.x - 10;
        const off = far ? 75 : -30;
        aiTx = puck.x - vx / vl * off + aiNoise * 0.5; aiTy = puck.y - vy / vl * off + aiNoise * 0.5;
      }
    }
    ai.px = ai.x; ai.py = ai.y;
    const ax = clamp(aiTx, L + RM, CX - RM - 4) - ai.x, ay = clamp(aiTy, T + RM, B - RM) - ai.y, ad = Math.hypot(ax, ay), asp = Math.min(ad * 8, 720) * dt;
    if (ad > 0) { const mvA = Math.min(ad, asp); ai.x += ax / ad * mvA; ai.y += ay / ad * mvA; }
    ai.vx = (ai.x - ai.px) / dt; ai.vy = (ai.y - ai.py) / dt;
    // --- puck, sub-stepped ---
    if (serveT > 0) { serveT -= dt; return; }
    puck.vx *= 1 - 0.28 * dt; puck.vy *= 1 - 0.28 * dt;
    const sp = Math.hypot(puck.vx, puck.vy), mm = Math.max(Math.hypot(me.vx, me.vy), Math.hypot(ai.vx, ai.vy));
    const n = Math.max(1, Math.ceil((sp + mm) * dt / 8)), h = dt / n;
    const sx0 = ai.px, sy0 = ai.py, ex0 = me.px, ey0 = me.py, sx1 = ai.x, sy1 = ai.y, ex1 = me.x, ey1 = me.y;
    for (let i = 1; i <= n; i++) {
      const f = i / n;
      puck.x += puck.vx * h; puck.y += puck.vy * h;
      const a = { x: sx0 + (sx1 - sx0) * f, y: sy0 + (sy1 - sy0) * f, vx: ai.vx, vy: ai.vy };
      const b = { x: ex0 + (ex1 - ex0) * f, y: ey0 + (ey1 - ey0) * f, vx: me.vx, vy: me.vy };
      collide(a, true); collide(b, true);
      if (puck.y < T + RP) { puck.y = T + RP; puck.vy = Math.abs(puck.vy) * 0.92; SM.sfx('bounce'); }
      if (puck.y > B - RP) { puck.y = B - RP; puck.vy = -Math.abs(puck.vy) * 0.92; SM.sfx('bounce'); }
      const inSlot = Math.abs(puck.y - CY) < GH / 2 - 6;
      if (puck.x < L + RP && !inSlot) { puck.x = L + RP; puck.vx = Math.abs(puck.vx) * 0.92; SM.sfx('bounce'); }
      if (puck.x > R - RP && !inSlot) { puck.x = R - RP; puck.vx = -Math.abs(puck.vx) * 0.92; SM.sfx('bounce'); }
      if (puck.x < L - 6) { goal('u'); return; }
      if (puck.x > R + 6) { goal('c'); return; }
    }
    const s2 = Math.hypot(puck.vx, puck.vy);
    if (s2 > MAXP) { puck.vx *= MAXP / s2; puck.vy *= MAXP / s2; }
    // nudge a dead puck so nobody is stuck waiting
    stall = s2 < 12 ? stall + dt : 0;
    if (stall > 4) { puck.vx += SM.rand(-200, 200); puck.vy += SM.rand(-200, 200); stall = 0; }
  }

  function poseCritter(dt, t) {
    const p = C.pose; let hop = 0;
    C.facing = 1; C.vx = C.vy = 0; C.onGround = false; C.scale = 1;
    // stand just behind the mallet, feet a bit below it
    C.x = Math.max(34, ai.x - 58); C.y = ai.y + 30; p.walking = false;
    p.lookX = clamp((puck.x - C.x) / 400, -1, 1); p.lookY = clamp((puck.y - C.y) / 300, -1, 1);
    p.eyes = 'open'; p.squash = 1; p.tilt = clamp(ai.vy / 6000, -0.08, 0.08);
    SM.aimArm('R', ai.x - 10, ai.y); p.armR.len = clamp(SM.dist(SM.shoulder('R').x, SM.shoulder('R').y, ai.x - 10, ai.y) / SM.u(), 2, 6);
    p.armL.a = Math.PI + 0.4 + Math.sin(t * 3) * 0.1; p.armL.len = 2;
    if (react) {
      react.t += dt; const k = react.t;
      if (react.type === 'happy' && k < 2) { hop = Math.abs(Math.sin(k * 9)) * 30 * Math.exp(-k * 1.1); p.eyes = 'happy'; p.armL.a = -Math.PI / 2 - 0.5; p.armL.len = 4; }
      else if (react.type === 'sad' && k < 1.6) { p.squash = 0.82 + 0.1 * Math.sin(k * 3); p.eyes = 'closed'; p.armL.a = Math.PI / 2 + 0.3; }
      else if (over && winner === 'c') { p.eyes = 'happy'; hop = Math.abs(Math.sin(t * 7)) * 22; }
      else if (k > 2) react = over ? react : null;
    }
    C.y -= hop;
  }

  return {
    update(dt, t) {
      dt = Math.min(dt, 1 / 30);
      if (params.simulate) params.simulate(t, g);
      hitCd -= dt; flash = Math.max(0, flash - dt * 2.2); goalT += dt;
      if (over) { overT += dt; step(dt); if (overT > 3.2) return true; }
      else step(dt);
      puck.trail.push({ x: puck.x, y: puck.y }); if (puck.trail.length > 16) puck.trail.shift();
      poseCritter(dt, t);
      return false;
    },
    drawBehind(ctx) {
      const W = R - L, Hh = B - T;
      const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
      // rink surface
      const gr = ctx.createLinearGradient(0, T, 0, B); gr.addColorStop(0, 'rgba(14,22,50,0.80)'); gr.addColorStop(1, 'rgba(6,10,28,0.88)');
      rr(L, T, W, Hh, 60); ctx.fillStyle = gr; ctx.fill();
      const sh = ctx.createLinearGradient(L, T, L, T + Hh * 0.45); sh.addColorStop(0, 'rgba(255,255,255,0.10)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      rr(L + 4, T + 4, W - 8, Hh * 0.45, 56); ctx.fillStyle = sh; ctx.fill();
      // markings
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(120,200,255,0.35)';
      ctx.beginPath(); ctx.moveTo(CX, T + 6); ctx.lineTo(CX, B - 6); ctx.stroke();
      ctx.beginPath(); ctx.arc(CX, CY, 90, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(120,200,255,0.5)'; ctx.beginPath(); ctx.arc(CX, CY, 7, 0, 7); ctx.fill();
      // neon border
      ctx.save(); ctx.shadowColor = '#7a6bff'; ctx.shadowBlur = 22; ctx.lineWidth = 6; ctx.strokeStyle = '#9d8cff';
      rr(L, T, W, Hh, 60); ctx.stroke(); ctx.restore();
      // goal slots
      for (const [gx, col, dir] of [[L, COL_C, 1], [R, COL_U, -1]]) {
        ctx.fillStyle = '#03050c'; ctx.fillRect(gx - 7, CY - GH / 2, 14, GH);
        ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 26; ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(gx, CY - GH / 2); ctx.lineTo(gx, CY + GH / 2); ctx.stroke();
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(gx + dir * 12, CY - GH / 2); ctx.lineTo(gx + dir * 12, CY + GH / 2); ctx.stroke();
        ctx.restore();
      }
      // puck trail
      const tr = puck.trail;
      ctx.save(); ctx.lineCap = 'round'; ctx.shadowColor = '#bff'; ctx.shadowBlur = 14;
      for (let i = 1; i < tr.length; i++) {
        const k = i / tr.length; ctx.strokeStyle = `rgba(160,235,255,${k * 0.5})`; ctx.lineWidth = RP * 2 * k * 0.9;
        ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
      }
      ctx.restore();
      // puck
      const pulse = serveT > 0 ? 1 + 0.12 * Math.sin(SM.time * 18) : 1;
      ctx.save(); ctx.shadowColor = '#9ef'; ctx.shadowBlur = 20;
      ctx.fillStyle = '#e9fbff'; ctx.beginPath(); ctx.arc(puck.x, puck.y, RP * pulse, 0, 7); ctx.fill();
      ctx.restore(); ctx.strokeStyle = '#5bb'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(puck.x, puck.y, RP * 0.62, 0, 7); ctx.stroke();
      // mallets
      for (const [m, col] of [[ai, COL_C], [me, COL_U]]) {
        ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 24;
        const rg = ctx.createRadialGradient(m.x - 10, m.y - 10, 4, m.x, m.y, RM);
        rg.addColorStop(0, '#fff'); rg.addColorStop(0.25, col); rg.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(m.x, m.y, RM, 0, 7); ctx.fill();
        ctx.restore();
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(m.x, m.y, RM, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(m.x, m.y, RM * 0.55, 0, 7); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(m.x, m.y, RM * 0.22, 0, 7); ctx.fill();
      }
    },
    drawFront(ctx) {
      // goal flash
      if (flash > 0) { ctx.globalAlpha = flash * 0.28; ctx.fillStyle = flashCol; ctx.fillRect(0, 0, SM.W, SM.H); ctx.globalAlpha = 1; }
      // scoreboard
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(8,10,25,0.7)'; const pw = 300, px = CX - pw / 2;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px, 8, pw, 40, 20) : ctx.rect(px, 8, pw, 40); ctx.fill();
      ctx.font = 'bold 24px "Segoe UI", sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`Clawd ${score.c} — You ${score.u}`, CX, 29);
      ctx.font = '13px "Segoe UI", sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
      ctx.fillText('Move your mouse to play · first to 5 · Esc to quit', CX, 62); ctx.shadowBlur = 0;
      // GOAL text
      const gt = over ? overT : goalT, life = over ? 99 : 1.3;
      if (gt < life) {
        const s = SM.ease.outBack(Math.min(1, gt / 0.35)), a = over ? 1 : clamp((life - gt) / 0.4, 0, 1);
        ctx.save(); ctx.globalAlpha = a; ctx.translate(CX, CY); ctx.scale(s, s);
        ctx.font = 'bold 110px "Segoe UI Black", "Segoe UI", sans-serif'; ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineJoin = 'round';
        ctx.shadowColor = goalCol; ctx.shadowBlur = 30; ctx.strokeText(goalTxt, 0, 0); ctx.fillStyle = goalCol; ctx.fillText(goalTxt, 0, 0);
        ctx.restore();
      }
    },
    end() { C.onGround = false; C.vx = C.vy = 0; },
  };
}, {
  test: () => ({
    simulate(t, g) { // fake user: chase the puck when it is on the right half, else wait
      const p = g.puck, I = SM.input;
      if (p.x > g.cx - 40) { I.x = p.x + 28 + Math.sin(t * 3) * 14; I.y = p.y + Math.sin(t * 5) * 22; }
      else { I.x = g.R - 130; I.y = g.cy + Math.sin(t * 1.3) * 110; }
    },
  }),
});
