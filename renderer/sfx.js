// Arcade chiptune SFX, synthesised with WebAudio (no files). Overrides the SM.sfx / SM.sfxLoop stubs from core.js.
(() => {
  let ac = null, master = null, noiseBuf = null;
  const last = {};
  SM.muted = false;

  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC(); master = ac.createGain(); master.gain.value = 0.25; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  // oscillator note: pitch f0->f1 over dur, fast attack, exponential decay. `at` = start offset (s)
  function tone(type, f0, f1, dur, vol, at, pm, out) {
    const t = ac.currentTime + (at || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0 * pm, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pm), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || master); o.start(t); o.stop(t + dur + 0.02);
  }
  // filtered noise burst, filter sweeping f0->f1
  function noise(dur, ftype, f0, f1, vol, at, pm, out) {
    const t = ac.currentTime + (at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = ftype; f.frequency.setValueAtTime(f0 * pm, t); f.Q.value = 1;
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pm), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out || master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const arp = (type, notes, step, dur, vol, pm) => notes.forEach((n, i) => tone(type, n, n, dur, vol, i * step, pm));

  // one-shot recipes: (v = volume, p = pitch multiplier)
  const S = {
    jump: (v, p) => tone('square', 260, 620, 0.16, 0.5 * v, 0, p),
    land: (v, p) => { tone('triangle', 160, 50, 0.1, 0.7 * v, 0, p); noise(0.06, 'lowpass', 900, 200, 0.3 * v, 0, p); },
    step: (v, p) => noise(0.035, 'bandpass', 1500, 900, 0.22 * v, 0, p),
    grab: (v, p) => { tone('square', 500, 800, 0.05, 0.4 * v, 0, p); tone('square', 800, 1100, 0.06, 0.4 * v, 0.05, p); },
    crumple: (v, p) => { for (let i = 0; i < 5; i++) noise(0.04, 'highpass', 2500 + Math.random() * 2000, 2500, 0.35 * v, i * 0.045 + Math.random() * 0.02, p); },
    whoosh: (v, p) => noise(0.35, 'bandpass', 400, 2400, 0.55 * v, 0, p),
    slam: (v, p) => { noise(0.25, 'lowpass', 1800, 80, 0.9 * v, 0, p); tone('sawtooth', 140, 35, 0.25, 0.6 * v, 0, p); },
    swish: (v, p) => noise(0.22, 'bandpass', 3000, 5500, 0.35 * v, 0, p),
    cheer: (v, p) => { arp('square', [523, 659, 784, 1047, 1319], 0.07, 0.12, 0.3 * v, p); noise(0.5, 'bandpass', 3000, 3500, 0.12 * v, 0.1, p); },
    boo: (v, p) => { tone('sawtooth', 220, 150, 0.45, 0.35 * v, 0, p); tone('sawtooth', 165, 110, 0.5, 0.3 * v, 0.1, p); },
    teleport: (v, p) => { tone('sine', 300, 2400, 0.14, 0.5 * v, 0, p); tone('square', 2400, 400, 0.14, 0.3 * v, 0.14, p); },
    zap: (v, p) => { tone('sawtooth', 1800, 200, 0.12, 0.4 * v, 0, p); noise(0.1, 'highpass', 3000, 3000, 0.3 * v, 0, p); },
    powerup: (v, p) => arp('square', [262, 330, 392, 523, 659, 784, 1047], 0.055, 0.1, 0.35 * v, p),
    boom: (v, p) => { noise(0.8, 'lowpass', 2500, 60, 1.0 * v, 0, p); tone('sine', 120, 28, 0.7, 0.9 * v, 0, p); },
    bounce: (v, p) => tone('square', 300, 520, 0.09, 0.4 * v, 0, p),
    hit: (v, p) => { tone('square', 900, 400, 0.05, 0.4 * v, 0, p); noise(0.03, 'highpass', 4000, 4000, 0.3 * v, 0, p); },
    goal: (v, p) => { arp('square', [392, 523, 659, 784], 0.08, 0.14, 0.35 * v, p); tone('square', 1047, 1047, 0.35, 0.35 * v, 0.32, p); },
    win: (v, p) => { arp('square', [523, 523, 523, 659, 784, 1047], 0.11, 0.14, 0.35 * v, p); tone('triangle', 523, 523, 0.5, 0.4 * v, 0.66, p); },
    lose: (v, p) => arp('triangle', [392, 349, 311, 262, 196], 0.17, 0.22, 0.5 * v, p),
    type: (v, p) => tone('square', 700 * (0.9 + Math.random() * 0.25), 600, 0.02, 0.25 * v, 0, p),
    click: (v, p) => { tone('square', 1200, 800, 0.02, 0.3 * v, 0, p); },
    splash: (v, p) => { noise(0.45, 'lowpass', 3500, 400, 0.6 * v, 0, p); noise(0.15, 'highpass', 4500, 4500, 0.2 * v, 0.03, p); },
    oof: (v, p) => { tone('square', 200, 90, 0.18, 0.5 * v, 0, p); noise(0.06, 'lowpass', 600, 200, 0.4 * v, 0, p); },
    pop: (v, p) => tone('sine', 900, 250, 0.07, 0.6 * v, 0, p),
    blip: (v, p) => tone('square', 880, 880, 0.05, 0.28 * v, 0, p),
    coin: (v, p) => { tone('square', 988, 988, 0.07, 0.35 * v, 0, p); tone('square', 1319, 1319, 0.3, 0.35 * v, 0.07, p); },
    creak: (v, p) => { tone('sawtooth', 120, 190, 0.35, 0.18 * v, 0, p); tone('sawtooth', 190, 130, 0.3, 0.16 * v, 0.2, p); },
  };
  // loops: build a sustained graph into `out`, return nodes to stop. Anything unknown gets a quiet blip loop.
  const L = {
    beam(out, a) { // humming sawtooth with fast wobble
      const o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), g = a.createGain();
      o.type = 'sawtooth'; o.frequency.value = 110; l.frequency.value = 22; lg.gain.value = 18;
      l.connect(lg); lg.connect(o.frequency); g.gain.value = 0.3; o.connect(g); g.connect(out); o.start(); l.start(); return [o, l];
    },
    aura(out, a) { // low rumble + shimmer
      const o = a.createOscillator(), o2 = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), g = a.createGain();
      o.type = 'triangle'; o.frequency.value = 70; o2.type = 'square'; o2.frequency.value = 71.5; l.frequency.value = 7; lg.gain.value = 0.12;
      g.gain.value = 0.25; l.connect(lg); lg.connect(g.gain); o.connect(g); o2.connect(g); g.connect(out); o.start(); o2.start(); l.start(); return [o, o2, l];
    },
    wave(out, a) { // surf: slow filtered-noise swell
      const s = a.createBufferSource(), f = a.createBiquadFilter(), l = a.createOscillator(), lg = a.createGain(), g = a.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 900; l.frequency.value = 0.4; lg.gain.value = 600;
      l.connect(lg); lg.connect(f.frequency); g.gain.value = 0.5; s.connect(f); f.connect(g); g.connect(out); s.start(); l.start(); return [s, l];
    },
  };

  SM.sfx = (name, opts) => {
    try {
      if (SM.muted || !S[name]) return;
      const now = performance.now(), gap = name === 'type' ? 25 : 40;
      if (now - (last[name] || -1e9) < gap) return;
      last[name] = now;
      if (!ctx()) return;
      const o = opts || {}, v = o.vol == null ? 1 : o.vol;
      let p = o.pitch == null ? 1 : o.pitch; if (name === 'type') p *= 0.95 + Math.random() * 0.1;
      S[name](v, p);
    } catch (e) { /* sound must never break animation */ }
  };

  SM.sfxLoop = (name, opts) => {
    const none = { stop() {} };
    try {
      if (SM.muted || !ctx()) return none;
      const v = (opts && opts.vol != null) ? opts.vol : 1, out = ac.createGain(), t = ac.currentTime;
      out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(v, t + 0.12); out.connect(master);
      let nodes = [], timer = 0;
      if (L[name]) nodes = L[name](out, ac);
      else if (S[name]) { const go = () => { if (!SM.muted) tone('square', 440, 440, 0.04, 0.12 * v, 0, 1, out); }; go(); timer = setInterval(go, 220); }
      else return none;
      let done = false;
      return { stop() {
        if (done) return; done = true;
        try {
          clearInterval(timer);
          const n = ac.currentTime; out.gain.cancelScheduledValues(n); out.gain.setValueAtTime(out.gain.value, n); out.gain.linearRampToValueAtTime(0.0001, n + 0.2);
          nodes.forEach(x => x.stop(n + 0.25)); setTimeout(() => { try { out.disconnect(); } catch (e) {} }, 400);
        } catch (e) {}
      } };
    } catch (e) { return none; }
  };
})();
