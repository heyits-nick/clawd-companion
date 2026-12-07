// Energy drink: quota restored. Pale critter cracks a can, chugs it, tosses it, colour floods back, double-biceps flex. 8 s.
(() => {
  const PALE = '#c98f78';
  const mix = (a, b, k) => { // hex colour lerp
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), ch = (s) => Math.round(SM.lerp((pa >> s) & 255, (pb >> s) & 255, k));
    return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
  };

  // pixel energy-drink can centred at (x,y), rotated `rot`, crushed `crush` 0..1
  function drawCan(g, x, y, rot, crush, u, open) {
    const w = 2.6 * u, h = 4.4 * u * (1 - 0.6 * crush);
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = '#c9d2dc'; g.fillRect(-w / 2, -h / 2 - 0.4 * u, w, 0.5 * u); g.fillRect(-w / 2, h / 2 - 0.1 * u, w, 0.5 * u); // rims
    g.fillStyle = '#1f2a8a'; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = '#39ff6a'; g.fillRect(-w / 2, -h / 2, w, 0.7 * u);
    g.fillStyle = '#ff2fa6'; g.fillRect(-w / 2, h / 2 - 0.8 * u, w, 0.6 * u);
    g.fillStyle = '#ffe600'; g.beginPath(); // lightning bolt logo
    g.moveTo(0.3 * u, -h * 0.32); g.lineTo(-0.7 * u, h * 0.05); g.lineTo(0, h * 0.05); g.lineTo(-0.3 * u, h * 0.32); g.lineTo(0.8 * u, -h * 0.05); g.lineTo(0.1 * u, -h * 0.05); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-w / 2 + 0.3 * u, -h / 2 + 0.8 * u, 0.4 * u, Math.max(0, h - 1.8 * u)); // shine
    if (crush > 0) { g.fillStyle = 'rgba(0,0,0,0.35)'; for (let i = -1; i <= 1; i++) g.fillRect(-w / 2, i * h * 0.25, w, 0.3 * u); }
    if (open) { g.fillStyle = '#7d8794'; g.fillRect(-0.4 * u, -h / 2 - 0.5 * u, 0.8 * u, 0.3 * u); }
    g.restore();
  }

  function sparkle(g, x, y, s, col) {
    g.fillStyle = col; g.beginPath();
    g.moveTo(x, y - s); g.lineTo(x + s * 0.25, y - s * 0.25); g.lineTo(x + s, y); g.lineTo(x + s * 0.25, y + s * 0.25);
    g.lineTo(x, y + s); g.lineTo(x - s * 0.25, y + s * 0.25); g.lineTo(x - s, y); g.lineTo(x - s * 0.25, y - s * 0.25); g.closePath(); g.fill();
  }

  SM.registerAction('energy', () => {
    const C = SM.critter, dir = C.facing || 1, side = dir > 0 ? 'R' : 'L', other = dir > 0 ? 'L' : 'R';
    let t = 0, popped = false, crushed = false, tossed = false, flexed = false, gulpT = 1.9;
    let can = { x: 0, y: 0, rot: 0, crush: 0, alpha: 1, front: false }, toss = null;
    const armOf = (s) => (s === 'L' ? C.pose.armL : C.pose.armR);
    const setArm = (s, a, len) => { const arm = armOf(s); arm.a = a; arm.len = len; };
    const restA = (s) => (s === 'L' ? Math.PI - 0.15 : 0.15);
    const outA = (s) => (s === 'L' ? Math.PI : 0); // horizontal, pointing away from body
    C.tint = PALE;
    return {
      update(dt, tt) {
        t = tt; const p = C.pose, u = SM.u(), b = SM.critterBox();
        p.walking = false; p.lookX = 0; p.lookY = 0; p.tilt = SM.lerp(p.tilt, 0, Math.min(1, dt * 8)); p.squash = SM.lerp(p.squash, 1, Math.min(1, dt * 8));
        setArm(other, restA(other), 2);
        if (t < 1.5) { // pull the can from behind the back and crack it
          p.eyes = 'open'; C.tint = PALE;
          const k = SM.ease.inOutQuad(SM.clamp((t - 0.2) / 0.6, 0, 1));
          setArm(side, SM.lerp(Math.PI / 2 + dir * 0.9, dir > 0 ? 0.5 : Math.PI - 0.5, k), 2.6);
          const h = SM.hand(side); can = { x: h.x, y: h.y - 1.5 * u, rot: 0, crush: 0, alpha: 1, front: k > 0.5 };
          if (t > 0.85) { const o = SM.shoulder(other); SM.aimArm(other, h.x, h.y - 3 * u); armOf(other).len = Math.min(6, SM.dist(o.x, o.y, h.x, h.y - 3 * u) / u); } // other hand on the tab
          if (!popped && t >= 1.05) {
            popped = true; SM.sfx('pop'); p.eyes = 'wide'; p.squash = 0.9;
            for (let i = 0; i < 18; i++) SM.fx.spawn({ x: can.x, y: can.y - 2.4 * u, vx: SM.rand(-70, 70), vy: SM.rand(-260, -120), gravity: 700, life: SM.rand(0.4, 0.8), size: SM.rand(2, 4) * C.scale, color: Math.random() < 0.5 ? '#ffffff' : '#fff3c4', shape: 'circle', drag: 1 });
          }
          if (t > 1.05) p.eyes = 'wide';
        } else if (t < 4) { // chug, crush, toss
          const up = SM.ease.inOutQuad(SM.clamp((t - 1.5) / 0.4, 0, 1)), down = SM.ease.inOutQuad(SM.clamp((t - 3.2) / 0.3, 0, 1));
          const lift = up * (1 - down);
          p.tilt = -dir * 0.35 * lift; p.eyes = lift > 0.5 ? 'closed' : 'open';
          const mouthX = C.x + dir * 1.5 * u, mouthY = C.y - 6 * u;
          if (!toss) {
            const hx = SM.lerp(b.cx + dir * 9 * u, mouthX + dir * 1.5 * u, lift), hy = SM.lerp(b.cy - 1 * u, mouthY - 3 * u, lift);
            const sh = SM.shoulder(side); SM.aimArm(side, hx, hy); armOf(side).len = SM.clamp(SM.dist(sh.x, sh.y, hx, hy) / u, 1.5, 6);
            can = { x: hx, y: hy, rot: -dir * 2.3 * lift, crush: SM.clamp((t - 3.4) / 0.2, 0, 1), alpha: 1, front: true };
            if (lift > 0.9) { gulpT -= dt; if (gulpT <= 0) { gulpT = 0.32; SM.sfx('coin', { vol: 0.15, pitch: SM.rand(0.6, 0.8) }); p.squash = 0.95;
              for (let i = 0; i < 3; i++) SM.fx.spawn({ x: mouthX + SM.rand(-4, 4), y: mouthY - 2 * u, vx: SM.rand(-15, 15), vy: SM.rand(-70, -40), life: 0.6, size: SM.rand(2, 3.5) * C.scale, color: '#b4f6ff', shape: 'circle' }); } }
            if (!crushed && t >= 3.4) { crushed = true; SM.sfx('crumple'); p.eyes = 'angry'; }
            if (t >= 3.6) { // toss it up and away, kept on screen
              toss = { x: can.x, y: can.y, tx: SM.clamp(can.x - dir * 160, 20, SM.W - 20), ty: SM.groundY() - 10 };
              SM.sfx('whoosh');
            }
          }
          if (toss) {
            const k = SM.clamp((t - 3.6) / 0.4, 0, 1), a = SM.arc(toss.x, toss.y, toss.tx, toss.ty, 90, k);
            can = { x: a.x, y: a.y, rot: k * 9 * -dir, crush: 1, alpha: 1 - k, front: true };
            setArm(side, SM.lerp(-Math.PI / 2 - dir * 0.6, restA(side), k), 2.4);
          }
        } else { // power-up + flex
          can.alpha = 0;
          const col = SM.clamp((t - 4) / 1, 0, 1);
          C.tint = col >= 1 ? null : mix(PALE, C.color, col);
          const settle = SM.clamp(t - 7, 0, 1), gl = SM.ease.outQuad(SM.clamp((t - 4.2) / 0.6, 0, 1)) * (1 - settle);
          C.glow = (14 + Math.sin(t * 14) * 5) * gl; C.glowColor = '#fff2a0';
          p.eyes = t > 7.5 ? 'happy' : 'wide';
          const f = SM.ease.outBack(SM.clamp((t - 5) / 0.3, 0, 1)) * (1 - SM.ease.inOutQuad(settle));
          const lift = SM.clamp((t - 4.4) / 0.5, 0, 1) * (1 - settle);
          for (const s of ['L', 'R']) setArm(s, SM.lerp(restA(s), outA(s), Math.max(f, lift * 0.3)), SM.lerp(2, 3, f));
          if (!flexed && t >= 5) {
            flexed = true; SM.sfx('powerup'); p.squash = 1.2;
            SM.fx.ring(b.cx, b.cy, '#fff2a0', 110 * C.scale, 0.6, 6);
            SM.fx.burst(b.cx, b.cy, 22, { color: '#ffe680', shape: 'spark', glow: 8, size: 3, minSpeed: 120, maxSpeed: 320, life: 0.5, drag: 2 });
            SM.say('REFRESHED! 💪', 2000);
          }
          if (flexed && t < 7 && Math.random() < dt * 8) SM.fx.spawn({ x: SM.rand(b.left - 10, b.right + 10), y: SM.rand(b.top - 10, b.bottom), vy: -40, life: 0.5, size: 3, color: '#fff6c0', shape: 'spark', glow: 6 });
          this.f = f;
        }
        return t >= 8;
      },
      drawBehind(g) { if (!can.front && t < 1.5) drawCan(g, can.x, can.y, can.rot, can.crush, SM.u(), false); },
      drawFront(g) {
        const u = SM.u();
        if (can.front && can.alpha > 0) { g.globalAlpha = can.alpha; drawCan(g, can.x, can.y, can.rot, can.crush, u, popped); g.globalAlpha = 1; }
        if (t >= 4) {
          const p = C.pose, f = this.f || 0;
          if (f > 0.05) { // forearms up + biceps bulges
            const col = C.tint || C.color;
            for (const s of ['L', 'R']) {
              const h = SM.hand(s), sh = SM.shoulder(s), fa = 4.5 * u * f;
              g.fillStyle = col; g.fillRect(h.x - u, h.y - fa, 2 * u, fa + u);
              g.fillRect(h.x - 1.3 * u, h.y - fa - 1.6 * u, 2.6 * u, 2 * u); // fist
              const r = Math.max(0.1, 1.7 * u * f * (1 + 0.12 * Math.sin(t * 12)));
              g.beginPath(); g.arc((sh.x + h.x) / 2, h.y - u, r, Math.PI, 0); g.fill();
              g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect((sh.x + h.x) / 2 - r * 0.4, h.y - u - r * 0.75, r * 0.5, r * 0.3);
            }
          }
          const gl = SM.clamp((t - 4.2) / 0.6, 0, 1) * SM.clamp(8 - t, 0, 1); // eye sparkle highlights
          if (gl > 0 && p.eyes === 'wide') {
            g.save(); g.translate(C.x, C.y); g.rotate(p.tilt); g.scale(1, p.squash); g.globalAlpha = gl; g.shadowColor = '#fff'; g.shadowBlur = 8;
            for (const ex of [-3.5, 2.5]) { g.fillStyle = '#fff'; g.fillRect((ex + 0.15) * u, -8.1 * u, 0.5 * u, 0.5 * u); sparkle(g, (ex + 1.2) * u, -8.6 * u, u * (0.9 + 0.3 * Math.sin(t * 10 + ex)), '#fffbe0'); }
            g.restore();
          }
        }
      },
      end() { C.tint = null; C.glow = 0; },
    };
  }, { test: () => ({}) });
})();
