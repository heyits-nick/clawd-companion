// Weather: critter looks at the sky, shows an icon + card, then changes outfit to match the temperature. ~8 s.
(() => {
  const TOTAL = 8, T_ICON = 0.3, T_CARD = 1.0, T_SPIN = 2.4, T_SAY = 3.1, T_OFF = 7.3;
  const E = () => SM.ease;
  const rainy = c => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
  const kindOf = c => c === 0 ? 'sun' : c <= 2 ? 'partly' : c === 3 ? 'cloud' : (c === 45 || c === 48) ? 'fog'
    : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'thunder' : rainy(c) ? 'rain' : 'cloud';

  // ---- pixel-ish weather icons, centred at (0,0), size s ----
  function sunShape(g, r, t, col) {
    g.fillStyle = col;
    for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4 + t * 0.4); g.fillRect(r * 1.3, -r * 0.14, r * 0.6, r * 0.28); g.restore(); }
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.fillStyle = '#fff3a0'; g.beginPath(); g.arc(-r * 0.3, -r * 0.3, r * 0.4, 0, 7); g.fill();
  }
  function cloudShape(g, s, col, shade) {
    for (const [c, dy] of [[shade, s * 0.06], [col, 0]]) {
      g.fillStyle = c; g.beginPath();
      g.arc(-s * 0.22, s * 0.05 + dy, s * 0.2, 0, 7); g.arc(0, -s * 0.1 + dy, s * 0.26, 0, 7); g.arc(s * 0.24, s * 0.05 + dy, s * 0.2, 0, 7);
      g.fill(); g.fillRect(-s * 0.22, s * 0.05 + dy - 0.0, s * 0.46, s * 0.2);
    }
  }
  function drawIcon(g, kind, s, t) {
    if (kind === 'sun') sunShape(g, s * 0.25, t, '#ffc928');
    else if (kind === 'partly') { g.save(); g.translate(-s * 0.15, -s * 0.15); sunShape(g, s * 0.19, t, '#ffc928'); g.restore(); g.save(); g.translate(s * 0.08, s * 0.1); cloudShape(g, s * 0.8, '#f4f7fb', '#b7c4d6'); g.restore(); }
    else if (kind === 'cloud') cloudShape(g, s, '#f4f7fb', '#b7c4d6');
    else if (kind === 'fog') {
      g.save(); g.translate(0, -s * 0.12); cloudShape(g, s * 0.8, '#d5dbe4', '#a9b3c2'); g.restore();
      g.fillStyle = '#c3ccd9'; for (let i = 0; i < 3; i++) g.fillRect(-s * 0.4 + Math.sin(t * 1.5 + i) * s * 0.06, s * (0.18 + i * 0.12), s * 0.8, s * 0.06);
    } else {
      const dark = kind === 'thunder';
      g.save(); g.translate(0, -s * 0.15); cloudShape(g, s * 0.9, dark ? '#7d8799' : '#c9d3e0', dark ? '#555e70' : '#94a2b6'); g.restore();
      if (kind === 'rain') { g.fillStyle = '#4aa3ff'; for (let i = 0; i < 4; i++) { const ph = (t * 1.6 + i * 0.27) % 1; g.fillRect(-s * 0.3 + i * s * 0.2, s * 0.12 + ph * s * 0.3, s * 0.05, s * 0.12); } }
      else if (kind === 'snow') { g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { const ph = (t * 0.8 + i * 0.27) % 1; g.fillRect(-s * 0.3 + i * s * 0.2 + Math.sin(t * 3 + i) * s * 0.03, s * 0.1 + ph * s * 0.32, s * 0.07, s * 0.07); } }
      else { g.fillStyle = Math.sin(t * 14) > 0 ? '#ffe14a' : '#ffb800'; g.beginPath(); g.moveTo(s * 0.06, s * 0.05); g.lineTo(-s * 0.14, s * 0.3); g.lineTo(-s * 0.02, s * 0.3); g.lineTo(-s * 0.1, s * 0.5); g.lineTo(s * 0.18, s * 0.22); g.lineTo(s * 0.04, s * 0.22); g.closePath(); g.fill(); }
    }
  }

  // ---- outfits, drawn in critter-local coords (origin = feet, unit u), scaled by k about the body centre ----
  function outfit(g, kind, k, t) {
    const C = SM.critter, p = C.pose, u = SM.u();
    g.save(); g.translate(C.x, C.y); g.rotate(p.tilt); g.scale(1, p.squash);
    g.translate(0, -6 * u); g.scale(k, k); g.translate(0, 6 * u);
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x * u, y * u, w * u, h * u); };
    const sleeve = (col, frac, th) => {
      for (const side of ['L', 'R']) {
        const arm = side === 'L' ? p.armL : p.armR;
        g.save(); g.translate((side === 'L' ? -5.5 : 5.5) * u, -6 * u); g.scale(1, 1 / p.squash); g.rotate(arm.a - p.tilt);
        g.fillStyle = col; g.fillRect(-0.5 * u, -th / 2 * u, (arm.len * frac + 0.5) * u, th * u); g.restore();
      }
    };
    if (kind === 'cold') {
      sleeve('#2f5fa8', 0.85, 2.5);
      R(-6.5, -5.6, 13, 3.8, '#2f5fa8');                       // puffy jacket body
      R(-6.5, -9.6, 1.6, 4.2, '#2f5fa8'); R(4.9, -9.6, 1.6, 4.2, '#2f5fa8'); // sides of the face
      R(-6.5, -4.1, 13, 0.35, '#1d3a6e'); R(-6.5, -2.9, 13, 0.35, '#1d3a6e'); // puff seams
      R(-6.9, -6.2, 13.8, 1.3, '#4b7fd0');                     // collar
      R(-0.2, -5.0, 0.4, 3.2, '#c9d6ea'); R(-0.7, -4.0, 1.4, 0.9, '#e8c24a'); // zipper + pull
      R(-5.5, -12.6, 11, 2.8, '#1d3a6e'); R(-5.9, -10.3, 11.8, 1.4, '#e9eef7'); // beanie + fold
      R(-3.5, -12.6, 0.4, 2.3, '#3a5a96'); R(-0.5, -12.6, 0.4, 2.3, '#3a5a96'); R(2.5, -12.6, 0.4, 2.3, '#3a5a96');
      g.fillStyle = '#f4f7fb'; g.beginPath(); g.arc(0, -13.4 * u, 1.3 * u, 0, 7); g.fill();
    } else if (kind === 'hot') {
      R(-6, -4.2, 12, 2.4, '#19b8b0'); R(-5.6, -1.8, 3.4, 1.1, '#19b8b0'); R(1.6, -1.8, 3.4, 1.1, '#19b8b0'); // shorts
      R(-6, -4.2, 12, 0.5, '#ff7a45'); R(-0.3, -3.7, 0.6, 1.9, '#fff3c4'); R(-4.5, -3.5, 0.5, 1.6, '#fff3c4'); R(3.9, -3.5, 0.5, 1.6, '#fff3c4');
      R(-5.2, -8.5, 3.9, 2.7, '#141414'); R(1.2, -8.5, 3.9, 2.7, '#141414'); R(-1.4, -8.2, 2.6, 0.5, '#141414'); // sunglasses
      R(-6.2, -8.3, 1.2, 0.5, '#141414'); R(5.0, -8.3, 1.2, 0.5, '#141414');
      R(-4.7, -8.1, 1.2, 0.6, '#6aa0ff'); R(1.7, -8.1, 1.2, 0.6, '#6aa0ff');
      const ph = (t * 0.9) % 1; g.fillStyle = '#5bb8ff'; g.globalAlpha = 1 - ph * 0.5; // sweat drop
      const sx = 5.6 * u, sy = (-9.5 + ph * 4.5) * u; g.beginPath(); g.moveTo(sx, sy - 0.9 * u); g.lineTo(sx - 0.55 * u, sy + 0.1 * u); g.arc(sx, sy + 0.1 * u, 0.55 * u, Math.PI, 0, true); g.closePath(); g.fill(); g.globalAlpha = 1;
    } else {
      sleeve('#6f8f5f', 0.85, 2.5);
      R(-6.4, -5.6, 12.8, 3.6, '#6f8f5f');                      // hoodie body
      R(-6.4, -10.4, 1.3, 1.6, '#6f8f5f'); R(5.1, -10.4, 1.3, 1.6, '#6f8f5f'); // hood corners
      R(-3, -3.9, 6, 1.5, '#5b7a4d'); R(-1.5, -5.6, 0.3, 2.0, '#f1ead2'); R(1.2, -5.6, 0.3, 2.0, '#f1ead2'); // pocket + strings
      R(-6.4, -6.0, 12.8, 0.7, '#8aab78');
    }
    g.restore();
  }

  function drawCard(g, x, y, w, h, s, d, t, kind) {
    g.save(); g.translate(x + w / 2, y + h / 2); g.scale(s, s); g.translate(-w / 2, -h / 2);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
    g.fillStyle = '#1f2a3d'; g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill();
    g.shadowColor = 'transparent'; g.lineWidth = 3; g.strokeStyle = '#4b7fd0'; g.stroke();
    g.save(); g.translate(52, 58); drawIcon(g, kind, 76, t); g.restore();
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.font = 'bold 20px "Segoe UI", sans-serif'; g.fillText(d.city, 104, 34);
    g.font = 'bold 44px "Segoe UI", sans-serif'; g.fillText(Math.round(d.tempF) + '°F', 104, 82);
    // humidity drop icon + text
    g.fillStyle = '#5bb8ff'; g.beginPath(); g.moveTo(26, 106); g.lineTo(19, 119); g.arc(26, 121, 7.5, Math.PI * 0.85, Math.PI * 0.15, true); g.closePath(); g.fill();
    g.font = 'bold 18px "Segoe UI", sans-serif'; g.fillStyle = '#dfe8f5'; g.fillText(Math.round(d.humidity) + '%', 40, 127);
    // wind icon + text
    g.strokeStyle = '#bcd0ea'; g.lineWidth = 2.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(130, 112); g.lineTo(150, 112); g.arc(150, 108, 4, Math.PI / 2, -Math.PI * 0.8, true); g.moveTo(130, 120); g.lineTo(156, 120); g.arc(156, 124, 4, -Math.PI / 2, Math.PI * 0.8); g.stroke();
    g.fillStyle = '#dfe8f5'; g.fillText(Math.round(d.windMph) + ' mph', 170, 127);
    g.restore();
  }

  SM.registerAction('weather', (params) => {
    const C = SM.critter, p = C.pose, d = Object.assign({ city: '?', tempF: 65, humidity: 50, windMph: 0, code: 0 }, params || {});
    if (d.error) {
      let t = 0, said = false;
      return { update(dt) { t += dt; p.eyes = 'closed'; if (!said) { said = true; SM.say("Couldn't reach the weather :(", 1800); } return t >= 2; } };
    }
    const kind = kindOf(d.code), out = d.tempF < 62 ? 'cold' : d.tempF > 76 ? 'hot' : 'mild';
    const w = 300, h = 150;
    let t = 0, baseX = C.x, f = { icon: 0, spin: 0, say: 0, off: 0 }, breath = 0, cardX = 0, cardY = 0;
    C.vx = 0; C.vy = 0; p.walking = false;
    const outK = () => t < T_SPIN + 0.15 ? 0 : t < T_OFF ? E().outBack(SM.clamp((t - T_SPIN - 0.15) / 0.3, 0, 1)) : 1 - E().inBack(SM.clamp((t - T_OFF) / 0.25, 0, 1));
    const cardS = () => t < T_CARD ? 0 : t < T_OFF ? E().outBack(SM.clamp((t - T_CARD) / 0.45, 0, 1)) : 1 - E().inBack(SM.clamp((t - T_OFF) / 0.45, 0, 1));
    return {
      update(dt) {
        t += dt;
        const b = SM.critterBox();
        cardX = b.cx + 90 + w > SM.W - 10 ? b.cx - 90 - w : b.cx + 90; cardY = SM.clamp(SM.groundY() - h - 70, 10, SM.floorY - h - 6);
        if (t > T_ICON && !f.icon) { f.icon = 1; SM.sfx('blip'); }
        if (t > T_CARD && !f.card) { f.card = 1; SM.sfx('pop'); SM.fx.ring(cardX + w / 2, cardY + h / 2, '#4b7fd0', 90, 0.5, 4); }
        if (t > T_SPIN && !f.spin) { f.spin = 1; SM.sfx('powerup'); SM.fx.burst(C.x, C.y - 30, 22, { color: '#ffffff', size: 7, grow: 6, gravity: 0, drag: 2, maxSpeed: 260, minSpeed: 80, life: 0.6, shape: 'circle' }); }
        if (t > T_SAY && !f.say) { f.say = 1; SM.say(out === 'cold' ? `${Math.round(d.tempF)}°F in ${d.city} — jacket time!` : out === 'hot' ? 'Shorts weather!' : 'Perfect hoodie weather', 3600); }
        if (t > T_OFF && !f.off) { f.off = 1; SM.sfx('pop'); SM.fx.burst(C.x, C.y - 30, 18, { color: '#ffffff', size: 7, grow: 6, gravity: 0, drag: 2, maxSpeed: 220, minSpeed: 60, life: 0.5, shape: 'circle' }); }
        // pose: look at the sky, then spin + hop at the outfit change
        const sk = SM.clamp((t - T_SPIN) / 0.7, 0, 1);
        p.lookX = 0; p.lookY = t < T_SPIN ? -1 : 0; p.eyes = t < T_SPIN ? 'open' : 'happy';
        p.tilt = t < T_SPIN ? -0.1 * C.facing * SM.clamp(t / 0.3, 0, 1) : E().inOutCubic(sk) * Math.PI * 2 * C.facing;
        C.y = SM.groundY() - (t > T_SPIN && sk < 1 ? Math.sin(sk * Math.PI) * 70 : 0);
        const shiver = out === 'cold' && t > 0.8 && t < T_OFF ? Math.sin(t * 60) * 1.4 : 0;
        C.x = baseX + shiver;
        if (out === 'cold' && t > T_SPIN + 0.5 && t < T_OFF && (breath -= dt) <= 0) { breath = 0.8; SM.fx.spawn({ x: C.x + C.facing * 34, y: C.y - 22, vx: C.facing * 35, vy: -12, life: 1, size: 5, grow: 9, drag: 1.5, color: 'rgba(255,255,255,0.7)', shape: 'circle' }); }
        return t >= TOTAL;
      },
      drawBehind(g) {
        if (d.windMph > 12 && t > T_SPIN && t < T_OFF) {
          const b = SM.critterBox(); g.save(); g.lineCap = 'round'; g.lineWidth = 3;
          for (let i = 0; i < 8; i++) {
            const ph = (t * 1.8 + i * 0.37) % 1, x = b.cx - 280 + ph * 560, y = b.top - 40 + ((i * 53) % 110), a = Math.sin(ph * Math.PI) * 0.7;
            g.strokeStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(x - 50, y); g.lineTo(x, y); g.arc(x, y - 5, 5, Math.PI / 2, -Math.PI * 0.9, true); g.stroke();
          }
          g.restore();
        }
      },
      drawFront(g) {
        const b = SM.critterBox(), u = SM.u();
        const ok = outK(); if (ok > 0.001) outfit(g, out, ok, t);
        if (out === 'hot' && t > T_SPIN + 0.3 && t < T_OFF) { // heat shimmer
          g.save(); g.lineWidth = 3; g.lineCap = 'round';
          for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(255,230,160,0.3)'; g.beginPath(); for (let y = 0; y < 60; y += 4) { const x = b.cx - 30 + i * 20 + Math.sin(y * 0.2 - t * 6 + i) * 4; y ? g.lineTo(x, b.top - 8 - y) : g.moveTo(x, b.top - 8); } g.stroke(); }
          g.restore();
        }
        if (rainy(d.code) && t > T_SPIN && t < T_OFF) { // rain over the critter
          g.save(); g.strokeStyle = '#6bb6ff'; g.lineWidth = 2.5;
          for (let i = 0; i < 16; i++) { const ph = (t * 2.2 + i * 0.173) % 1, x = b.left - 12 + ((i * 41) % 100) / 100 * (b.right - b.left + 24), y = b.top - 70 + ph * (b.bottom - b.top + 70); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y + 10); g.stroke(); }
          g.restore();
        }
        // floating icon above the critter (until the card takes over)
        if (f.icon && t < T_CARD + 0.25) {
          const s = t < T_CARD ? E().outBack(SM.clamp((t - T_ICON) / 0.4, 0, 1)) : 1 - SM.clamp((t - T_CARD) / 0.25, 0, 1);
          g.save(); g.translate(b.cx, b.top - 56 + Math.sin(t * 4) * 3); g.scale(s, s); drawIcon(g, kind, 76, t); g.restore();
        }
        const cs = cardS(); if (cs > 0.001) { g.save(); g.globalAlpha = SM.clamp(cs * 2, 0, 1); drawCard(g, cardX, cardY, w, h, cs, d, t, kind); g.restore(); }
      },
      end() { C.y = SM.groundY(); C.onGround = true; p.tilt = 0; },
    };
  }, { test: () => ({ city: 'San Francisco', tempF: 57, humidity: 82, windMph: 14, code: 3 }) });
})();
