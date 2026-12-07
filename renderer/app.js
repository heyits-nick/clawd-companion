// Routes OS events, Claude events and menu commands to actions. Core-owned.
(() => {
  const r = SM.sys.resize;
  const S = SM.claude; S.sessions = {}; S.alerted = {}; S.quotaFull = false;
  const sameSize = (a, b) => Math.abs(a.width - b.width) < 4 && Math.abs(a.height - b.height) < 4;
  let lastSurf = -1e9, lastBusy = 0;

  // Priority: a lower-priority trigger never interrupts a higher one; attention items wait in a queue instead.
  const PRIO = { typing: 0, chill: 0, thinking: 1, working: 1, quota: 2, weather: 2, dunk: 2, jetpack: 2, magneto: 2, saiyan: 2, oldage: 2, surf: 2, angry: 2, notify: 3, compact: 3, quotawall: 3, energy: 3 };
  const prio = (n) => (n in PRIO ? PRIO[n] : 2);
  const queue = [];
  let shown = null; // params of the notify card on screen
  function start(name, params) { if (name === 'notify') shown = params; SM.run(name, params); }
  function runIf(name, params, p = prio(name)) {
    if (SM.isModal() || SM.moving()) return false; // queued alerts wait until it settles
    const cur = SM.current();
    if (cur && prio(cur) > p) return false;
    start(name, params); return true;
  }
  function enqueue(name, params) { if (!runIf(name, params)) queue.push({ name, params }); }

  // ---------- Claude (events from the clawd-bridge mod) ----------
  const recent = {};
  const ATTN = new Set(['permission', 'input', 'dialog', 'question']); // cards that wait on the person
  const mine = (n, sid) => n && n.session && n.session.id === sid && ATTN.has(n.kind);
  function notify(kind, session, detail) {
    const key = (ATTN.has(kind) ? 'attn' : kind) + ':' + (session && session.id); // a question also raises "waiting": one card
    if (recent[key] && SM.time - recent[key] < 10) return; // de-dupe bursts
    recent[key] = SM.time;
    enqueue('notify', { kind, session, detail });
  }
  const WAIT = { 'permission prompt': 'permission', 'input needed': 'input', 'dialog open': 'dialog' };
  function quota(limits) {
    for (const l of limits || []) {
      if (l.kind !== 'five_hour' && l.kind !== 'seven_day') continue;
      const prev = S.quota[l.kind] && S.quota[l.kind].pct;
      S.quota[l.kind] = { pct: l.percentUsed, resetsAt: l.resetsAt };
      if (prev >= 90 && l.percentUsed < prev - 20) restored();
      const from = SM.settings.quotaAlertFrom || 80, step = l.percentUsed >= from ? Math.floor((l.percentUsed - from) / 5) : -1;
      const key = l.kind + ':' + (l.resetsAt || '');
      if (step > (S.alerted[key] ?? -1) && l.percentUsed < 100) { S.alerted[key] = step; enqueue('quota', { kind: l.kind, pct: l.percentUsed, resetsAt: l.resetsAt }); }
    }
    applyQuotaLook();
  }
  function applyQuotaLook() {
    const pcts = Object.values(S.quota).map(q => q.pct || 0), max = pcts.length ? Math.max(...pcts) : 0;
    if (SM.setWeak) SM.setWeak(max >= 100 ? 1 : max >= 90 ? (max - 90) / 10 : 0);
    const full = max >= 100;
    if (full !== S.quotaFull) { S.quotaFull = full; if (SM.setWall) SM.setWall(full); }
  }
  function restored() { S.quotaFull = false; if (SM.setWall) SM.setWall(false); enqueue('energy', {}); }

  // A session that vanished while busy (crash, closed window) stops counting after an hour of silence.
  const busyNow = () => Object.values(S.sessions).some(x => x.status === 'busy' && Date.now() - x.at < 3600e3);
  function claude(ev) {
    const s = ev.session || {};
    if (!s.name && s.cwd) s.name = String(s.cwd).split(/[\\/]/).filter(Boolean).pop(); // the mod sends id + cwd; label by folder
    const rec = S.sessions[s.id] = Object.assign(S.sessions[s.id] || {}, s, { at: Date.now() });
    switch (ev.t) {
      case 'turn_start':
        rec.turnStart = SM.time;
        if (S.quotaFull) enqueue('quotawall', { resetsAt: (Object.values(S.quota).find(q => q.pct >= 100) || {}).resetsAt });
        else runIf('thinking', { session: s });
        break;
      case 'tool': if (SM.current() === 'thinking') SM.run('working', {}); break;
      case 'state':
        rec.status = ev.status;
        S.busy = busyNow();
        if (ev.status === 'waiting') notify(WAIT[ev.waitingFor] || 'input', s);
        else { // answered: drop this session's waiting cards, shown or queued
          delete recent['attn:' + s.id];
          for (let i = queue.length - 1; i >= 0; i--) if (queue[i].name === 'notify' && mine(queue[i].params, s.id)) queue.splice(i, 1);
          if (SM.current() === 'notify' && mine(shown, s.id)) SM.stop();
        }
        if (ev.status !== 'busy' && SM.current() === 'thinking') SM.stop();
        break;
      case 'question': notify('question', s); break;
      case 'turn_complete':
        if (ev.reason === 'error') { notify('error', s, ev.error); if (ev.error === 'rate_limit') { S.quota.five_hour = Object.assign(S.quota.five_hour || {}, { pct: 100 }); applyQuotaLook(); } }
        else if (ev.reason === 'refusal') notify('refusal', s);
        else if (ev.reason === 'answer' && (ev.durationMs || (rec.turnStart != null ? (SM.time - rec.turnStart) * 1000 : 0)) > 20000) notify('done', s); // only long turns
        rec.turnStart = null;
        break;
      case 'agent_done': notify('agent_done', s); break;
      case 'compact': enqueue('compact', { session: s }); break;
      case 'measure': quota(ev.rateLimits); break;
    }
  }
  SM.on('open-thread', (session) => SM.bridge.openThread && SM.bridge.openThread(session));

  // ---------- OS events ----------
  SM.bridge.onSys((ev) => {
    SM.emit(ev.t, ev);
    if (ev.t === 'claude') return claude(ev.ev || {});
    if (ev.t === 'say') return SM.say(ev.text, 3000);
    if (SM.isModal()) { if (ev.t === 'power') SM.sys.ac = ev.ac; return; } // games aren't interrupted
    if (ev.t === 'minimize' || ev.t === 'close') runIf(ev.t === 'minimize' && SM.hasAction('jetpack') ? 'jetpack' : 'dunk', { rect: ev.rect, title: ev.title || '', kind: ev.t });
    else if (ev.t === 'weather') runIf('weather', ev, 3);
    else if (ev.t === 'movesize_start') Object.assign(r, { active: true, hwnd: ev.hwnd, startRect: ev.rect, rect: ev.rect });
    else if (ev.t === 'movesize') {
      if (!r.active || ev.hwnd !== r.hwnd) return;
      r.rect = ev.rect;
      if (!sameSize(ev.rect, r.startRect) && SM.current() !== 'magneto') runIf('magneto', {});
    } else if (ev.t === 'movesize_end') r.active = false;
    else if (ev.t === 'power') {
      const was = SM.sys.ac; SM.sys.ac = ev.ac;
      if (was === false && ev.ac === true) runIf('saiyan', {});
      else if (was === true && ev.ac === false) runIf('oldage', {});
    }
    else if (ev.t === 'key') { if (!SM.moving() && (!SM.current() || SM.current() === 'chill')) SM.run('typing', {}); }
    else if (ev.t === 'foreground' && ev.exe === 'chrome' && SM.time - lastSurf > 20) { lastSurf = SM.time; runIf('surf', {}); } // 20 s cooldown
  });

  // ---------- background loop: queued alerts, working, quota resets, chill ----------
  setInterval(() => {
    if (SM.isModal() || SM.testMode || SM.moving()) return;
    const now = Date.now();
    for (const k in S.quota) { // a window whose reset time passed is fresh again
      const q = S.quota[k], at = q.resetsAt && (typeof q.resetsAt === 'number' ? q.resetsAt * 1000 : Date.parse(q.resetsAt));
      if (at && at < now && q.pct > 0) { const was = q.pct; q.pct = 0; if (was >= 90) restored(); applyQuotaLook(); }
    }
    const cur = SM.current();
    if (cur && cur !== 'chill') lastBusy = SM.time;
    S.busy = busyNow();
    if (queue.length && (!cur || prio(cur) < prio(queue[0].name))) { const q = queue.shift(); start(q.name, q.params); return; }
    if (S.busy && (!cur || cur === 'chill')) { SM.run('working', {}); return; }
    if (!cur && SM.settings.chill && SM.time - lastBusy > 20) SM.run('chill', {});
  }, 500);

  SM.bridge.onCmd((cmd) => {
    if (cmd === 'escape') { if (SM.isModal()) SM.stop(); return; }
    const [kind, name] = cmd.split(':');
    if (kind === 'run') SM.run(name, {});
    else if (kind === 'test') SM.runTest(name);
  });
  if (SM.bridge.onSettings) SM.bridge.onSettings((s) => { SM.applySettings(s); if ('sound' in s) SM.muted = !s.sound; });
  SM.muted = SM.settings.sound === false;
  if (!SM.testMode) setTimeout(() => SM.say('hi! :)', 2000), 600);
})();
