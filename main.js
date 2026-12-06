const { app, BrowserWindow, screen, ipcMain, Tray, Menu, nativeImage, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const arg = (k) => { const a = process.argv.find(s => s.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null; };
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // arcade sounds without a click first
const TEST = arg('test'); // dev: render an action offscreen to PNGs, see CONTRACT.md
let win, tray, helper, info, bounds;

function overlay() {
  const d = screen.getPrimaryDisplay(); // shortcut: primary monitor only, add one overlay per display if needed
  bounds = d.bounds;
  const wa = d.workArea;
  info = { width: bounds.width, height: bounds.height - 1, workArea: { x: wa.x - bounds.x, y: wa.y - bounds.y, width: wa.width, height: wa.height }, test: null };
  win = new BrowserWindow({
    x: bounds.x, y: bounds.y, width: info.width, height: info.height, // -1px so Windows doesn't treat it as fullscreen
    transparent: true, frame: false, resizable: false, movable: false, skipTaskbar: true, focusable: false,
    hasShadow: false, show: false, alwaysOnTop: true, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'renderer/index.html'));
  win.once('ready-to-show', () => win.showInactive());
  win.webContents.on('console-message', (e) => { if (/error|warn/i.test(String(e.level))) console.log('[renderer]', e.message); });
}

function send(ch, d) { if (win && !win.isDestroyed()) win.webContents.send(ch, d); }

const menuItems = () => [
  { label: "What's the weather?", click: () => weather() },
  { label: 'Play Hoops', click: () => send('cmd', 'run:hoops') },
  { label: 'Play Air Hockey', click: () => send('cmd', 'run:airhockey') },
  { type: 'separator' },
  { label: 'Test: Dunk (minimize)', click: () => send('cmd', 'test:dunk') },
  { label: 'Test: Magneto (resize)', click: () => send('cmd', 'test:magneto') },
  { label: 'Test: Super Saiyan (charger)', click: () => send('cmd', 'test:saiyan') },
  { label: 'Test: Old age (unplug)', click: () => send('cmd', 'test:oldage') },
  { label: 'Test: Surfing (Chrome)', click: () => send('cmd', 'test:surf') },
  { label: 'Test: Typing', click: () => send('cmd', 'test:typing') },
  { type: 'separator' },
  { label: 'Sound on/off', click: () => send('cmd', 'mute') },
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

function startHelper() {
  const exe = path.join(__dirname, 'helper', 'winwatch.exe');
  if (!fs.existsSync(exe)) return console.log('helper missing:', exe);
  helper = spawn(exe, [String(process.pid)], { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true });
  let buf = '';
  helper.stdout.on('data', (chunk) => {
    buf += chunk.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let ev; try { ev = JSON.parse(line); } catch { continue; }
      if (ev.rect) { // physical px -> overlay-local DIP
        const r = screen.screenToDipRect(null, { x: ev.rect[0], y: ev.rect[1], width: ev.rect[2] - ev.rect[0], height: ev.rect[3] - ev.rect[1] });
        ev.rect = { x: r.x - bounds.x, y: r.y - bounds.y, width: r.width, height: r.height };
      }
      send('sys', ev);
    }
  });
  helper.on('exit', (c) => console.log('helper exited', c));
}

ipcMain.on('info', (e) => { e.returnValue = info; });
ipcMain.on('capture', (e, on, modal) => {
  if (!win) return;
  win.setIgnoreMouseEvents(!on, { forward: true });
  if (on && modal) { if (!globalShortcut.isRegistered('Escape')) globalShortcut.register('Escape', () => send('cmd', 'escape')); }
  else globalShortcut.unregister('Escape');
});
ipcMain.on('menu', () => { if (win) Menu.buildFromTemplate(menuItems()).popup({ window: win }); });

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
  overlay();
  tray = new Tray(trayIcon());
  tray.setToolTip('Screen Mate');
  tray.setContextMenu(Menu.buildFromTemplate(menuItems()));
  startHelper();
});
app.on('will-quit', () => { globalShortcut.unregisterAll(); if (helper) helper.kill(); });
app.on('window-all-closed', () => app.quit());
