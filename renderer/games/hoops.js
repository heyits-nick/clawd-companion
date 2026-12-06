// Hoops: drag-and-release basketball vs the critter. First to 5 wins.
SM.registerAction('hoops', (params = {}) => {
  const W = SM.W, H = SM.H, FY = SM.floorY, C = SM.critter, p = C.pose, rand = SM.rand, PI = Math.PI;
  const R = 18, GRAV = 1800, RIM = 76, WIN = 5, K = 8, MAXP = 220, SUB = 1 / 240;
  SM.capture(true, true);
  if (!SM.sfx) SM.sfx = () => {};

  const hoop = { x: 0, y: 0, dir: 1, home: 0 };
  const ball = { x: 0, y: 0, vx: 0, vy: 0, rot: 0 };
  const score = { me: 0, ck: 0 };
  const pops = [];
  let phase = 'user', pt = 0, shot = null, jump = null, react = null, drag = null;
  let restT = 0, netS = 0, winner = null, nextMove = 3, spot = 0, winT = 0, time = 0;

  const place = (first) => {
    hoop.dir = first || Math.random() < 0.5 ? 1 : -1;
    hoop.x = first ? W * 0.75 : hoop.dir > 0 ? rand(0.68, 0.88) * W : rand(0.12, 0.32) * W;
    hoop.y = first ? H * 0.4 : rand(0.36, 0.48) * H;
    hoop.home = hoop.dir > 0 ? W * 0.2 : W * 0.8;
    if (!first) { SM.fx.ring(hoop.x, hoop.y, '#ffd54a', 140, 0.6, 5); SM.fx.burst(hoop.x, hoop.y, 18, { color: '#ffd54a', size: 5, life: 0.6, shape: 'spark' }); }
  };
  const rimF = () => ({ x: hoop.x - hoop.dir * RIM, y: hoop.y });
  const rimB = () => ({ x: hoop.x, y: hoop.y });
  const rimC = () => hoop.x - hoop.dir * RIM / 2;
  const board = () => ({ a: { x: hoop.x + hoop.dir * 6, y: hoop.y - 95 }, b: { x: hoop.x + hoop.dir * 6, y: hoop.y + 12 } });
  const resetBall = () => { ball.x = hoop.home; ball.y = FY - 230; /* raised on a stand so there's room to pull down and aim */ ball.vx = ball.vy = 0; restT = 0; };
  const pop = (text, x, y, color, size = 40) => pops.push({ text, x, y, color, size, t: 0 });

  // velocity to go from (ax,ay) to (tx,ty) in T seconds
  const solve = (ax, ay, tx, ty) => {
    const T = 0.8 + Math.abs(tx - ax) / 2000;
    return { vx: (tx - ax) / T, vy: (ty - ay - 0.5 * GRAV * T * T) / T };
  };
  const G = { ball, hoop, solve, K, rimC, MAXP };

  place(true); resetBall();

  // circle(ball) vs segment pq with thickness rad; bounce
  const collide = (a, b, rad) => {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    const tt = SM.clamp(((ball.x - a.x) * dx + (ball.y - a.y) * dy) / l2, 0, 1);
    const cx = a.x + dx * tt, cy = a.y + dy * tt, d = Math.hypot(ball.x - cx, ball.y - cy);
    if (d >= R + rad || d === 0) return false;
    const nx = (ball.x - cx) / d, ny = (ball.y - cy) / d;
    ball.x = cx + nx * (R + rad); ball.y = cy + ny * (R + rad);
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < -60) SM.sfx(rad === 3 ? 'hit' : 'bounce');
    if (vn < 0) { ball.vx -= 1.55 * vn * nx; ball.vy -= 1.55 * vn * ny; ball.vx *= 0.95; if (shot && Math.abs(vn) > 60) SM.fx.burst(cx, cy, 3, { color: '#fff', size: 3, life: 0.3, minSpeed: 40, maxSpeed: 120 }); }
    if (shot) shot.touch = true;
    return true;
  };

  const onScore = () => {
    shot.scored = true;
    const swish = !shot.touch, pts = swish ? 2 : 1, by = shot.by;
    by === 'me' ? score.me += pts : score.ck += pts;
    netS = swish ? 1 : 0.6;
    SM.sfx('swish'); if (swish) SM.sfx('coin'); SM.sfx('cheer');
    const cx = rimC();
    pop(swish ? 'SWISH!' : 'BUCKET!', cx, hoop.y - 120, swish ? '#ffd54a' : '#fff', 54);
    pop('+' + pts, cx, hoop.y - 70, '#7CFC7C', 40);
    SM.fx.burst(cx, hoop.y + 20, swish ? 36 : 20, { color: swish ? '#ffd54a' : '#ff9a4a', size: 5, life: 0.8, gravity: 600, shape: 'spark' });
    SM.fx.ring(cx, hoop.y + 10, '#fff', 110, 0.5, 4);
    if (by === 'ck') { react = { kind: 'happy', t: 0 }; SM.say(['Nice!', 'Yes!', 'Swish!'][Math.floor(rand(0, 3))], 1400); }
    else { react = { kind: 'cheer', t: 0 }; SM.say(['Wow!', 'Ooh!', 'Good one!'][Math.floor(rand(0, 3))], 1400); }
    if (!winner && score.me >= WIN) winner = 'me'; else if (!winner && score.ck >= WIN) winner = 'ck';
  };

  const step = (h) => {
    const py = ball.y;
    ball.vy += GRAV * h; ball.x += ball.vx * h; ball.y += ball.vy * h; ball.rot += ball.vx * h / R;
    if (ball.x < R) { ball.x = R; ball.vx = Math.abs(ball.vx) * 0.6; }
    if (ball.x > W - R) { ball.x = W - R; ball.vx = -Math.abs(ball.vx) * 0.6; }
    if (ball.y < R) { ball.y = R; ball.vy = Math.abs(ball.vy) * 0.6; }
    const onFloor = ball.y >= FY - R;
    if (onFloor) {
      ball.y = FY - R;
      if (ball.vy > 0) { if (ball.vy > 150) SM.sfx('bounce'); if (ball.vy > 150) SM.fx.burst(ball.x, FY, 2, { color: '#ddd', size: 3, life: 0.3, minSpeed: 20, maxSpeed: 80 }); ball.vy = ball.vy < 110 ? 0 : -ball.vy * 0.6; }
      const f = Math.min(Math.abs(ball.vx), 520 * h); ball.vx -= Math.sign(ball.vx) * f;
    }
    collide(rimF(), rimF(), 3); collide(rimB(), rimB(), 3);
    const b = board(); collide(b.a, b.b, 4);
    if (shot && !shot.scored && ball.vy > 0 && py < hoop.y && ball.y >= hoop.y && Math.abs(ball.x - rimC()) < RIM / 2) onScore();
    if (Math.abs(ball.x - rimC()) < RIM / 2 && ball.y > hoop.y && ball.y < hoop.y + 55) netS = Math.max(netS, 0.5);
    return onFloor;
  };

  const reach = (side, tx, ty) => {
    SM.aimArm(side, tx, ty); const s = SM.shoulder(side);
    (side === 'L' ? p.armL : p.armR).len = SM.clamp(Math.hypot(tx - s.x, ty - s.y) / SM.u(), 1.5, 6);
  };
  const hold = (k) => { // ball in the critter's hands; k 0 = chest, 1 = overhead
    const u = SM.u();
    ball.x = C.x + C.facing * 1.5 * u; ball.y = C.y - SM.lerp(5 * u, 10 * u + R + 2, k) * p.squash; ball.vx = ball.vy = 0;
    reach('L', ball.x - 9, ball.y + 10); reach('R', ball.x + 9, ball.y + 10);
  };

  const startTurn = (who) => {
    react = null; C.y = FY;
    if (who === 'me') {
      if (score.me + score.ck >= nextMove) { nextMove = score.me + score.ck + 3; place(false); }
      resetBall(); phase = 'user'; pt = 0;
    } else { phase = 'fetch'; pt = 0; spot = SM.clamp(hoop.home + rand(-90, 90), 60, W - 60); SM.say("My turn!", 1000); }
  };

  const launch = (vx, vy, by) => { SM.sfx('whoosh'); ball.vx = vx; ball.vy = vy; shot = { by, scored: false, touch: false, t: 0 }; phase = 'flight'; restT = 0; };

  return {
    update(dt, t) {
      dt = Math.min(dt, 0.05); time = t; pt += dt;
      const inp = params.simulate ? params.simulate(t, G) || SM.input : SM.input;
      // base pose each frame
      p.squash = 1; p.eyes = 'open'; p.tilt = 0;
      p.armL.a = PI; p.armL.len = 2; p.armR.a = 0; p.armR.len = 2;
      netS = Math.max(0, netS - dt * 1.6);
      for (const q of pops) q.t += dt;
      while (pops.length && pops[0].t > 1.5) pops.shift();

      // jump animation (independent of phase)
      if (jump) {
        jump.t += dt; const u = Math.min(1, jump.t / 0.55);
        C.y = FY - 110 * 4 * u * (1 - u); p.squash = u < 0.5 ? 1.12 : 1;
        if (u >= 1) { jump = null; C.y = FY; p.squash = 0.8; }
      }

      if (phase === 'user') {
        // Clawd stands near the hoop
        const idle = SM.clamp(hoop.x - hoop.dir * 210, 60, W - 60);
        if (Math.abs(C.x - idle) > 3) SM.walkTo(dt, idle, 160); else { p.walking = false; C.facing = hoop.x > C.x ? 1 : -1; }
        if (!drag && inp.justDown) { drag = { x: inp.x, y: inp.y, sx: inp.x, sy: inp.y }; /* press anywhere, pull back to aim */ SM.sfx('grab'); }
        if (drag) {
          drag.x = inp.x; drag.y = inp.y;
          if (!inp.down || inp.justUp) {
            let px = drag.sx - drag.x, py = drag.sy - drag.y; const l = Math.hypot(px, py);
            if (l > MAXP) { px *= MAXP / l; py *= MAXP / l; }
            drag = null;
            if (Math.min(l, MAXP) > 30) { launch(px * K, py * K, 'me'); SM.fx.burst(ball.x, ball.y, 6, { color: '#fff', size: 3, life: 0.3 }); }
          }
        }
      } else if (phase === 'flight') {
        const n = Math.max(1, Math.ceil(dt / SUB)), h = dt / n; let fl = false;
        for (let i = 0; i < n; i++) fl = step(h);
        shot.t += dt;
        restT = fl && Math.abs(ball.vx) < 15 && Math.abs(ball.vy) < 30 ? restT + dt : 0;
        if (!jump && !react) { // keep watching the ball
          p.lookX = SM.clamp((ball.x - C.x) / 400, -1, 1); p.lookY = SM.clamp((ball.y - C.y + 40) / 400, -1, 1);
        }
        if (restT > 0.35 || shot.t > 4) {
          if (!shot.scored) {
            if (shot.by === 'ck') { react = { kind: 'sad', t: 0 }; SM.sfx('boo'); SM.say(['Boo!', 'Aww...', 'Argh!'][Math.floor(rand(0, 3))], 1400); }
            else SM.say('Ha! Miss!', 1000);
          }
          phase = 'after'; pt = 0;
        }
      } else if (phase === 'after') {
        if (pt > 1.1 && !jump) {
          if (winner) { phase = 'win'; winT = 0; react = null; SM.sfx(winner === 'me' ? 'win' : 'lose'); SM.fx.burst(W / 2, H * 0.4, 70, { color: '#ffd54a', size: 7, life: 1.6, gravity: 500, shape: 'sq' }); SM.say(winner === 'ck' ? 'I win!' : 'You win!', 3000); }
          else startTurn(shot.by === 'me' ? 'ck' : 'me');
        }
      } else if (phase === 'fetch') {
        if (SM.walkTo(dt, ball.x, 240)) { phase = 'carry'; pt = 0; SM.sfx('grab'); }
      } else if (phase === 'carry') {
        const arrived = Math.abs(C.x - spot) < 3;
        if (!arrived) SM.walkTo(dt, spot, 220); else { p.walking = false; C.facing = hoop.dir; }
        ball.x = C.x + C.facing * 22; ball.y = FY - R - Math.abs(Math.sin(pt * 9)) * 40; ball.vx = ball.vy = 0;
        reach('R', ball.x, ball.y - 8);
        if (arrived && pt > 0.3) { phase = 'crouch'; pt = 0; C.facing = hoop.dir; }
      } else if (phase === 'crouch') {
        const k = SM.ease.outQuad(Math.min(1, pt / 0.4));
        p.squash = 1 - 0.28 * k; hold(0.3 * k); p.eyes = 'wide';
        if (pt > 0.45) { phase = 'jumping'; pt = 0; jump = { t: 0 }; SM.sfx('jump'); }
      } else if (phase === 'jumping') {
        const u = jump ? jump.t / 0.55 : 1;
        hold(SM.clamp(u / 0.35, 0, 1)); p.eyes = 'wide';
        if (u >= 0.42 || !jump) {
          const miss = Math.random() > 0.65, err = miss ? (Math.random() < 0.5 ? -1 : 1) * rand(32, 75) : rand(-6, 6);
          const v = solve(ball.x, ball.y, rimC() + err, hoop.y);
          launch(v.vx, v.vy, 'ck');
        }
      } else if (phase === 'win') {
        winT += dt; p.eyes = winner === 'ck' ? 'happy' : 'closed';
        if (winner === 'ck' && !jump) C.y = FY - 40 * Math.abs(Math.sin(winT * 6));
        if (winner === 'me') p.squash = 0.85;
        if (Math.random() < 0.15) SM.fx.spawn({ x: rand(0, W), y: -10, vx: rand(-40, 40), vy: rand(100, 250), life: 3, size: 7, color: ['#ffd54a', '#ff6a1a', '#7CFC7C', '#6ac8ff'][Math.floor(rand(0, 4))], shape: 'sq' });
        if (winT > 3) return true;
      }

      // reactions (when not mid-jump)
      if (react && !jump) {
        react.t += dt; const rt = react.t;
        if (rt > 1.3) { react = null; C.y = FY; }
        else if (react.kind === 'sad') { p.squash = 0.78; p.eyes = 'closed'; p.tilt = 0.1 * C.facing; p.armL.a = PI * 0.6; p.armR.a = PI * 0.4; }
        else {
          p.eyes = 'happy'; C.y = FY - 36 * Math.abs(Math.sin(rt * PI * 2.2));
          const w = Math.sin(rt * 14) * 0.35; p.armL.a = -PI / 2 - 0.5 + w; p.armR.a = -PI / 2 + 0.5 - w; p.armL.len = p.armR.len = 4;
        }
      }
      C.vy = 0; C.vx = 0; C.onGround = true;
      return false;
    },

    drawBehind(ctx) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
      const dir = hoop.dir, f = rimF(), b = rimB(), bd = board();
      // support bracket + backboard
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#9aa'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(bd.a.x, b.y); ctx.stroke();
      const bx = Math.min(bd.a.x, bd.a.x + dir * 10);
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.strokeStyle = '#444'; ctx.lineWidth = 2;
      ctx.fillRect(bx, bd.a.y, 10, bd.b.y - bd.a.y); ctx.strokeRect(bx, bd.a.y, 10, bd.b.y - bd.a.y);
      ctx.fillStyle = '#d33'; ctx.fillRect(bx + (dir > 0 ? -2 : 4), hoop.y - 38, 8, 38);
      // net (behind ball so the ball appears to drop into it)
      const sway = Math.sin(time * 2.4) * 2.5, depth = 46 + 34 * netS, narrow = 0.55 - 0.1 * netS;
      const top = [], bot = [], cxr = rimC();
      for (let i = 0; i <= 5; i++) {
        const x = SM.lerp(f.x, b.x, i / 5); top.push({ x, y: hoop.y });
        bot.push({ x: cxr + (x - cxr) * narrow + sway * 1.5, y: hoop.y + depth });
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        ctx.moveTo(top[i].x, top[i].y); ctx.lineTo(bot[i].x, bot[i].y);
        if (i < 5) { ctx.moveTo(top[i].x, top[i].y); ctx.lineTo(bot[i + 1].x, bot[i + 1].y); ctx.moveTo(top[i + 1].x, top[i + 1].y); ctx.lineTo(bot[i].x, bot[i].y); }
      }
      const my = hoop.y + depth * 0.5, ml = SM.lerp(top[0].x, bot[0].x, 0.5), mr = SM.lerp(top[5].x, bot[5].x, 0.5);
      ctx.moveTo(ml, my); ctx.lineTo(mr, my);
      ctx.stroke();
    },

    drawFront(ctx) {
      const f = rimF(), b = rimB();
      // rim
      ctx.lineCap = 'round'; ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#ff6a1a'; ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, PI * 2); ctx.fill();

      // aim guide + sling
      if (drag) {
        let px = drag.sx - drag.x, py = drag.sy - drag.y; const l = Math.hypot(px, py), c = l > MAXP ? MAXP / l : 1;
        px *= c; py *= c;
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x - px, ball.y - py); ctx.stroke(); ctx.setLineDash([]);
        const vx = px * K, vy = py * K;
        for (let i = 1; i <= 22; i++) {
          const tt = i * 0.05, x = ball.x + vx * tt, y = ball.y + vy * tt + 0.5 * GRAV * tt * tt;
          if (y > FY) break;
          ctx.fillStyle = `rgba(255,255,255,${1 - i / 26})`; ctx.beginPath(); ctx.arc(x, y, 4.5 - i * 0.08, 0, PI * 2); ctx.fill();
        }
      }
      // ball
      ctx.save(); ctx.translate(ball.x, ball.y); ctx.rotate(ball.rot);
      ctx.fillStyle = '#e8742a'; ctx.strokeStyle = '#4a2008'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, PI * 2); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.6; ctx.beginPath();
      ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.moveTo(0, -R); ctx.lineTo(0, R);
      ctx.moveTo(-R * 0.7, -R * 0.7); ctx.quadraticCurveTo(-R * 0.25, 0, -R * 0.7, R * 0.7);
      ctx.moveTo(R * 0.7, -R * 0.7); ctx.quadraticCurveTo(R * 0.25, 0, R * 0.7, R * 0.7);
      ctx.stroke(); ctx.restore();
      // turn hint above ball at rest on the user's turn
      if (phase === 'user') { ctx.fillStyle = '#8a8f99'; ctx.fillRect(ball.x - 3, ball.y + R, 6, FY - ball.y - R); ctx.fillRect(ball.x - 18, FY - 6, 36, 6); } if (phase === 'user' && !drag) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 16px "Segoe UI", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('pull back anywhere', ball.x, ball.y - R - 14 - Math.sin(time * 4) * 3); }

      // HUD
      ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 6;
      ctx.fillStyle = '#fff'; ctx.font = '800 38px "Segoe UI", sans-serif';
      ctx.fillText(`You ${score.me} — Clawd ${score.ck}`, W / 2, 56);
      ctx.fillStyle = '#ffb27a'; ctx.font = '700 22px "Segoe UI", sans-serif'; ctx.fillText('HOOPS  ·  first to ' + WIN, W / 2, 86);
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '500 17px "Segoe UI", sans-serif';
      ctx.fillText('Click anywhere, pull back & release to shoot · Esc to quit', W / 2, 112);
      // pops
      for (const q of pops) {
        const k = Math.min(1, q.t / 0.3), s = SM.ease.outBack(k);
        ctx.save(); ctx.globalAlpha = SM.clamp(1.5 - q.t, 0, 1); ctx.translate(q.x, q.y - q.t * 40); ctx.scale(s, s);
        ctx.font = `900 ${q.size}px "Segoe UI", sans-serif`; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(q.text, 0, 0);
        ctx.fillStyle = q.color; ctx.fillText(q.text, 0, 0); ctx.restore();
      }
      if (phase === 'win') {
        const s = SM.ease.outBack(Math.min(1, winT / 0.5)) * (1 + 0.04 * Math.sin(winT * 8));
        ctx.save(); ctx.translate(W / 2, H * 0.45); ctx.scale(s, s);
        ctx.font = '900 110px "Segoe UI", sans-serif'; ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        const txt = winner === 'me' ? 'YOU WIN!' : 'CLAWD WINS!';
        ctx.strokeText(txt, 0, 0); ctx.fillStyle = '#ffd54a'; ctx.fillText(txt, 0, 0); ctx.restore();
      }
      ctx.shadowBlur = 0; ctx.textAlign = 'start';
    },

    end() { /* core releases capture */ },
  };
}, {
  test: () => {
    const s = { d: false, u: false };
    return {
      // fake user: press ball at 0.3s, drag back, release at 0.5s with an aimed shot
      simulate(t, G) {
        const ball = G.ball, v = G.solve(ball.x, ball.y, G.rimC() + 6, G.hoop.y);
        const l = Math.hypot(v.vx, v.vy) / G.K, tx = ball.x - v.vx / G.K, ty = ball.y - v.vy / G.K;
        if (t < 0.3 || s.u) return null;
        if (!s.d) { s.d = true; return { x: ball.x, y: ball.y, down: true, justDown: true, justUp: false }; }
        const k = Math.min(1, (t - 0.3) / 0.2);
        const o = { x: ball.x + (tx - ball.x) * k, y: ball.y + (ty - ball.y) * k, down: true, justDown: false, justUp: false };
        if (t >= 0.5) { s.u = true; o.down = false; o.justUp = true; }
        return o;
      },
    };
  },
});
