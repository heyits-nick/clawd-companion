// magneto: critter "resizes" the window the user is dragging with magnetic mind power.
SM.registerAction('magneto', (params) => {
  const C = SM.critter, TAU = Math.PI * 2;
  const MAG = '#ff3df2', PUR = '#a64dff', HOT = '#ffd6fb';
  let phase = 'blink', pt = 0, side = 'L', edges = ['R'], lastRect = null, flash = 0, landed = false;
  let ox = C.x, oy = C.y; // where we started the hop
  let beamSfx = null;
  SM.fx.burst(C.x, C.y - 6 * SM.u(), 22, { color: PUR, size: 4, shape: 'circle', glow: 10, drag: 3, minSpeed: 60, maxSpeed: 220, life: 0.5 });
  C.hidden = true; C.onGround = false; C.vx = C.vy = 0;

  const rs = () => SM.sys.resize;
  // which edges moved vs startRect; critter goes to the opposite side
  function detect(r, s) {
    if (!s) return;
    const e = [];
    if (Math.abs(r.x - s.x) > 2) e.push('L');
    if (Math.abs(r.x + r.width - s.x - s.width) > 2) e.push('R');
    if (Math.abs(r.y - s.y) > 2) e.push('T');
    if (Math.abs(r.y + r.height - s.y - s.height) > 2) e.push('B');
    if (!e.length) return;
    edges = e;
    const opp = { L: 'R', R: 'L', T: 'B', B: 'T' };
    side = opp[e.find(k => k === 'L' || k === 'R') || e[0]];
  }
  function target(r) {
    // stand well back from the window (per user) so the beams are visible; move closer, then inside, when the screen edge is near
    const u = SM.u(), gap = 24 * u, near = 9 * u, H = 6 * u; // feet sit 6u below body centre
    let x, y;
    if (side === 'L' || side === 'R') {
      y = r.y + r.height / 2 + H;
      if (side === 'L') { x = Math.max(7 * u, r.x - gap); if (x > r.x - near) x = r.x + near; }
      else { x = Math.min(SM.W - 7 * u, r.x + r.width + gap); if (x < r.x + r.width + near) x = r.x + r.width - near; }
    } else {
      x = r.x + r.width / 2;
      if (side === 'T') { y = Math.max(11 * u, r.y - 18 * u); if (y > r.y - 4 * u) y = r.y + 14 * u; }
      else { y = Math.min(SM.floorY, r.y + r.height + 28 * u); if (y < r.y + r.height + 14 * u) y = r.y + r.height - 4 * u; }
    }
    return { x: SM.clamp(x, 7 * u, SM.W - 7 * u), y: SM.clamp(y, 11 * u, SM.floorY) };
  }
  // segment of a dragged edge, with a point at fraction f along it
  function edgePt(r, k, f) {
    if (k === 'L') return { x: r.x, y: r.y + r.height * f };
    if (k === 'R') return { x: r.x + r.width, y: r.y + r.height * f };
    if (k === 'T') return { x: r.x + r.width * f, y: r.y };
    return { x: r.x + r.width * f, y: r.y + r.height };
  }
  function edgeSeg(r, k) { return [edgePt(r, k, 0), edgePt(r, k, 1)]; }
  const beamEnds = (r) => { const k = edges[0]; return { L: edgePt(r, k, 0.38), R: edgePt(r, k, 0.62) }; };

  function pose(r, t) {
    const p = C.pose, ends = beamEnds(r);
    p.eyes = 'angry'; p.walking = false;
    SM.aimArm('L', ends.L.x, ends.L.y); SM.aimArm('R', ends.R.x, ends.R.y);
    const pulse = 4.4 + Math.sin(t * 9) * 0.3; p.armL.len = pulse; p.armR.len = pulse;
    const dx = r.x + r.width / 2 - C.x; C.facing = dx >= 0 ? 1 : -1;
    p.tilt = side === 'L' ? 0.12 : side === 'R' ? -0.12 : 0;
    p.lookX = SM.clamp(dx / 200, -1, 1); p.lookY = SM.clamp((r.y + r.height / 2 - (C.y - 6 * SM.u())) / 200, -1, 1);
    C.glow = 14 + Math.sin(t * 7) * 6; C.glowColor = MAG;
  }

  function wavy(g, a, b, amp, freq, ph, w, col, alpha) {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, N = 28;
    g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = w; g.beginPath();
    for (let i = 0; i <= N; i++) {
      const f = i / N, env = Math.sin(f * Math.PI), o = Math.sin(f * freq * TAU - ph) * amp * env;
      const x = a.x + dx * f + nx * o, y = a.y + dy * f + ny * o;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }

  return {
    update(dt, t) {
      if (params.simulate) params.simulate(t);
      const R = rs(), r = R && R.rect;
      if (r) lastRect = { x: r.x, y: r.y, width: r.width, height: r.height };
      if (phase !== 'release' && (!R || !R.active || !r || t > 30)) { phase = 'release'; pt = 0; flash = 1;
        if (beamSfx) { beamSfx.stop(); beamSfx = null; SM.sfx('zap'); }
        if (!lastRect) { C.hidden = false; C.onGround = false; return true; }
        for (const s of ['L', 'R']) { const h = SM.hand(s); SM.fx.ring(h.x, h.y, HOT, 40, 0.35, 3); SM.fx.burst(h.x, h.y, 10, { color: MAG, size: 3, shape: 'spark', glow: 8, life: 0.35 }); }
        SM.fx.burst(C.x, C.y - 6 * SM.u(), 8, { color: '#e9d8ff', size: 3, gravity: 300, life: 0.6, minSpeed: 40, maxSpeed: 120 });
      }
      pt += dt; flash = Math.max(0, flash - dt * 3);
      const rr = r || lastRect;
      if (phase !== 'release') detect(rr, R.startRect);

      if (phase === 'blink') {
        const tg = target(rr);
        if (pt > 0.16) {
          C.x = tg.x; C.y = tg.y; C.hidden = false; phase = 'hold'; pt = 0;
          const cy = C.y - 6 * SM.u();
          SM.fx.ring(C.x, cy, MAG, 70, 0.45, 5); SM.fx.ring(C.x, cy, HOT, 40, 0.3, 3);
          SM.sfx('teleport'); beamSfx = SM.sfxLoop('beam');
          SM.fx.burst(C.x, cy, 16, { color: MAG, size: 3, shape: 'spark', glow: 8, drag: 2, life: 0.4 });
        }
        return false;
      }
      if (phase === 'hold') {
        const tg = target(rr), k = Math.min(1, dt * 10);
        C.x = SM.lerp(C.x, tg.x, k); C.y = SM.lerp(C.y, tg.y + Math.sin(t * 3) * 5, k);
        pose(rr, t);
        // particles stream from hands toward the dragged edge
        const ends = beamEnds(rr);
        for (const s of ['L', 'R']) if (Math.random() < dt * 40) {
          const h = SM.hand(s), e = ends[s], f = Math.random() * 0.3, d = SM.dist(h.x, h.y, e.x, e.y) || 1, sp = SM.rand(300, 520);
          SM.fx.spawn({ x: SM.lerp(h.x, e.x, f), y: SM.lerp(h.y, e.y, f), vx: (e.x - h.x) / d * sp, vy: (e.y - h.y) / d * sp,
            life: d * (1 - f) / sp, size: SM.rand(2, 4), color: Math.random() < 0.5 ? MAG : HOT, shape: 'circle', glow: 8 });
        }
        return false;
      }
      // release: float down to the floor, then done
      const p = C.pose; C.glow = Math.max(0, C.glow - dt * 40);
      p.armL.len = SM.lerp(p.armL.len, 2, dt * 8); p.armR.len = SM.lerp(p.armR.len, 2, dt * 8);
      p.armL.a = SM.lerp(p.armL.a, Math.PI - 0.6, dt * 6); p.armR.a = SM.lerp(p.armR.a, 0.6, dt * 6);
      p.tilt = SM.lerp(p.tilt, 0, dt * 6);
      if (!landed) {
        p.eyes = pt < 0.3 ? 'closed' : 'happy';
        C.vy = Math.min(C.vy + 1600 * dt, 900); C.y += C.vy * dt;
        if (C.y >= SM.floorY) { SM.sfx('land'); C.y = SM.floorY; C.vy = 0; landed = true; C.onGround = true; p.squash = 0.8;
          SM.fx.burst(C.x, C.y, 10, { color: '#bba', size: 3, gravity: 400, minSpeed: 40, maxSpeed: 140, life: 0.4 }); }
      } else p.squash = SM.lerp(p.squash, 1, dt * 10);
      if (pt > 1.0 || (landed && pt > 0.6)) { C.onGround = C.y >= SM.floorY; return true; }
      return false;
    },
    drawBehind(g) {
      const R = rs(), r = (R && R.rect) || lastRect;
      if (!r) return;
      if (params.simulate) { g.globalAlpha = 0.35; g.fillStyle = '#0d1020'; g.fillRect(r.x, r.y, r.width, r.height); g.globalAlpha = 0.6; g.strokeStyle = '#cfd8ff'; g.lineWidth = 1; g.strokeRect(r.x + 0.5, r.y + 0.5, r.width, r.height); g.globalAlpha = 1; }
      if (phase !== 'hold' || C.hidden) return;
      const t = SM.time, cx = C.x, cy = C.y - 6 * SM.u();
      g.globalCompositeOperation = 'lighter';
      // aura
      const ar = 52 + Math.sin(t * 6) * 6, gr = g.createRadialGradient(cx, cy, 10, cx, cy, ar);
      gr.addColorStop(0, 'rgba(166,77,255,0)'); gr.addColorStop(0.7, 'rgba(166,77,255,0.18)'); gr.addColorStop(1, 'rgba(255,61,242,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, ar, 0, TAU); g.fill();
      g.shadowColor = MAG; g.shadowBlur = 14; g.strokeStyle = MAG; g.lineWidth = 2.5;
      g.globalAlpha = 0.55 + Math.sin(t * 6) * 0.25; g.beginPath(); g.arc(cx, cy, ar - 6, 0, TAU); g.stroke();
      g.globalAlpha = 1;
    },
    drawFront(g) {
      const R = rs(), r = (R && R.rect) || lastRect;
      if (!r || C.hidden) return;
      const t = SM.time;
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      if (phase === 'hold') {
        // glowing dragged edge(s)
        g.shadowColor = MAG; g.shadowBlur = 18;
        for (const k of edges) { const [a, b] = edgeSeg(r, k);
          for (const [w, col, al] of [[8, PUR, 0.35], [3.5, MAG, 0.8 + Math.sin(t * 20) * 0.15], [1.5, HOT, 1]]) {
            g.globalAlpha = al; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } }
        // beams
        const ends = beamEnds(r);
        for (const s of ['L', 'R']) {
          const h = SM.hand(s), e = ends[s], fl = 0.75 + Math.random() * 0.25;
          wavy(g, h, e, 9, 2.5, t * 14, 7, PUR, 0.3 * fl);
          wavy(g, h, e, 7, 3, t * 18 + 1, 3, MAG, 0.8 * fl);
          wavy(g, h, e, 5, 4, -t * 22 + 2, 2, HOT, 0.7 * fl);
          wavy(g, h, e, 3, 1.5, t * 10 + 4, 1.2, '#fff', 0.6 * fl);
          // field lines around hand
          g.shadowBlur = 8; g.strokeStyle = MAG; g.lineWidth = 1.2;
          for (let i = 0; i < 3; i++) { const rad = 7 + i * 6 + ((t * 18) % 6);
            g.globalAlpha = 0.5 - i * 0.13; g.beginPath(); g.arc(h.x, h.y, rad, t * 3 + i, t * 3 + i + Math.PI * 1.3); g.stroke(); }
          g.shadowBlur = 18;
          g.globalAlpha = 0.9; g.fillStyle = HOT; g.beginPath(); g.arc(h.x, h.y, 4 + Math.sin(t * 30) * 1.2, 0, TAU); g.fill();
          g.globalAlpha = 0.8; g.beginPath(); g.arc(e.x, e.y, 6 + Math.sin(t * 25) * 2, 0, TAU); g.fill();
        }
      } else if (phase === 'release' && pt < 0.2) {
        // beams snap back into the hands
        const ends = beamEnds(r), k = 1 - pt / 0.2;
        g.shadowColor = MAG; g.shadowBlur = 16;
        for (const s of ['L', 'R']) { const h = SM.hand(s), e = ends[s];
          wavy(g, h, { x: SM.lerp(h.x, e.x, k), y: SM.lerp(h.y, e.y, k) }, 4, 2, t * 20, 3, MAG, k); }
        for (const kk of edges) { const [a, b] = edgeSeg(r, kk); g.globalAlpha = k; g.strokeStyle = HOT; g.lineWidth = 3; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
      }
      if (flash > 0) { const cy = C.y - 6 * SM.u(); g.globalAlpha = flash * 0.8; g.fillStyle = HOT; g.shadowBlur = 30; g.shadowColor = MAG;
        g.beginPath(); g.arc(C.x, cy, 30 + (1 - flash) * 40, 0, TAU); g.fill(); }
    },
    end() { if (beamSfx) { beamSfx.stop(); beamSfx = null; } C.hidden = false; C.glow = 0; if (C.y < SM.floorY) C.onGround = false; },
  };
}, {
  test: () => ({
    simulate(t) {
      const s = { x: 400, y: 140, width: 420, height: 300 };
      if (t === 0 || !SM.sys.resize.startRect) SM.sys.resize = { active: true, hwnd: 1, startRect: s, rect: Object.assign({}, s) };
      const R = SM.sys.resize;
      if (t < 2.2) R.rect = { x: s.x, y: s.y, width: s.width + 260 * SM.ease.inOutQuad(Math.min(1, t / 2.2)), height: s.height };
      else R.active = false;
    },
  }),
});
