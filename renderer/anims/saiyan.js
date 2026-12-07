// Super Saiyan: charger plugged in. ~2 s transformation action, then a concurrent aura effect; 10 s total.
(() => {
  const TOTAL = 10, BOOM = 1.6;
  let live = null; // current aura effect, so repeated triggers don't stack

  // aura + hair + glow, lasting `dur` seconds; follows the critter wherever it goes
  function makeAura(dur) {
    let t = 0, sparkT = 0, smoked = false;
    const loop = SM.sfxLoop('aura');
    const fade = () => SM.clamp((dur - t) / 1, 0, 1);           // last 1 s fade
    const grow = () => SM.ease.outBack(SM.clamp(t / 0.35, 0, 1)); // ignition pop
    const topY = () => { const C = SM.critter; return C.y - 10 * SM.u() * C.pose.squash; };
    return {
      update(dt) {
        t += dt;
        const C = SM.critter, b = SM.critterBox(), k = fade();
        C.glow = (18 + Math.sin(t * 20) * 6) * k; C.glowColor = '#ffd54a'; // resetPose clears these, so set every frame
        if (Math.random() < dt * 30 * k) SM.fx.spawn({ x: SM.rand(b.left - 8, b.right + 8), y: SM.rand(b.top + 10, b.bottom), vx: SM.rand(-15, 15), vy: SM.rand(-160, -80),
          life: SM.rand(0.4, 0.9), size: SM.rand(2, 4), color: Math.random() < 0.3 ? '#fff6c0' : '#ffd23a', glow: 8, shape: 'sq', grow: -3 });
        sparkT -= dt;
        if (sparkT <= 0 && k > 0.5) { sparkT = SM.rand(0.25, 0.7); SM.fx.burst(SM.rand(b.left, b.right), SM.rand(b.top, b.bottom), 4, { color: '#9fe3ff', shape: 'spark', size: 3, glow: 10, minSpeed: 120, maxSpeed: 260, life: 0.25 }); }
        if (!smoked && t > dur - 0.9) { smoked = true;
          for (let i = 0; i < 8; i++) SM.fx.spawn({ x: SM.rand(b.left, b.right), y: SM.rand(b.top - 10, b.cy), vx: SM.rand(-30, 30), vy: SM.rand(-60, -20), life: SM.rand(0.7, 1.2), size: SM.rand(4, 7), grow: 10, color: '#bdb5a8', shape: 'circle' }); }
        if (t >= dur) loop.stop();
        return t >= dur;
      },
      drawBehind(g) {
        const C = SM.critter; if (C.hidden) return;
        const u = SM.u(), b = SM.critterBox(), k = fade() * grow(); if (k <= 0) return;
        g.globalCompositeOperation = 'lighter';
        const cx = b.cx, base = b.bottom + u, hw = 12 * u * k, hh = 28 * u * k;
        // soft core glow
        const rg = g.createRadialGradient(cx, b.cy, 2, cx, b.cy, 16 * u * k);
        rg.addColorStop(0, `rgba(255,240,170,${0.55 * k})`); rg.addColorStop(1, 'rgba(255,190,40,0)');
        g.fillStyle = rg; g.fillRect(cx - 18 * u, b.cy - 18 * u, 36 * u, 36 * u);
        // layered flame tongues: outer gold -> inner white
        const layers = [['#ffa000', 0.55, 1], ['#ffd54a', 0.6, 0.75], ['#fff6c8', 0.65, 0.5]];
        layers.forEach(([col, a, s], li) => {
          g.globalAlpha = a * fade(); g.fillStyle = col; g.beginPath(); g.moveTo(cx - hw * s, base);
          const n = 7;
          for (let i = 0; i <= n; i++) {
            const f = i / n, x = cx + (f * 2 - 1) * hw * s, ph = SM.time * (9 + li * 3) + i * 1.7;
            const tip = hh * s * (0.55 + 0.45 * Math.sin(f * Math.PI)) * (0.8 + 0.25 * Math.sin(ph));
            g.lineTo(x - hw * s / n * 0.5 + Math.sin(ph * 1.3) * 3, base - tip * 0.55); // shoulder of tongue
            g.lineTo(x + Math.sin(ph) * 4, base - tip);                                // tip
          }
          g.lineTo(cx + hw * s, base); g.closePath(); g.fill();
        });
      },
      drawFront(g) {
        const C = SM.critter; if (C.hidden) return;
        const u = SM.u(), k = fade() * SM.clamp(t / 0.15, 0, 1); if (k <= 0) return;
        const top = topY(), sway = Math.sin(SM.time * 3) * 0.6 * u;
        g.save(); g.translate(C.x, top); g.rotate(C.pose.tilt);
        g.globalAlpha = k; g.shadowColor = '#ffe066'; g.shadowBlur = 12;
        // spikes: [base x (u), half width (u), height (u), lean (u)]
        const spikes = [[-5, 1.6, 4, -3], [-2.5, 1.8, 6, -1.2], [0.5, 1.8, 7, 0.6], [3.5, 1.6, 5.5, 2], [5.3, 1.2, 3.5, 3]];
        g.fillStyle = '#ffcc1a';
        g.fillRect(-6 * u, -1.2 * u, 12 * u, 1.6 * u); // hairline
        for (const [x, w, h, lean] of spikes) {
          g.beginPath(); g.moveTo((x - w) * u, 0); g.lineTo((x + lean) * u + sway, -h * u); g.lineTo((x + w) * u, 0); g.fill();
        }
        g.shadowBlur = 0; g.fillStyle = '#fff6c8'; // highlight streaks
        for (const [x, w, h, lean] of spikes) {
          g.beginPath(); g.moveTo((x - w * 0.5) * u, -0.4 * u); g.lineTo((x + lean * 0.9) * u + sway, -h * 0.85 * u); g.lineTo((x - w * 0.1) * u, -0.4 * u); g.fill();
        }
        g.restore();
      },
      end() { loop.stop(); SM.critter.glow = 0; },
    };
  }

  // jagged lightning bolt between two points
  function bolt(g, x1, y1, x2, y2) {
    g.beginPath(); g.moveTo(x1, y1);
    for (let i = 1; i < 6; i++) { const f = i / 6; g.lineTo(SM.lerp(x1, x2, f) + SM.rand(-7, 7), SM.lerp(y1, y2, f) + SM.rand(-7, 7)); }
    g.lineTo(x2, y2); g.stroke();
  }

  SM.registerAction('saiyan', () => {
    const C = SM.critter, x0 = C.x;
    let boomed = false, dustT = 0, zapT = 0.2;
    SM.sfx('powerup');
    if (live) { SM.removeEffect(live); live = null; }
    return {
      update(dt, t) {
        const p = C.pose, b = SM.critterBox();
        p.walking = false; p.eyes = 'angry'; p.lookX = 0; p.lookY = 0;
        if (!boomed) {
          const k = SM.clamp(t / BOOM, 0, 1);
          p.squash = SM.lerp(p.squash, 0.8, Math.min(1, dt * 12));
          C.x = x0 + SM.rand(-1, 1) * (1 + 3 * k); // shake builds up
          p.armL = { a: Math.PI * 0.72, len: 2.4 }; p.armR = { a: Math.PI * 0.28, len: 2.4 }; // down-and-out, clenched
          C.glow = 30 * k; C.glowColor = '#bfe8ff';
          dustT -= dt; zapT -= dt;
          if (zapT <= 0) { zapT = SM.rand(0.12, 0.3) * (1.2 - k); SM.sfx('zap', { vol: 0.3 + 0.5 * k }); }
          if (dustT <= 0) { dustT = 0.05 - 0.03 * k; // rocks lift off the floor
            SM.fx.spawn({ x: C.x + SM.rand(-60, 60), y: SM.groundY() - 2, vx: SM.rand(-10, 10), vy: SM.rand(-90, -40) * (0.6 + k), life: SM.rand(0.5, 0.9),
              size: SM.rand(2, 5), color: Math.random() < 0.5 ? '#8a7f72' : '#b8ad9c', drag: 1.5 }); }
          if (t >= BOOM) {
            boomed = true; C.x = x0; p.squash = 1.15; SM.sfx('boom');
            SM.fx.ring(b.cx, b.cy, '#ffffff', 220, 0.6, 10);
            SM.fx.ring(b.cx, b.cy, '#ffd54a', 150, 0.5, 6);
            SM.fx.burst(b.cx, b.cy, 30, { color: '#ffe680', glow: 10, size: 4, minSpeed: 150, maxSpeed: 450, life: 0.6, drag: 3 });
            SM.fx.burst(b.cx, SM.groundY() - 4, 16, { color: '#9a8f80', size: 4, minSpeed: 100, maxSpeed: 260, gravity: 900, life: 0.8 });
            SM.say('AAAAAH!!', 1600);
            live = SM.addEffect(makeAura(TOTAL - BOOM));
          }
        } else {
          p.squash = SM.lerp(p.squash, 1, Math.min(1, dt * 8));
          p.armL = { a: Math.PI * 0.75, len: 2.2 }; p.armR = { a: Math.PI * 0.25, len: 2.2 };
        }
        this.t = t;
        return t >= 2;
      },
      drawBehind(g) {
        const t = this.t || 0; if (t >= BOOM) return;
        const b = SM.critterBox(), k = t / BOOM;
        g.globalCompositeOperation = 'lighter';
        const rg = g.createRadialGradient(b.cx, b.cy, 2, b.cx, b.cy, 40 + 60 * k); // building light
        rg.addColorStop(0, `rgba(200,235,255,${0.6 * k})`); rg.addColorStop(1, 'rgba(120,180,255,0)');
        g.fillStyle = rg; g.fillRect(b.cx - 110, b.cy - 110, 220, 220);
        g.strokeStyle = '#cdeeff'; g.shadowColor = '#6fc8ff'; g.shadowBlur = 10; g.lineWidth = 2;
        const n = 1 + Math.floor(k * 3); // crackling arcs around the body
        for (let i = 0; i < n; i++) if (Math.random() < 0.7) {
          const a1 = SM.rand(0, Math.PI * 2), a2 = a1 + SM.rand(0.6, 1.4), r = 45 + 15 * k;
          bolt(g, b.cx + Math.cos(a1) * r, b.cy + Math.sin(a1) * r * 0.8, b.cx + Math.cos(a2) * r, b.cy + Math.sin(a2) * r * 0.8);
        }
      },
      drawFront(g) {
        const t = this.t || 0, f = (t - BOOM) / 0.3; if (f < 0 || f > 1) return;
        const b = SM.critterBox(); // white flash circle
        g.globalAlpha = 1 - f; g.fillStyle = '#fff'; g.beginPath(); g.arc(b.cx, b.cy, 30 + 90 * SM.ease.outCubic(f), 0, Math.PI * 2); g.fill();
      },
    };
  }, { test: () => ({}) });
})();
