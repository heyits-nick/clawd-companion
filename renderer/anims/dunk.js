// dunk: window minimized/closed -> critter grabs its ghost, crumples it, slam-dunks it through a hoop.
SM.registerAction('dunk', (params) => {
  const C = SM.critter, E = SM.ease, cl = SM.clamp, L = SM.lerp;
  const W = SM.W, F = SM.floorY, u = SM.u();
  const isClose = params.kind === 'close';
  const R = Object.assign({ x: W / 2 - 200, y: 150, width: 400, height: 280 }, params.rect || {});
  const title = String(params.title || 'Window').slice(0, 60);
  const rimCol = isClose ? '#e53935' : '#ff7a1a';

  // grab point: middle of the window's top edge, clamped on screen and below the top so the critter fits
  const gx = cl(R.x + R.width / 2, 80, W - 80);
  const gy = cl(R.y, 14 * u, F - 120);
  const x0 = C.x;
  const hangY = gy + 12 * u;                      // feet y while hanging from the edge
  const ballR = cl(Math.min(R.width, R.height) * 0.12, 16, 30);
  // hoop: on the side with more room, away from the grab point
  const side = gx < W / 2 ? 1 : -1;
  const hx = cl(gx + side * 280, 140, W - 140);
  const rimY = Math.max(F - 190, 120), rimW = 72;
  const rimHangY = rimY + 12 * u;

  // timeline (s)
  const T = { leap0: 0.25, grab: 0.75, crumple: 1.2, fall: 1.55, jump: 1.75, slam: 2.25, letGo: 2.6, land: 2.85, hoopOut: 2.75, end: 3.1 };
  const SPEED = 1.4;
  let said = 0, landT = 0, now = 0, ball = null, landed = false, slammed = false, letGo = false, wob = 0, swish = -9, popT = -9;
  const crease = Array.from({ length: 6 }, () => [SM.rand(0, 6.28), SM.rand(0.3, 1)]);
  const ph = (t, a, b) => cl((t - a) / (b - a), 0, 1);
  const played = {}, sfx = (n, key = n) => { if (!played[key]) { played[key] = 1; SM.sfx && SM.sfx(n); } };

  function heldBall() { return { x: C.x, y: C.y - 10 * u - ballR + 2 }; }
  function holdOverhead(b) { SM.aimArm('L', b.x - ballR * 0.8, b.y); SM.aimArm('R', b.x + ballR * 0.8, b.y); C.pose.armL.len = C.pose.armR.len = 6; }

  return {
    update(dt, t) {
      dt *= SPEED; t *= SPEED; // whole timeline 1.4x faster, per user
      now = t; const p = C.pose;
      if (t < T.leap0) {                         // crouch, look at the window
        C.facing = gx >= C.x ? 1 : -1; p.squash = L(1, 0.8, E.outQuad(t / T.leap0)); p.eyes = 'wide'; p.lookY = -1;
      } else if (t < T.grab) {                   // leap up to the top edge
        sfx('jump'); const k = ph(t, T.leap0, T.grab), q = SM.arc(x0, F, gx, hangY, cl(90 + (F - gy) * 0.25, 60, 240), E.outQuad(k));
        C.x = q.x; C.y = q.y; p.squash = 1.1; p.tilt = 0.25 * C.facing * (1 - k);
        p.armL.a = p.armR.a = -Math.PI / 2; p.armL.len = p.armR.len = 5.5; p.eyes = 'open';
      } else if (t < T.fall) {                   // hang + crumple
        sfx('grab'); if (t > T.grab + 0.1) sfx('crumple'); if (!said) { said = 1; SM.say(isClose ? 'bye bye!' : 'yoink!', 900); } C.x = gx; C.y = hangY; p.tilt = 0; p.squash = 1; p.eyes = t < T.crumple ? 'angry' : 'happy';
        const k = E.inOutCubic(ph(t, T.grab, T.crumple));
        if (k < 1) { SM.aimArm('L', gx - 18, gy); SM.aimArm('R', gx + 18, gy); p.armL.len = p.armR.len = 6; }
        else holdOverhead(heldBall());
        if (t >= T.crumple) C.y = hangY + 6 * Math.sin((t - T.crumple) * 30) * Math.exp(-(t - T.crumple) * 10);
      } else if (t < T.jump) {                   // drop to floor
        const k = E.inQuad(ph(t, T.fall, T.jump - 0.05));
        C.y = L(hangY, F, k); C.x = gx; holdOverhead(heldBall());
        if (k >= 1) { if (!landed) { landed = true; sfx('land', 'land1'); SM.fx.burst(C.x, F, 8, { color: '#ddd', size: 3, life: 0.3, maxSpeed: 140, gravity: 300 }); } p.squash = 0.75; }
        C.facing = hx >= C.x ? 1 : -1;
      } else if (t < T.slam) {                   // big leap over the rim, slam down
        sfx('whoosh'); const k = ph(t, T.jump, T.slam), q = SM.arc(gx, F, hx, rimHangY, cl(140 + (F - rimHangY), 120, 300), E.inOutQuad(k));
        C.x = q.x; C.y = q.y; p.squash = k < 0.15 ? 1.15 : 1; p.tilt = 0.3 * C.facing * Math.sin(k * Math.PI);
        p.eyes = 'angry'; holdOverhead(heldBall());
        if (k > 0.55) { const b = heldBall(); p.armL.a = p.armR.a = L(-Math.PI / 2, -Math.PI / 2 + 0.4 * C.facing, (k - 0.55) / 0.45); }
      } else if (t < T.letGo) {                  // SLAM + hang on rim
        if (!slammed) {
          sfx('slam'); sfx('swish'); slammed = true; wob = 1; swish = t; popT = t;
          ball = { x: hx, y: rimY, vy: 520, bounced: false };
          SM.fx.ring(hx, rimY, rimCol, 140, 0.5, 6);
          SM.fx.ring(hx, rimY, '#ffffff', 90, 0.35, 3);
          SM.fx.burst(hx, rimY, 26, { color: rimCol, size: 5, gravity: 600, minSpeed: 150, maxSpeed: 420, shape: 'spark', glow: 8 });
          SM.fx.burst(hx, rimY, 12, { color: '#fff3c4', size: 4, gravity: 300, shape: 'circle' });
        }
        if (t > T.slam + 0.15) sfx('cheer'); C.x = hx; C.y = rimHangY + wobY(t); p.tilt = 0; p.squash = 1; p.eyes = 'happy';
        SM.aimArm('L', hx - 14, rimY + wobY(t)); SM.aimArm('R', hx + 14, rimY + wobY(t)); p.armL.len = p.armR.len = 6;
      } else {                                   // drop and land
        if (!letGo) { letGo = true; C.vy = -60; }
        C.vy += 1800 * dt; C.y = Math.min(F, C.y + C.vy * dt);
        p.armL.a = Math.PI + 0.6; p.armR.a = -0.6; p.armL.len = p.armR.len = 2.5; p.eyes = 'happy';
        if (C.y >= F) { if (C.vy > 0) { sfx('land', 'land2'); SM.fx.burst(C.x, F, 10, { color: '#ddd', size: 3, life: 0.35, maxSpeed: 160, gravity: 300 }); landT = t; } C.vy = 0; }
        p.squash = landT ? L(0.7, 1, E.outBack(ph(t, landT, landT + 0.25))) : 1.05;
      }
      wob = Math.max(0, wob - dt * 2);
      if (ball) {                                // released ball drops through the net and bounces
        ball.vy += 1600 * dt; ball.y += ball.vy * dt;
        if (isClose && ball.y > F - 70) { SM.fx.burst(hx, F - 80, 10, { color: '#cfd3da', size: 3, life: 0.4, maxSpeed: 150, gravity: 400 }); ball = null; }
        else { ball.x += (ball.bounced ? side * 90 : 0) * dt;
        if (ball.y > F - ballR) { ball.y = F - ballR; if (!ball.bounced) { ball.bounced = true; ball.vy = -380; } else ball.vy *= -0.4; } }
      }
      if (t >= T.end) { C.y = F; C.vy = 0; C.onGround = true; return true; }
      return false;
    },

    drawBehind(g) {
      const t = now;
      drawGhost(g, t);
      drawHoop(g, t, 'back');
    },

    drawFront(g) {
      const t = now;
      // ball held overhead (in front of the critter)
      if (t >= T.crumple && !slammed) { const b = heldBall(); drawBall(g, b.x, b.y, ballR, t * 2); }
      if (ball) drawBall(g, ball.x, ball.y, ballR, t * 6);
      drawHoop(g, t, 'front');
      // speed lines on the way down
      if (t > T.jump + (T.slam - T.jump) * 0.5 && t < T.slam + 0.1) {
        g.save(); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 3; g.lineCap = 'round';
        for (let i = -2; i <= 2; i++) { const x = C.x + i * 14, y0 = C.y - 14 * u - 30 - Math.abs(i) * 10; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 - 50 + Math.abs(i) * 8); g.stroke(); }
        g.restore();
      }
      // text pop
      const pt = t - popT;
      if (pt >= 0 && pt < 0.9) {
        const s = E.outBack(cl(pt / 0.25, 0, 1)), a = cl((0.9 - pt) / 0.25, 0, 1);
        g.save(); g.globalAlpha = a; g.translate(hx, rimY - 110 - pt * 20); g.rotate(-0.12 * side); g.scale(s, s);
        g.font = '900 48px "Segoe UI", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 8; g.strokeStyle = '#1b1b1b'; g.fillStyle = isClose ? '#ff5252' : '#ffd54a';
        const txt = isClose ? 'SLAM!' : 'SWISH!'; g.strokeText(txt, 0, 0); g.fillText(txt, 0, 0); g.restore();
      }
    },
  };

  function wobY(t) { const k = t - swish; return k < 0 || k > 1 ? 0 : 7 * Math.sin(k * 38) * Math.exp(-k * 6) + 4 * Math.exp(-k * 4); }

  function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function drawGhost(g, t) {
    if (t >= T.crumple) return;
    const k = E.inOutCubic(ph(t, T.grab, T.crumple));
    const fadeIn = cl(t / 0.12, 0, 1);
    // squash the rect toward a ball centred under the grab point
    const cx = L(R.x + R.width / 2, gx, k), cy = L(R.y + R.height / 2, gy - ballR * 0.6, k);
    const w = L(R.width, ballR * 2, k), h = L(R.height, ballR * 2, k);
    g.save(); g.globalAlpha = fadeIn; g.translate(cx, cy); g.rotate(k * 0.6 * side);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 24; g.shadowOffsetY = 8;
    rr(g, -w / 2, -h / 2, w, h, L(8, ballR, k)); g.fillStyle = '#f7f7f9'; g.fill();
    g.shadowColor = 'transparent';
    g.clip();
    const tb = Math.min(32, h * 0.25) * (1 - k);
    if (tb > 2) {
      g.fillStyle = isClose ? '#e9e3e3' : '#e6e9ef'; g.fillRect(-w / 2, -h / 2, w, tb);
      g.fillStyle = '#333'; g.font = `${Math.max(9, tb * 0.42)}px "Segoe UI", sans-serif`; g.textBaseline = 'middle';
      g.fillText(title, -w / 2 + 12, -h / 2 + tb / 2, Math.max(10, w - 130));
      const cols = ['#9aa0a6', '#9aa0a6', isClose ? '#e53935' : '#9aa0a6'];
      for (let i = 0; i < 3; i++) { g.fillStyle = cols[i]; g.beginPath(); g.arc(w / 2 - 18 - (2 - i) * 22, -h / 2 + tb / 2, tb * 0.17, 0, 7); g.fill(); }
      // fake content lines
      g.fillStyle = 'rgba(0,0,0,0.08)';
      for (let y = -h / 2 + tb + 14, i = 0; y < h / 2 - 10 && i < 14; y += 18, i++) g.fillRect(-w / 2 + 14, y, (w - 28) * (0.4 + 0.5 * ((i * 37) % 10) / 10), 6);
    }
    // crumple lines
    if (k > 0) {
      g.strokeStyle = `rgba(80,80,90,${0.6 * k})`; g.lineWidth = 1.5;
      for (const [a, m] of crease) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w * 0.5 * m, Math.sin(a) * h * 0.5 * m); g.lineTo(Math.cos(a + 0.5) * w * 0.4, Math.sin(a + 0.5) * h * 0.4); g.stroke(); }
    }
    g.restore();
    g.globalAlpha = 1;
  }

  function drawBall(g, x, y, r, rot) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = '#f2f2f4'; g.strokeStyle = '#8a8a96'; g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rr2 = r * (i % 2 ? 0.88 : 1.04); g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
    g.closePath(); g.fill(); g.stroke();
    for (const [a, m] of crease) { g.beginPath(); g.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2); g.lineTo(Math.cos(a + 0.7) * r * m * 0.8, Math.sin(a + 0.7) * r * m * 0.8); g.stroke(); }
    g.restore();
  }

  function drawHoop(g, t, layer) {
    const s = t < 1.0 ? 0 : t < T.hoopOut ? E.outBack(ph(t, 1.0, 1.35)) : 1 - E.inBack(ph(t, T.hoopOut, T.end - 0.05));
    if (s <= 0.01) return;
    const wy = wobY(t), bx = hx + side * (rimW / 2 + 10);
    g.save(); g.translate(hx, F); g.scale(s, s); g.translate(-hx, -F);
    if (layer === 'back') {
      // pole + backboard
      g.fillStyle = '#5b6270'; g.fillRect(bx + side * 6 - 4, rimY - 40, 8, F - rimY + 40);
      g.fillStyle = 'rgba(255,255,255,0.92)'; g.strokeStyle = '#3a3f4a'; g.lineWidth = 3;
      g.fillRect(bx - 4, rimY - 90, 8, 110); g.strokeRect(bx - 4, rimY - 90, 8, 110);
      if (isClose) {                             // trash bin under the hoop
        const tw = 70, th = 80, tx = hx - tw / 2, ty = F - th;
        g.fillStyle = '#6d7480'; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + tw, ty); g.lineTo(tx + tw - 8, F); g.lineTo(tx + 8, F); g.closePath(); g.fill();
        g.strokeStyle = '#4b515b'; g.lineWidth = 3; for (let i = 1; i < 4; i++) { const x = tx + i * tw / 4; g.beginPath(); g.moveTo(x, ty + 8); g.lineTo(x, F - 6); g.stroke(); }
        g.fillStyle = '#4b515b'; g.fillRect(tx - 5, ty - 6, tw + 10, 8);
      }
      // back half of rim
      g.strokeStyle = rimCol; g.lineWidth = 4; g.beginPath(); g.ellipse(hx, rimY + wy, rimW / 2, 7, 0, Math.PI, 2 * Math.PI); g.stroke();
      // net behind the critter so it reads while hanging (stretches on swish)
      const sk = t - swish, stretch = sk >= 0 && sk < 0.5 ? 1 + 0.6 * Math.sin(sk / 0.5 * Math.PI) : 1;
      const nh = 46 * stretch, top = rimY + wy;
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2;
      for (let i = 0; i <= 6; i++) { const f = i / 6 - 0.5; g.beginPath(); g.moveTo(hx + f * rimW, top); g.lineTo(hx + f * rimW * 0.55 + Math.sin(sk * 20 + i) * (stretch - 1) * 6, top + nh); g.stroke(); }
      for (let j = 1; j <= 3; j++) { const yy = top + nh * j / 3, ww = L(rimW, rimW * 0.55, j / 3); g.beginPath(); g.moveTo(hx - ww / 2, yy); g.lineTo(hx + ww / 2, yy); g.stroke(); }
    } else {
      const top = rimY + wy;
      // front half of rim + bracket
      g.strokeStyle = rimCol; g.lineWidth = 5; g.beginPath(); g.ellipse(hx, top, rimW / 2, 7, 0, 0, Math.PI); g.stroke();
      g.fillStyle = rimCol; g.fillRect(Math.min(hx + side * rimW / 2, bx), top - 3, Math.abs(bx - (hx + side * rimW / 2)), 6);
    }
    g.restore();
  }
}, { test: () => ({ rect: { x: 380, y: 120, width: 520, height: 340 }, title: 'Untitled - Notepad', kind: 'minimize' }) });
