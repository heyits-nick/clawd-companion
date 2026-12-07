// Old age: charger unplugged. ~1.8 s battery-drain action, then a concurrent "old timer" effect; 10 s total.
(() => {
  const TOTAL = 10, AGE = 1.8;
  const OLD_TINT = '#b89a8c'; // desaturated orange
  let live = null; // current old-age effect, so repeated triggers don't stack

  function smoke(b, n) {
    for (let i = 0; i < n; i++) SM.fx.spawn({ x: SM.rand(b.left - 6, b.right + 6), y: SM.rand(b.top - 6, b.bottom), vx: SM.rand(-40, 40), vy: SM.rand(-70, -20),
      life: SM.rand(0.7, 1.3), size: SM.rand(4, 8), grow: 10, drag: 1, color: Math.random() < 0.5 ? '#bdb5a8' : '#d8d2c8', shape: 'circle' });
  }

  function makeOld(dur) {
    let t = 0, sayT = 2.5, stepAcc = 0, lastX = SM.critter.x, smoked = false;
    const lines = ['*cough*', 'back in my day...', '*cough cough*', 'oh, my back...', 'kids these days'];
    const fade = () => SM.clamp((dur - t) / 0.8, 0, 1) * SM.clamp(t / 0.3, 0, 1);
    return {
      update(dt) {
        t += dt;
        const C = SM.critter, p = C.pose, k = fade();
        // slow + trembling: undo half of whatever idle/actions moved, then add a shake
        if (!C.hidden && Math.abs(C.x - lastX) < 40) C.x = lastX + (C.x - lastX) * 0.5;
        const moved = Math.abs(C.x - lastX);
        C.x += Math.sin(t * 47) * 0.6 * k;
        lastX = C.x;
        stepAcc += moved;
        if (stepAcc > 40) { stepAcc = 0; SM.sfx('creak', { vol: 0.5, pitch: SM.rand(0.8, 1.1) }); }
        if (k > 0.05) {
          C.tint = k > 0.5 ? OLD_TINT : null; // core resets tint when actions end, so re-apply every frame
          p.squash = SM.lerp(1, 0.92, k); p.tilt = 0.09 * C.facing * k;
          const side = C.facing >= 0 ? 'R' : 'L', arm = side === 'R' ? p.armR : p.armL;
          arm.a = C.facing >= 0 ? 0.55 : Math.PI - 0.55; arm.len = 2.6; // hand reaches forward-down to the cane
          if (p.eyes === 'open') p.eyes = Math.sin(t * 0.9) > 0.85 ? 'closed' : 'open'; // drowsy
        }
        sayT -= dt;
        if (sayT <= 0 && t < dur - 1.2) { sayT = SM.rand(2.8, 4); SM.say(lines[Math.floor(Math.random() * lines.length)], 1500); SM.sfx('oof', { vol: 0.4 }); }
        if (!smoked && t > dur - 0.9) { smoked = true; smoke(SM.critterBox(), 12); SM.sfx('pop'); }
        return t >= dur;
      },
      drawFront(g) {
        const C = SM.critter; if (C.hidden) return;
        const u = SM.u(), k = fade(); if (k <= 0) return;
        const p = C.pose, f = C.facing >= 0 ? 1 : -1;
        g.globalAlpha = k;
        // cane: from the hand straight down to its feet (not the screen floor: it may be parked mid-screen), crook on top
        const h = SM.hand(f > 0 ? 'R' : 'L'), cx = h.x + f * 0.5 * u;
        g.fillStyle = '#7a4a22'; g.fillRect(cx - 0.5 * u, h.y - 0.5 * u, u, C.y - h.y + 0.5 * u);
        g.fillStyle = '#9a6332'; g.fillRect(cx - 0.5 * u, h.y - 1.5 * u, 2.5 * u * f, u);
        g.fillRect(f > 0 ? cx + 1.5 * u : cx - 2.5 * u, h.y - 1.5 * u, u, 1.8 * u);
        g.fillStyle = '#3a2a1a'; g.fillRect(cx - 0.6 * u, C.y - 0.6 * u, 1.2 * u, 0.6 * u); // rubber tip
        // body-space accessories (same transform as the critter)
        g.save(); g.translate(C.x, C.y); g.rotate(p.tilt); g.scale(1, p.squash);
        const sway = Math.sin(SM.time * 2.5) * 0.3 * u;
        // beard: pixel tufts from below the eyes, hanging past the body
        g.fillStyle = '#f4f1ea';
        g.fillRect(-5 * u, -6 * u, 10 * u, 2.5 * u);
        g.fillRect(-4 * u + sway * 0.3, -3.5 * u, 8 * u, 1.8 * u);
        g.fillRect(-2.6 * u + sway * 0.6, -1.8 * u, 5.2 * u, 1 * u);
        g.fillRect(-1.2 * u + sway, -0.8 * u, 2.4 * u, 0.6 * u); // tip stays above the floor
        g.fillStyle = '#d6d0c6'; // shading strands
        for (const x of [-3, -0.8, 1.4, 3]) g.fillRect(x * u + sway * 0.4, -4.5 * u, 0.4 * u, 2.4 * u);
        // moustache over the top of the beard
        g.fillStyle = '#ffffff'; g.fillRect(-3 * u, -6.3 * u, 2.6 * u, 1 * u); g.fillRect(0.4 * u, -6.3 * u, 2.6 * u, 1 * u);
        // bushy eyebrows
        g.fillRect(-4.6 * u, -9.4 * u, 2.4 * u, 1 * u); g.fillRect(-4.9 * u, -9.0 * u, 0.6 * u, 0.6 * u);
        g.fillRect(1.9 * u, -9.4 * u, 2.4 * u, 1 * u); g.fillRect(4.0 * u, -9.0 * u, 0.6 * u, 0.6 * u);
        // flat cap with a brim toward the facing side
        g.fillStyle = '#6b6f78'; g.fillRect(-5.6 * u, -11.6 * u, 11.2 * u, 1.8 * u);
        g.fillStyle = '#55585f'; g.fillRect((f > 0 ? 3 : -7.5) * u, -10.2 * u, 4.5 * u, 0.7 * u);
        g.restore();
      },
      end() { SM.critter.tint = null; },
    };
  }

  // little battery that drains to red and blinks
  function battery(g, x, y, lvl, on) {
    if (!on) return;
    g.fillStyle = '#1b1b1b'; g.fillRect(x - 17, y - 9, 34, 18); g.fillRect(x + 17, y - 4, 4, 8);
    g.fillStyle = '#fff'; g.fillRect(x - 15, y - 7, 30, 14);
    g.fillStyle = '#1b1b1b'; g.fillRect(x - 13, y - 5, 26, 10);
    g.fillStyle = lvl > 0.5 ? '#5bd15b' : lvl > 0.25 ? '#ffc23a' : '#ff3b3b';
    g.fillRect(x - 13, y - 5, Math.max(2, 26 * lvl), 10);
  }

  SM.registerAction('oldage', () => {
    const C = SM.critter, x0 = C.x;
    let aged = false, lvl = 1;
    if (live) { SM.removeEffect(live); live = null; }
    return {
      update(dt, t) {
        const p = C.pose; this.t = t;
        p.walking = false; p.lookX = 0; p.lookY = 0;
        lvl = SM.clamp(1 - t / 1.3, 0, 1);
        if (!aged) {
          p.eyes = 'wide';
          p.armL = { a: Math.PI * 0.62, len: 2 }; p.armR = { a: Math.PI * 0.38, len: 2 }; // arms droop as power drains
          p.squash = SM.lerp(1, 0.9, SM.clamp(t / 1.4, 0, 1));
          if (t > 1.0) C.x = x0 + SM.rand(-1, 1) * 1.5;
          if (t >= 1.4) {
            aged = true; C.x = x0;
            const b = SM.critterBox(); smoke(b, 18);
            for (let i = 0; i < 10; i++) SM.fx.spawn({ x: b.cx + SM.rand(-30, 30), y: C.y - 3, vx: SM.rand(-120, 120), vy: SM.rand(-60, -10), size: 3, drag: 3, color: '#9a8f80', life: 0.6 }); // floor dust
            SM.sfx('creak'); SM.sfx('oof', { vol: 0.6, pitch: 0.8 });
            live = SM.addEffect(makeOld(TOTAL - 1.4));
          }
        } else p.eyes = 'closed';
        return t >= AGE;
      },
      drawFront(g) {
        const t = this.t || 0; if (t >= 1.5) return;
        const b = SM.critterBox();
        battery(g, b.cx, b.top - 22, lvl, lvl > 0.3 || Math.floor(t * 8) % 2 === 0);
      },
    };
  }, { test: () => ({}) });
})();
