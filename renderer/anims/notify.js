// notify: a Claude session needs attention. Custom critter gesture per kind + clickable speech-bubble card.
(() => {
  const PI = Math.PI;
  const KINDS = {
    permission: { title: n => `${n} needs your permission`, color: '#e0a100', icon: '🔑', sfx: ['zap', 'blip'], attn: true },
    question:   { title: n => `${n} is asking you a question`, color: '#3d8bfd', icon: '?', sfx: ['pop'], attn: true },
    input:      { title: n => `${n} is waiting for your input`, color: '#8a5cf6', icon: '…', sfx: ['blip'], attn: true },
    dialog:     { title: n => `${n} has a dialog open`, color: '#14a3a3', icon: '▣', sfx: ['blip'], attn: true },
    error:      { title: n => `${n} hit an error`, color: '#e5484d', icon: '!', sfx: ['boo', 'zap'] },
    refusal:    { title: n => `${n} declined a request`, color: '#c2410c', icon: '✋', sfx: ['hit'] },
    done:       { title: n => `${n} finished`, color: '#2f9e44', icon: '✓', sfx: ['cheer', 'coin'] },
    aborted:    { title: n => `${n} was stopped`, color: '#6b7280', icon: '■', sfx: ['oof'] },
    agent_done: { title: n => `A background task in ${n} finished`, color: '#2f9e44', icon: '🔔', sfx: ['coin'] },
  };
  const CONFETTI = ['#ff5d5d', '#ffd54a', '#4ade80', '#60a5fa', '#c084fc', '#fb923c'];

  SM.registerAction('notify', (params) => {
    const kind = KINDS[params.kind] ? params.kind : 'input';
    const K = KINDS[kind], C = SM.critter, sess = params.session || {};
    const name = sess.name || 'Claude';
    const title = K.title(name), detail = params.detail ? String(params.detail) : '';
    const life = K.attn ? 25 : 6, y0 = C.y;
    let clicked = false, nextPing = 8, card = { x: 0, y: 0, w: 0, h: 0, ax: 0, ay: 0 }, k = 0, lastSmoke = 0;
    K.sfx.forEach((s, i) => setTimeout(() => SM.sfx(s), i * 180));

    const off = SM.addHotspot({
      rect: () => ({ x: card.x, y: card.y, w: card.w, h: card.h }),
      onClick: () => {
        if (clicked) return; clicked = true;
        SM.emit('open-thread', params.session);
        SM.sfx('pop'); SM.fx.burst(card.x + card.w / 2, card.y + card.h / 2, 18, { color: K.color, size: 5, maxSpeed: 260, life: 0.5 });
        SM.fx.ring(card.x + card.w / 2, card.y + card.h / 2, K.color, 60, 0.4, 3);
      },
    });

    function layout(g) {
      const u = SM.u(), b = SM.critterBox();
      g.font = 'bold 14px "Segoe UI", sans-serif';
      let w = g.measureText(title).width;
      g.font = '12px "Segoe UI", sans-serif';
      if (detail) w = Math.max(w, g.measureText(detail).width);
      w = Math.ceil(w) + 58; const h = detail ? 66 : 50;
      const ax = b.cx, headTop = b.top - 9 * u; // leave room for props above the head
      let y = headTop - h - 14, below = false;
      if (y < 6) { y = b.bottom + 14; below = true; }
      y = SM.clamp(y, 6, SM.floorY - h - 6);
      card = { x: SM.clamp(ax - w / 2, 6, SM.W - w - 6), y, w, h, ax, ay: below ? b.bottom + 2 : headTop - 2, below };
    }

    function rest(p) { p.armL.a = PI - 0.15; p.armR.a = 0.15; p.armL.len = p.armR.len = 2; p.tilt = 0; p.squash = 1; p.eyes = 'open'; p.lookX = 0; p.lookY = 0.3; p.walking = false; }

    return {
      update(dt, t) {
        if (clicked) return true;
        const p = C.pose; rest(p); C.y = y0;
        const lt = K.attn ? t % 3 : t; // attention kinds repeat a 3 s gesture loop
        k = t;
        if (K.attn && t >= nextPing) { nextPing += 8; SM.sfx(K.sfx[K.sfx.length - 1], { vol: 0.4 }); }
        if (Math.floor((t * 3.3) % 13) === 0 && lt > 1.6) p.eyes = 'closed'; // occasional blink
        switch (kind) {
          case 'permission': { const w = lt < 1.6 ? Math.sin(lt * 14) * 0.35 : 0; p.armR.a = -PI / 2 + 0.25 + w; p.armR.len = 4; p.lookX = 0.3; break; }
          case 'question': {
            if (lt < 1.4) { p.armR.a = -1.95 + Math.sin(lt * 22) * 0.15; p.armR.len = 5.5; p.tilt = -0.08; p.lookY = -0.6; }
            else { p.lookY = 0.6; p.eyes = 'wide'; }
            break;
          }
          case 'input': {
            if (lt < 1.5) {
              const s = Math.sin(lt * 16);
              p.armL.a = -PI / 2 - 0.6 + s * 0.35; p.armR.a = -PI / 2 + 0.6 - s * 0.35; p.armL.len = p.armR.len = 3.5;
              p.eyes = 'happy';
              const hop = lt < 0.5 ? Math.sin(lt / 0.5 * PI) : 0; C.y = y0 - hop * 4 * SM.u(); p.squash = 1 + hop * 0.08;
            }
            break;
          }
          case 'dialog': {
            const pt = Math.min(1, lt / 0.25) * (lt < 1.8 ? 1 : 0.4);
            const wx = C.x + (C.x > SM.W - 120 ? -1 : 1) * 14 * SM.u();
            SM.aimArm(wx > C.x ? 'R' : 'L', wx, C.y - 14 * SM.u());
            (wx > C.x ? p.armR : p.armL).len = 2 + pt * 2 + Math.sin(t * 10) * 0.2 * pt;
            p.lookX = wx > C.x ? 1 : -1; p.lookY = -0.5;
            break;
          }
          case 'error': {
            p.eyes = 'wide'; const shock = t < 0.6;
            if (shock) { p.armL.a = -2.5; p.armR.a = -0.64; p.armL.len = p.armR.len = 3; p.squash = 1.08; }
            else { p.tilt = Math.sin(t * 20) * 0.03 * Math.max(0, 2 - t); }
            if (t - lastSmoke > 0.45 && t < 4.5) { lastSmoke = t; const b = SM.critterBox();
              SM.fx.spawn({ x: b.cx + SM.rand(-4, 4) * SM.u(), y: b.top, vx: SM.rand(-20, 20), vy: -45, life: 1.3, size: 2 * SM.u(), grow: 6 * SM.u(), color: 'rgba(150,150,150,0.6)', shape: 'circle', drag: 0.5 }); }
            break;
          }
          case 'refusal': {
            p.armR.a = -1.15; p.armR.len = 3.6; p.armL.a = 0.6; p.armL.len = 2; p.eyes = t % 2.5 < 0.15 ? 'closed' : 'angry';
            p.tilt = t < 1.2 ? Math.sin(t * 18) * 0.08 : 0; p.lookX = 0.2;
            break;
          }
          case 'done': {
            p.eyes = 'happy'; p.armL.a = -PI + 1.25; p.armL.len = 3; p.armR.a = 0.3;
            if (t < 0.4) { const hop = Math.sin(t / 0.4 * PI); C.y = y0 - hop * 3 * SM.u(); }
            if (t > 0.15 && !this.conf) { this.conf = 1; const b = SM.critterBox();
              CONFETTI.forEach(col => SM.fx.burst(b.cx, b.top - 2 * SM.u(), 8, { color: col, size: 1.2 * SM.u(), gravity: 500, minSpeed: 120, maxSpeed: 380, life: 1.4, drag: 1 })); }
            break;
          }
          case 'aborted': {
            const s = Math.min(1, t / 0.3) * (1 + Math.sin(t * 4) * 0.12);
            p.armL.a = PI + 0.55 * s; p.armR.a = -0.55 * s; p.armL.len = p.armR.len = 2.6; p.eyes = 'closed'; p.tilt = 0.08 * s; p.squash = 1 - 0.05 * s;
            break;
          }
          case 'agent_done': { p.eyes = t > 0.8 ? 'happy' : 'open'; p.lookY = -0.6; if (t > 0.8) { p.armR.a = -0.8; p.armR.len = 2.6; } break; }
        }
        return t >= life;
      },

      drawFront(g) {
        const u = SM.u(), b = SM.critterBox(), t = k, p = C.pose;
        const hd = { x: b.cx, y: b.top }; // top of head
        g.save();
        switch (kind) {
          case 'permission': { // sign on a stick, lock icon
            const h = SM.hand('R'), a = p.armR.a + PI / 2;
            g.translate(h.x, h.y); g.rotate(a * 0.5);
            g.fillStyle = '#8b5a2b'; g.fillRect(-0.3 * u, -4 * u, 0.6 * u, 4.5 * u);
            g.fillStyle = '#fff6d6'; g.strokeStyle = '#3a2a1a'; g.lineWidth = Math.max(1, 0.35 * u);
            g.beginPath(); g.roundRect(-3.5 * u, -9 * u, 7 * u, 5.2 * u, 0.6 * u); g.fill(); g.stroke();
            g.strokeStyle = '#444'; g.lineWidth = 0.5 * u; g.beginPath(); g.arc(0, -6.9 * u, Math.max(0, 1 * u), PI, 0); g.stroke();
            g.fillStyle = '#e0a100'; g.fillRect(-1.5 * u, -6.9 * u, 3 * u, 2.4 * u);
            g.fillStyle = '#3a2a1a'; g.fillRect(-0.25 * u, -6.2 * u, 0.5 * u, 1 * u);
            break;
          }
          case 'question': {
            const s = SM.ease.outBack(Math.min(1, (t % 3) / 0.35)) * (t < 3 ? 1 : 0.85 + 0.15 * SM.ease.outBack(Math.min(1, (t % 3) / 0.35)));
            g.translate(hd.x - 1 * u, hd.y - 4.5 * u + Math.sin(t * 4) * 0.4 * u); g.scale(s, s); g.rotate(Math.sin(t * 3) * 0.12);
            g.font = `900 ${Math.round(10 * u)}px "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.lineWidth = Math.max(2, 0.8 * u); g.strokeStyle = '#1b1b1b'; g.strokeText('?', 0, 0); g.fillStyle = '#ffd54a'; g.fillText('?', 0, 0);
            break;
          }
          case 'input': {
            const lt = t % 3; if (lt < 1.5) { g.globalAlpha = Math.min(1, (1.5 - lt) * 3);
              g.font = `bold ${Math.round(3.2 * u)}px "Segoe UI", sans-serif`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#1b1b1b'; g.lineWidth = Math.max(2, 0.6 * u);
              g.strokeText('hey!', hd.x, hd.y - 3 * u - lt * 2 * u); g.fillText('hey!', hd.x, hd.y - 3 * u - lt * 2 * u); }
            break;
          }
          case 'dialog': {
            const dir = C.x > SM.W - 120 ? -1 : 1, wx = C.x + dir * 14 * u, wy = C.y - 14 * u + Math.sin(t * 3) * 0.5 * u;
            const s = SM.ease.outBack(Math.min(1, t / 0.4)); g.translate(wx, wy); g.scale(s, s);
            g.fillStyle = '#f4f6fa'; g.strokeStyle = '#1b1b1b'; g.lineWidth = Math.max(1, 0.35 * u);
            g.fillRect(-4 * u, -3 * u, 8 * u, 6 * u); g.strokeRect(-4 * u, -3 * u, 8 * u, 6 * u);
            g.fillStyle = '#14a3a3'; g.fillRect(-4 * u, -3 * u, 8 * u, 1.4 * u);
            g.fillStyle = '#ff5d5d'; g.fillRect(2.6 * u, -2.7 * u, 0.9 * u, 0.9 * u);
            g.fillStyle = '#9aa3b0'; g.fillRect(-3 * u, -0.6 * u, 5 * u, 0.6 * u); g.fillRect(-3 * u, 0.6 * u, 3.5 * u, 0.6 * u);
            g.fillStyle = '#3d8bfd'; g.fillRect(0.6 * u, 1.6 * u, 2.6 * u, 0.9 * u);
            break;
          }
          case 'error': { // siren light on the head
            const cx = hd.x, cy = hd.y, ang = t * 9;
            g.save(); g.globalAlpha = 0.35; g.fillStyle = '#ff3b3b';
            for (const o of [0, PI]) { const a = ang + o; g.beginPath(); g.moveTo(cx, cy - 1.4 * u);
              g.lineTo(cx + Math.cos(a - 0.3) * 14 * u, cy - 1.4 * u + Math.sin(a - 0.3) * 5 * u); g.lineTo(cx + Math.cos(a + 0.3) * 14 * u, cy - 1.4 * u + Math.sin(a + 0.3) * 5 * u); g.fill(); }
            g.restore();
            g.fillStyle = '#333'; g.fillRect(cx - 2 * u, cy - 0.8 * u, 4 * u, 0.8 * u);
            g.fillStyle = Math.sin(ang) > 0 ? '#ff2d2d' : '#c01818'; g.shadowColor = '#ff3b3b'; g.shadowBlur = 3 * u;
            g.beginPath(); g.arc(cx, cy - 0.8 * u, Math.max(0, 1.6 * u), PI, 0); g.fill();
            g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(cx - 0.9 * u, cy - 1.9 * u, 0.5 * u, 0.6 * u);
            break;
          }
          case 'refusal': { // raised open palm
            const h = SM.hand('R'); g.fillStyle = C.color;
            g.fillRect(h.x - 1.1 * u, h.y - 2.4 * u, 2.2 * u, 2.6 * u);
            for (let i = 0; i < 4; i++) g.fillRect(h.x - 1.1 * u + i * 0.6 * u, h.y - 3.4 * u, 0.45 * u, 1.2 * u);
            const s = SM.ease.outBack(Math.min(1, t / 0.35)); g.translate(h.x + 3.2 * u, h.y - 4.5 * u); g.scale(s, s);
            g.fillStyle = '#e5484d'; g.beginPath(); g.arc(0, 0, Math.max(0, 1.6 * u), 0, PI * 2); g.fill();
            g.fillStyle = '#fff'; g.fillRect(-1 * u, -0.3 * u, 2 * u, 0.6 * u);
            break;
          }
          case 'done': { // thumbs up (left hand: right side is crowded by core's buttons)
            const h = SM.hand('L'); g.fillStyle = C.color;
            g.fillRect(h.x - 1.3 * u, h.y - 1.3 * u, 2.6 * u, 2.6 * u); g.fillRect(h.x + 0.3 * u, h.y - 3.6 * u, 1 * u, 2.5 * u);
            g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(h.x - 1.2 * u, h.y - 0.4 * u, 1.1 * u, 0.25 * u); g.fillRect(h.x - 1.2 * u, h.y + 0.3 * u, 1.1 * u, 0.25 * u);
            break;
          }
          case 'aborted': {
            g.globalAlpha = Math.min(1, t * 3) * 0.85; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, 0.4 * u);
            for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(hd.x + sx * 8 * u, hd.y - 2 * u); g.lineTo(hd.x + sx * 9.5 * u, hd.y - 3.5 * u); g.stroke(); }
            break;
          }
          case 'agent_done': {
            if (t < 0.9) { // bell swings
              const s = SM.ease.outBack(Math.min(1, t / 0.25)); g.translate(hd.x, hd.y - 6 * u); g.scale(s, s); g.rotate(Math.sin(t * 25) * 0.4 * (1 - t / 0.9));
              g.fillStyle = '#ffd54a'; g.strokeStyle = '#7a5a00'; g.lineWidth = Math.max(1, 0.3 * u);
              g.beginPath(); g.moveTo(-2.4 * u, 2 * u); g.quadraticCurveTo(-2 * u, -2.5 * u, 0, -2.6 * u); g.quadraticCurveTo(2 * u, -2.5 * u, 2.4 * u, 2 * u); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#7a5a00'; g.beginPath(); g.arc(0, 2.4 * u, Math.max(0, 0.6 * u), 0, PI * 2); g.fill();
            } else { // check mark pops
              const s = SM.ease.outBack(Math.min(1, (t - 0.9) / 0.3)); g.translate(hd.x, hd.y - 5 * u + Math.sin(t * 3) * 0.3 * u); g.scale(s, s);
              g.fillStyle = '#2f9e44'; g.beginPath(); g.arc(0, 0, Math.max(0, 2.4 * u), 0, PI * 2); g.fill();
              g.strokeStyle = '#fff'; g.lineWidth = 0.7 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(-1.1 * u, 0); g.lineTo(-0.2 * u, 0.9 * u); g.lineTo(1.2 * u, -0.9 * u); g.stroke();
            }
            break;
          }
        }
        g.restore();
        this.drawCard(g);
      },

      drawCard(g) {
        const t = k; layout(g);
        const life_ = life, inS = SM.ease.outBack(Math.min(1, t / 0.4)), out = Math.min(1, Math.max(0, (life_ - t) / 0.3));
        const s = Math.max(0, inS * out); if (s <= 0.01) return;
        const { x, w, h, ax, ay, below } = card, y = card.y + Math.sin(t * 2.2) * 3;
        const ox = SM.clamp(ax, x + 18, x + w - 18), oy = below ? y : y + h;
        g.save(); g.globalAlpha = Math.min(1, out * 1.5);
        g.translate(ox, oy); g.scale(s, s); g.translate(-ox, -oy);
        g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
        g.fillStyle = '#fffaf0';
        g.beginPath(); g.roundRect(x, y, w, h, 12); g.fill();
        g.shadowColor = 'transparent';
        // tail toward the critter's head
        const tx = SM.clamp(ax, x + 16, x + w - 16);
        g.beginPath(); if (below) { g.moveTo(tx - 8, y + 1); g.lineTo(ax, ay); g.lineTo(tx + 8, y + 1); } else { g.moveTo(tx - 8, y + h - 1); g.lineTo(ax, ay); g.lineTo(tx + 8, y + h - 1); } g.fill();
        g.strokeStyle = 'rgba(40,30,20,0.25)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, h, 12); g.stroke();
        // accent stripe + icon
        g.save(); g.beginPath(); g.roundRect(x, y, w, h, 12); g.clip(); g.fillStyle = K.color; g.fillRect(x, y, 6, h); g.restore();
        const ix = x + 26, iy = y + h / 2;
        g.fillStyle = K.color; g.beginPath(); g.arc(ix, iy, 12, 0, PI * 2); g.fill();
        g.fillStyle = '#fff'; g.font = 'bold 14px "Segoe UI", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(K.icon, ix, iy + 1);
        g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        g.fillStyle = '#1f1a17'; g.font = 'bold 14px "Segoe UI", sans-serif'; g.fillText(title, x + 46, y + 22);
        let ly = y + 22;
        if (detail) { ly += 17; g.fillStyle = K.color; g.font = '12px Consolas, "Segoe UI", monospace'; g.fillText(detail, x + 46, ly); }
        g.fillStyle = '#8a8178'; g.font = '11px "Segoe UI", sans-serif'; g.fillText('click to open ↗', x + 46, ly + 18);
        g.restore();
      },

      end() { off(); C.y = y0; },
    };
  }, { test: () => ({ kind: 'question', session: { id: 'abc', name: 'helperV', cwd: 'D:/helperV' } }) });
})();
