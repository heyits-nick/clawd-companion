const { app, BrowserWindow, screen, ipcMain, Tray, Menu, nativeImage, globalShortcut, shell, powerMonitor } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const arg = (k) => { const a = process.argv.find(s => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // arcade sounds without a click first
const TEST = arg('test'); // dev: render an action offscreen to PNGs, see CONTRACT.md
const PORT = 47321; // the clawd-bridge mod POSTs Claude events here
const WIN = process.platform === 'win32', MAC = process.platform === 'darwin'; // the window watcher (helper/) is Windows-only
let win, tray, helper, info, bounds;

// ---------- settings (persisted in userData/settings.json) ----------
const DEFAULTS = { size: 'M', mode: 'roam', chill: true, quotaAlertFrom: 80, threadOpen: 'app', sound: true, showKeys: true, home: null };
let settingsFile, settings = { ...DEFAULTS };
function loadSettings() {
  settingsFile = path.join(app.getPath('userData'), 'settings.json');
  try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile, 'utf8')) }; } catch { settings = { ...DEFAULTS }; }
}
function saveSettings(patch) {
  Object.assign(settings, patch);
  try { fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2)); } catch (e) { console.log('settings save failed', e.message); }
}
function setSetting(k, v) { saveSettings({ [k]: v }); send('settings', { [k]: v }); if (tray) tray.setContextMenu(Menu.buildFromTemplate(menuItems())); }

function overlay() {
  const d = screen.getPrimaryDisplay(); // shortcut: primary monitor only, add one overlay per display if needed
  bounds = MAC ? d.workArea : d.bounds; // macOS keeps windows below the menu bar, so cover just the work area there
  const wa = d.workArea;
  info = { width: bounds.width, height: bounds.height - 1, workArea: { x: wa.x - bounds.x, y: wa.y - bounds.y, width: wa.width, height: wa.height }, test: null, settings };
  win = new BrowserWindow({
    x: bounds.x, y: bounds.y, width: info.width, height: info.height, // -1px so Windows doesn't treat it as fullscreen
    transparent: true, frame: false, resizable: false, movable: false, skipTaskbar: true, focusable: false,
    hasShadow: false, show: false, alwaysOnTop: true, backgroundColor: '#00000000',
    acceptFirstMouse: true, // macOS: the overlay is never active, so without this every first click would be swallowed
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  if (MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true }); // every Space and over full-screen apps; also hides the Dock icon
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.once('did-finish-load', () => { pageReady = true; for (const [ch, d] of early.splice(0)) win.webContents.send(ch, d); });
  win.loadFile(path.join(__dirname, 'renderer/index.html'));
  win.once('ready-to-show', () => { win.showInactive(); setInterval(raise, 2000); });
  win.webContents.on('console-message', (e) => { if (/error|warn/i.test(String(e.level))) console.log('[renderer]', e.message); });
}

// Windows 11 lets normal windows (File Explorer, browsers) slide above a topmost one when they activate,
// so re-raise the overlay on every app switch and every 2 s. moveTop never takes focus.
let menuOpen = false; // our own popup menus stay above the critter while open
function raise() { if (win && !win.isDestroyed() && !menuOpen) { win.setAlwaysOnTop(true, 'screen-saver'); win.moveTop(); } }
function popup(menu) { menuOpen = true; menu.popup({ window: win, callback: () => { menuOpen = false; } }); }

// Events that arrive before the page has loaded wait here, so nothing from Claude is lost at startup.
let pageReady = false; const early = [];
function send(ch, d) {
  if (!win || win.isDestroyed()) return;
  if (!pageReady) { if (early.length < 50) early.push([ch, d]); return; }
  win.webContents.send(ch, d);
}

const radio = (label, k, v) => ({ label, type: 'radio', checked: settings[k] === v, click: () => setSetting(k, v) });
const tests = ['dunk', 'jetpack', 'magneto', 'saiyan', 'oldage', 'surf', 'typing', 'angry', 'thinking', 'working', 'notify', 'compact', 'quota', 'quotawall', 'energy', 'chill'];
const menuItems = () => [
  { label: "What's the weather?", click: () => weather() },
  { label: 'Play Hoops', click: () => send('cmd', 'run:hoops') },
  { label: 'Play Air Hockey', click: () => send('cmd', 'run:airhockey') },
  { type: 'separator' },
  { label: 'Size', submenu: [radio('Small', 'size', 'S'), radio('Medium', 'size', 'M'), radio('Large', 'size', 'L')] },
  { label: 'Movement', submenu: [radio('Roam around the screen', 'mode', 'roam'), radio('Stay where I put it', 'mode', 'stay')] },
  { label: 'Chill animations when idle', type: 'checkbox', checked: settings.chill, click: (m) => setSetting('chill', m.checked) },
  { label: 'Quota alerts from', submenu: [50, 60, 70, 75, 80, 85, 90, 95].map(p => radio(`${p}% (then every 5%)`, 'quotaAlertFrom', p)) },
  { label: 'Open Claude threads in', submenu: [radio('Claude app', 'threadOpen', 'app'), radio('Terminal', 'threadOpen', 'terminal')] },
  { label: 'Sound', type: 'checkbox', checked: settings.sound, click: (m) => setSetting('sound', m.checked) },
  { label: 'Show the keys I type', type: 'checkbox', checked: settings.showKeys, click: (m) => setSetting('showKeys', m.checked) },
  { label: 'Test animations', submenu: tests.map(n => ({ label: n, click: () => send('cmd', 'test:' + n) })) },
  { type: 'separator' },
  { label: 'Quit', click: () => app.quit() }
];

async function weather() { // San Francisco, per the user
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=37.7749&longitude=-122.4194&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&temperature_unit=fahrenheit&wind_speed_unit=mph');
    const c = (await r.json()).current;
    send('sys', { t: 'weather', city: 'San Francisco', tempF: Math.round(c.temperature_2m), humidity: Math.round(c.relative_humidity_2m), windMph: Math.round(c.wind_speed_10m), code: c.weather_code });
  } catch (e) { send('sys', { t: 'weather', error: String(e.message || e) }); }
}

// ---------- Claude: links, recent Code sessions, opening a thread ----------
const CLAUDE_LINK = /^claude:\/\/(claude\.ai|code|cowork|resume)(\/|\?|$)/;
function openClaude(url) { if (CLAUDE_LINK.test(url)) shell.openExternal(url); }

// Recent Claude Code sessions from local transcripts (~/.claude/projects/<project>/<session-id>.jsonl).
function recentSessions(limit = 12) {
  const root = path.join(os.homedir(), '.claude', 'projects');
  const files = [];
  try {
    for (const proj of fs.readdirSync(root)) {
      const dir = path.join(root, proj);
      let names; try { names = fs.readdirSync(dir); } catch { continue; }
      for (const n of names) if (n.endsWith('.jsonl')) { const f = path.join(dir, n); try { const st = fs.statSync(f); if (st.size > 1024) files.push({ f, id: n.slice(0, -6), mtime: st.mtimeMs }); } catch {} }
    }
  } catch { return []; }
  files.sort((a, b) => b.mtime - a.mtime);
  return files.slice(0, limit).map(({ f, id, mtime }) => {
    let title = '', cwd = '';
    try { // read only the head of the file
      const fd = fs.openSync(f, 'r'), buf = Buffer.alloc(256 * 1024), n = fs.readSync(fd, buf, 0, buf.length, 0); fs.closeSync(fd);
      for (const line of buf.slice(0, n).toString('utf8').split('\n')) {
        let j; try { j = JSON.parse(line); } catch { continue; }
        if (!cwd && j.cwd) cwd = j.cwd;
        if (j.type === 'summary' && j.summary) title = j.summary;
        if (!title && j.type === 'user' && j.message) {
          const c = j.message.content, text = typeof c === 'string' ? c : Array.isArray(c) ? (c.find(x => x.type === 'text') || {}).text : '';
          if (text && !text.startsWith('<')) title = text;
        }
        if (title && cwd) break;
      }
    } catch {}
    return { id, cwd, name: (title || id).replace(/\s+/g, ' ').slice(0, 48), mtime };
  });
}
const ago = (ms) => { const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`; };

function openThread(s) {
  if (!s || !/^[0-9a-f-]{8,64}$/i.test(String(s.id || ''))) return openClaude('claude://claude.ai/new');
  const cwd = s.cwd && fs.existsSync(s.cwd) ? s.cwd : os.homedir();
  if (settings.threadOpen === 'terminal' && WIN) {
    // id is validated hex/dashes above, so it is safe on the command line
    const p = spawn('cmd.exe', ['/c', 'start', '', 'cmd', '/k', `claude --resume ${s.id}`], { cwd, detached: true, stdio: 'ignore', windowsHide: true });
    p.on('error', (e) => console.log('terminal open failed', e.message)); p.unref();
  } else if (settings.threadOpen === 'terminal' && MAC) {
    // Terminal runs a .command file in a new window; only the folder needs quoting (the id is validated above)
    const f = path.join(os.tmpdir(), `clawd-resume-${s.id}.command`);
    try { fs.writeFileSync(f, `#!/bin/sh\ncd ${shq(cwd)} && claude --resume ${s.id}\n`, { mode: 0o755 }); fs.chmodSync(f, 0o755); } catch (e) { return console.log('terminal open failed', e.message); }
    const p = spawn('open', ['-a', 'Terminal', f], { detached: true, stdio: 'ignore' });
    p.on('error', (e) => console.log('terminal open failed', e.message)); p.unref();
  } else openAppSession(s);
}
const shq = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`; // POSIX single-quote a value for sh
// claude://resume?session=<uuid> is the app's own (undocumented) route that opens a CLI/Code session in its Code tab.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function openAppSession(s) { openClaude(UUID.test(s.id) ? 'claude://resume?session=' + s.id : 'claude://code/new'); }

// Voice: Claude has no link or hotkey that starts voice mode from outside the app, so open a new chat and
// start its own dictation (Ctrl+D). The watcher sends the keys only if Claude is the foreground app at that moment.
let fgExe = '';
function voice() {
  openClaude('claude://claude.ai/new');
  if (!helper) return send('sys', { t: 'say', text: 'Click the mic in Claude 🎙' }); // no watcher (Mac) to press the dictation key
  const t0 = Date.now(); let seen = 0;
  const iv = setInterval(() => {
    const now = Date.now();
    if (fgExe === 'claude' && !seen) seen = now;
    if (seen && now - seen >= 900 && now - t0 >= 1500) { clearInterval(iv); helper.stdin.write('dictate\n'); }
    else if (now - t0 > 8000) { clearInterval(iv); send('sys', { t: 'say', text: 'Click the mic in Claude 🎙' }); }
  }, 100);
}

function threadsMenu() {
  const list = recentSessions();
  return Menu.buildFromTemplate([
    { label: 'Recent Claude Code sessions', enabled: false },
    ...(list.length ? list.map(s => ({ label: `${s.name}   ·   ${path.basename(s.cwd || '') || '?'} · ${ago(s.mtime)}`, click: () => openThread(s) })) : [{ label: '(none found)', enabled: false }]),
    { type: 'separator' },
    { label: 'Claude chats → open the Claude app', click: () => openClaude('claude://claude.ai/new') },
    { type: 'separator' },
    { label: 'Open threads in', submenu: [radio('Claude app', 'threadOpen', 'app'), radio('Terminal', 'threadOpen', 'terminal')] },
  ]);
}

// ---------- local event server for the clawd-bridge mod ----------
function startServer() {
  const srv = http.createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/event') { res.writeHead(404); return res.end(); }
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 65536) req.destroy(); });
    req.on('end', () => {
      try { const ev = JSON.parse(body); if (ev && typeof ev.t === 'string') send('sys', { t: 'claude', ev }); } catch {}
      res.writeHead(204); res.end();
    });
  });
  srv.on('error', (e) => console.log('event server:', e.message));
  srv.listen(PORT, '127.0.0.1'); // loopback only
}

function startHelper() {
  const exe = path.join(__dirname, 'helper', 'winwatch.exe');
  if (!fs.existsSync(exe)) return console.log('helper missing:', exe);
  helper = spawn(exe, [String(process.pid)], { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
  let buf = '';
  helper.stdout.setEncoding('utf8'); // keeps a typed letter like é whole when it straddles two chunks
  helper.stdout.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.t === 'foreground') { fgExe = ev.exe; raise(); }
      if (ev.t === 'key' && !settings.showKeys) delete ev.ch;
      if (ev.t === 'dictate') { send('sys', { t: 'say', text: ev.ok ? 'Listening… 🎙' : 'Click the mic in Claude 🎙' }); continue; }
      if (ev.rect) { // physical px -> overlay-local DIP
        const r = screen.screenToDipRect(null, { x: ev.rect[0], y: ev.rect[1], width: ev.rect[2] - ev.rect[0], height: ev.rect[3] - ev.rect[1] });
        ev.rect = { x: r.x - bounds.x, y: r.y - bounds.y, width: r.width, height: r.height };
      }
      send('sys', ev);
    }
  });
  helper.on('exit', (c) => console.log('helper exited', c));
}
// Off Windows there is no watcher, but Electron's own power events still drive the charger animations.
function watchPower() {
  const ac = (on) => send('sys', { t: 'power', ac: on });
  ac(!powerMonitor.isOnBatteryPower());
  powerMonitor.on('on-ac', () => ac(true));
  powerMonitor.on('on-battery', () => ac(false));
}

ipcMain.on('info', (e) => { e.returnValue = info; });
ipcMain.on('capture', (e, on, modal) => {
  if (!win) return;
  win.setIgnoreMouseEvents(!on, { forward: true });
  if (on && modal) { if (!globalShortcut.isRegistered('Escape')) globalShortcut.register('Escape', () => send('cmd', 'escape')); }
  else globalShortcut.unregister('Escape');
});
ipcMain.on('menu', () => { if (win) popup(Menu.buildFromTemplate(menuItems())); });
ipcMain.on('saveSettings', (e, patch) => { if (patch && typeof patch === 'object') saveSettings(patch); });
ipcMain.on('button', (e, which) => {
  if (which === 'new') openClaude('claude://claude.ai/new');
  else if (which === 'voice') voice();
  else if (which === 'threads' && win) popup(threadsMenu());
});
ipcMain.on('openThread', (e, s) => openThread(s));

function trayIcon() {
  const s = 16, b = Buffer.alloc(s * s * 4);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const i = (y * s + x) * 4, body = y >= 3 && y <= 12 && x >= 1 && x <= 14, eye = (y >= 5 && y <= 7) && (x === 5 || x === 10);
    if (body) { b[i] = eye ? 30 : 0x57; b[i + 1] = eye ? 30 : 0x77; b[i + 2] = eye ? 30 : 0xD9; b[i + 3] = 255; }
  }
  return nativeImage.createFromBitmap(b, { width: s, height: s });
}

async function runTest() {
  info = { width: 1280, height: 720, workArea: { x: 0, y: 0, width: 1280, height: 672 }, test: TEST };
  win = new BrowserWindow({ width: 1280, height: 720, show: false, webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.webContents.on('console-message', (e) => console.log('[renderer]', e.message));
  await win.loadFile(path.join(__dirname, 'renderer/index.html'));
  const times = (arg('times') || '0.5,1,1.5,2,3').split(',').map(Number);
  const out = path.resolve(arg('out') || path.join(__dirname, 'shots'));
  fs.mkdirSync(out, { recursive: true });
  try {
    await win.webContents.executeJavaScript(`SM.test(${JSON.stringify(TEST)}, ${arg('params') || 'null'})`);
    for (const t of times) {
      const url = await win.webContents.executeJavaScript(`SM.stepTo(${t})`);
      const f = path.join(out, `${TEST}-${t}.png`);
      fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
      console.log('wrote', f);
    }
  } catch (e) { console.log('TEST ERROR', e.message); }
  app.exit(0);
}

app.whenReady().then(() => {
  if (TEST) return runTest();
  if (!app.requestSingleInstanceLock()) return app.quit();
  loadSettings();
  overlay();
  tray = new Tray(trayIcon());
  tray.setToolTip('Clawd Companion');
  tray.setContextMenu(Menu.buildFromTemplate(menuItems()));
  if (WIN) startHelper(); else watchPower();
  startServer();
});
app.on('will-quit', () => { globalShortcut.unregisterAll(); if (helper) helper.kill(); });
app.on('window-all-closed', () => app.quit());
