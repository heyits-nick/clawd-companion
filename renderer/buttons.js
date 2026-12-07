// Three small buttons beside the critter: new chat, voice, recent threads. Core-owned.
(() => {
  const C = SM.critter;
  const BTNS = [
    { id: 'new', tip: 'New Claude chat' },
    { id: 'voice', tip: 'Talk to Claude' },
    { id: 'threads', tip: 'Recent threads' },
  ];
  const calm = new Set([undefined, null, 'thinking', 'working', 'chill', 'typing', 'quota']); // hidden during notify: its card is the thing to click
  let alpha = 0;
  const visible = () => !SM.isModal() && !C.hidden && calm.has(SM.current() || null);
  const r = () => 9 + 2 * C.scale;
  function layout() {
    const b = SM.critterBox(), rad = r(), gap = rad * 2.5;
    const right = b.right + rad + 10 < SM.W - rad - 4;
    const x = right ? b.right + rad + 8 : b.left - rad - 8;
    const y0 = SM.clamp(b.cy - gap, rad + 4, SM.floorY - rad - 4 - gap * 2) /* stay above the taskbar */;
    return BTNS.map((btn, i) => ({ btn, x, y: y0 + i * gap, rad, right }));
  }
  BTNS.forEach((btn, i) => SM.addHotspot({
    rect: () => { if (!visible() || alpha < 0.2) return null; const l = layout()[i]; return { x: l.x - l.rad, y: l.y - l.rad, w: l.rad * 2, h: l.rad * 2 }; },
    onClick: () => { SM.sfx('click'); SM.bridge.button(btn.id); },
  }));

  function icon(g, id, x, y, s) {
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = Math.max(1.5, s * 0.16); g.lineCap = 'round';
    if (id === 'new') { // chat bubble with +
      g.beginPath(); g.roundRect(x - s * 0.62, y - s * 0.5, s * 1.24, s * 0.9, s * 0.22); g.stroke();
      g.beginPath(); g.moveTo(x - s * 0.25, y + s * 0.4); g.lineTo(x - s * 0.4, y + s * 0.7); g.lineTo(x, y + s * 0.4); g.stroke();
      g.beginPath(); g.moveTo(x, y - s * 0.28); g.lineTo(x, y + s * 0.18); g.moveTo(x - s * 0.23, y - s * 0.05); g.lineTo(x + s * 0.23, y - s * 0.05); g.stroke();
    } else if (id === 'voice') { // mic
      g.beginPath(); g.roundRect(x - s * 0.22, y - s * 0.65, s * 0.44, s * 0.78, s * 0.22); g.fill();
      g.beginPath(); g.arc(x, y - s * 0.12, s * 0.42, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      g.beginPath(); g.moveTo(x, y + s * 0.3); g.lineTo(x, y + s * 0.6); g.moveTo(x - s * 0.25, y + s * 0.6); g.lineTo(x + s * 0.25, y + s * 0.6); g.stroke();
    } else { // list of threads
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.arc(x - s * 0.45, y + k * s * 0.38, s * 0.08, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x - s * 0.22, y + k * s * 0.38); g.lineTo(x + s * 0.55, y + k * s * 0.38); g.stroke(); }
    }
  }

  SM.addEffect({
    update(dt) {
      const near = SM.input.x >= 0 && SM.dist(SM.input.x, SM.input.y, C.x, C.y - 6 * SM.u()) < 170;
      const target = visible() ? (near ? 1 : 0.4) : 0;
      alpha += (target - alpha) * Math.min(1, dt * 8);
      return false;
    },
    drawFront(g) {
      if (alpha < 0.02) return;
      for (const l of layout()) {
        const hover = SM.dist(SM.input.x, SM.input.y, l.x, l.y) <= l.rad;
        g.save(); g.globalAlpha = alpha;
        g.fillStyle = hover ? '#e8835f' : '#2a2a33'; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5;
        g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 6;
        g.beginPath(); g.arc(l.x, l.y, l.rad * (hover ? 1.12 : 1), 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; g.stroke();
        icon(g, l.btn.id, l.x, l.y, l.rad * 0.85);
        if (hover) {
          g.font = '600 12px "Segoe UI", sans-serif'; const w = g.measureText(l.btn.tip).width + 12, tx = l.right ? l.x + l.rad + 6 : l.x - l.rad - 6 - w;
          g.fillStyle = 'rgba(20,20,26,0.92)'; g.beginPath(); g.roundRect(tx, l.y - 10, w, 20, 6); g.fill();
          g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(l.btn.tip, tx + 6, l.y + 1);
        }
        g.restore();
      }
    },
  });
})();
