// Routes OS events and menu commands to actions. Core-owned.
(() => {
  const r = SM.sys.resize;
  const sameSize = (a, b) => Math.abs(a.width - b.width) < 4 && Math.abs(a.height - b.height) < 4;
  let lastSurf = -1e9;
  SM.bridge.onSys((ev) => {
    SM.emit(ev.t, ev);
    if (SM.isModal()) { if (ev.t === 'power') SM.sys.ac = ev.ac; return; } // games aren't interrupted
    if (ev.t === 'minimize' || ev.t === 'close') SM.run(ev.t === 'minimize' && SM.hasAction('jetpack') ? 'jetpack' : 'dunk', { rect: ev.rect, title: ev.title || '', kind: ev.t });
    else if (ev.t === 'weather') SM.run('weather', ev);
    else if (ev.t === 'movesize_start') Object.assign(r, { active: true, hwnd: ev.hwnd, startRect: ev.rect, rect: ev.rect });
    else if (ev.t === 'movesize') {
      if (!r.active || ev.hwnd !== r.hwnd) return;
      r.rect = ev.rect;
      if (!sameSize(ev.rect, r.startRect) && SM.current() !== 'magneto') SM.run('magneto', {});
    } else if (ev.t === 'movesize_end') r.active = false;
    else if (ev.t === 'power') {
      const was = SM.sys.ac; SM.sys.ac = ev.ac;
      if (was === false && ev.ac === true) SM.run('saiyan', {});
      else if (was === true && ev.ac === false) SM.run('oldage', {});
    }
    else if (ev.t === 'key') { if (!SM.current()) SM.run('typing', {}); }
    else if (ev.t === 'foreground' && ev.exe === 'chrome' && SM.time - lastSurf > 20) { lastSurf = SM.time; SM.run('surf', {}); } // 20 s cooldown
  });
  SM.bridge.onCmd((cmd) => {
    if (cmd === 'escape') { if (SM.isModal()) SM.stop(); return; }
    if (cmd === 'mute') { SM.muted = !SM.muted; SM.say(SM.muted ? 'shh...' : 'beep boop!', 1200); return; }
    const [kind, name] = cmd.split(':');
    if (kind === 'run') SM.run(name, {});
    else if (kind === 'test') SM.runTest(name);
  });
  if (!SM.testMode) setTimeout(() => SM.say('hi! :)', 2000), 600);
})();
