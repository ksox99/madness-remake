// Desktop shell: runs BLEEDOUT in its own window as a native app (Linux / Windows).
// Game files are served over a private app:// scheme so ES modules load exactly as on the web.
const { app, BrowserWindow, protocol, net, Menu, ipcMain, dialog, shell, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { Readable } = require('node:stream');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: 'music', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

const ROOT = path.join(__dirname, '..');

// Linux on a Wayland desktop: a native Wayland window (the compositor holds the pointer for the
// page's mouse lock and reports raw motion). Forcing XWayland instead broke rendering on NVIDIA.
const OZ = process.argv.find((a) => a.startsWith('--ozone-platform='));
if (process.platform === 'linux' && !OZ) app.commandLine.appendSwitch('ozone-platform-hint', 'auto');

// what the log should say about the display system
ipcMain.handle('sys:info', () => ({
  platform: process.platform,
  session: process.env.XDG_SESSION_TYPE || '?',
  desktop: process.env.XDG_CURRENT_DESKTOP || '?',
  wayland: !!process.env.WAYLAND_DISPLAY,
  ozone: OZ ? OZ.split('=')[1] : (app.commandLine.getSwitchValue('ozone-platform') || app.commandLine.getSwitchValue('ozone-platform-hint') || 'default'),
}));

// ---- mouse lock watchdog. While the page holds the pointer lock, watch where the real (hidden) OS
// pointer is. Chromium is supposed to keep it in the middle of the window; where it can't (XWayland and
// the like) it creeps to an edge of the screen and sticks there, and the mouse stops reporting motion
// that way. When it reaches an edge the page lets go of the lock and takes it again, which puts the
// pointer back in the middle.
const uiOpen = new Map();   // webContents id -> a menu is open
ipcMain.on('ui:open', (e, on) => uiOpen.set(e.sender.id, !!on));
const watch = new Map();   // webContents id -> interval
ipcMain.on('cursor:lock', (e, on) => {
  const wc = e.sender, id = wc.id, win = BrowserWindow.fromWebContents(wc);
  clearInterval(watch.get(id)); watch.delete(id);
  if (!on || !win) return;
  // a native Wayland window can't see where the pointer is (it reads as the window's corner): no watchdog
  if (process.platform === 'linux' && (OZ ? OZ.endsWith('=wayland') : !!process.env.WAYLAND_DISPLAY)) return;
  let last = null, busy = false, lastFix = 0, fixes = [];
  watch.set(id, setInterval(async () => {
    if (busy || wc.isDestroyed() || win.isDestroyed() || !win.isFocused()) return;
    const p = screen.getCursorScreenPoint(), b = win.getContentBounds(), m = 3;
    const moved = !last || last.x !== p.x || last.y !== p.y; last = p;
    const edge = p.x <= b.x + m || p.y <= b.y + m || p.x >= b.x + b.width - 1 - m || p.y >= b.y + b.height - 1 - m;
    if (!edge || !moved || Date.now() - lastFix < 300) return;
    // a pointer that sits at the edge again straight after being re-centred isn't being held at all:
    // give up for this lock rather than flick the lock on and off
    fixes = fixes.filter((t) => Date.now() - t < 3000);
    if (fixes.length >= 4) { clearInterval(watch.get(id)); watch.delete(id); wc.executeJavaScript('window.game?.logEvent("watchdog gave up: pointer keeps pinning")').catch(() => {}); return; }
    busy = true; lastFix = Date.now(); fixes.push(lastFix);
    try {
      const freed = await wc.executeJavaScript(`window.__bleedoutUnlock ? window.__bleedoutUnlock(${p.x - b.x}, ${p.y - b.y}) : false`, true);
      if (freed) await wc.executeJavaScript('window.__bleedoutRelock && window.__bleedoutRelock()', true);
    } catch {}
    busy = false;
  }, 20));
});


// the page wants the mouse back without a click of its own (the inventory or a talk just shut): ask for
// the lock on its behalf, as if from a user gesture, so Chromium doesn't refuse it
ipcMain.on('cursor:relock', (e) => { const wc = e.sender; if (!wc.isDestroyed()) wc.executeJavaScript('window.__bleedoutRelock && window.__bleedoutRelock()', true).catch(() => {}); });

// ---- music: the player picks a folder; we scan it (subfolders too) for audio and serve only those files
const AUDIO_EXT = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.opus']);
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const loadSettings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } };
const saveSettings = (s) => { try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); } catch {} };
// vsync off (the options menu; takes effect on the next launch): no frame-rate cap from the compositor
if (loadSettings().vsync === false) { app.commandLine.appendSwitch('disable-gpu-vsync'); app.commandLine.appendSwitch('disable-frame-rate-limit'); }
ipcMain.on('app:vsync', (e, on) => saveSettings({ ...loadSettings(), vsync: !!on }));
let tracks = [];   // absolute paths from the last scan; music://track/<i> serves tracks[i]

function scanFolder(dir) {
  const found = [];
  const walk = (d, depth) => {
    if (depth > 8 || found.length >= 5000) return;
    let entries; try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.name.startsWith('.')) continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full, depth + 1);
      else if (e.isFile() && AUDIO_EXT.has(path.extname(e.name).toLowerCase())) found.push(full);
    }
  };
  walk(dir, 0);
  return found.sort((a, b) => a.localeCompare(b));
}
function scanResult() {
  const dir = loadSettings().musicDir;
  if (!dir || !fs.existsSync(dir)) { tracks = []; return { folder: dir || null, missing: !!dir, tracks: [] }; }
  tracks = scanFolder(dir);
  return { folder: dir, tracks: tracks.map((f, i) => ({ name: path.basename(f, path.extname(f)), url: `music://track/${i}` })) };
}
ipcMain.handle('music:scan', () => scanResult());
// fullscreen is a borderless window over the whole screen; the choice is remembered for next launch
const setFull = (w, on) => { w.setFullScreen(on); saveSettings({ ...loadSettings(), fullscreen: on }); };
ipcMain.on('app:quit', () => app.quit());
ipcMain.handle('win:fullscreen', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) setFull(w, !w.isFullScreen()); return w?.isFullScreen(); });
ipcMain.handle('log:save', (e, name, text) => {
  const safe = String(name).replace(/[^\w.-]/g, '_').slice(0, 80) || 'bleedout-log.txt';
  let dir = app.getPath('downloads');
  try { fs.mkdirSync(dir, { recursive: true }); } catch { dir = app.getPath('userData'); }
  const file = path.join(dir, safe.endsWith('.txt') ? safe : safe + '.txt');
  fs.writeFileSync(file, String(text).slice(0, 4e6));
  shell.showItemInFolder(file);
  return file;
});
ipcMain.handle('music:pick', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, { title: 'Choose a music folder', properties: ['openDirectory'], defaultPath: loadSettings().musicDir || app.getPath('music') });
  if (r.canceled || !r.filePaths[0]) return null;
  saveSettings({ ...loadSettings(), musicDir: r.filePaths[0] });
  return scanResult();
});

function createWindow() {
  // open on the primary monitor (left alone, the window manager may pick another one)
  const wa = screen.getPrimaryDisplay().workArea;
  const W = Math.min(1600, wa.width), H = Math.min(900, wa.height);
  const win = new BrowserWindow({
    x: wa.x + Math.round((wa.width - W) / 2), y: wa.y + Math.round((wa.height - H) / 2),
    width: W, height: H, minWidth: 960, minHeight: 540,
    backgroundColor: '#07080a',
    fullscreen: !!loadSettings().fullscreen,
    title: 'BLEEDOUT',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false, preload: path.join(__dirname, 'preload.cjs') },
  });
  win.once('ready-to-show', () => win.show());
  // F11 toggles fullscreen; the game itself owns Esc (pause)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { setFull(win, !win.isFullScreen()); e.preventDefault(); }
    // (Esc with a menu open: kept from Chromium, which would refuse the mouse lock for a second after it,
    // and handed to the page itself, so closing the inventory gives the mouse straight back)
    if (input.key === 'Escape' && uiOpen.get(win.webContents.id)) { e.preventDefault(); if (input.type === 'keyDown') win.webContents.send('ui:esc'); }
  });
  win.loadURL('app://game/index.html');
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname)));
    if (!file.startsWith(ROOT)) return new Response('not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  protocol.handle('music', (req) => {
    const m = /^\/(\d+)$/.exec(new URL(req.url).pathname);
    const file = m && tracks[+m[1]];
    if (!file) return new Response('not found', { status: 404 });
    // served in ranges, so the radio can join a song partway in (a plain file fetch can't seek: the
    // song would start over); CORS header so the page can route it through Web Audio
    let size = 0; try { size = fs.statSync(file).size; } catch { return new Response('not found', { status: 404 }); }
    const ext = path.extname(file).toLowerCase(), type = { '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.webm': 'audio/webm' }[ext] || 'application/octet-stream';
    const h = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*' };
    const rg = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
    if (!rg || !size) return new Response(Readable.toWeb(fs.createReadStream(file)), { status: 200, headers: { ...h, 'Content-Length': String(size) } });
    let a = rg[1] === '' ? Math.max(0, size - (+rg[2] || 0)) : +rg[1], b = rg[1] !== '' && rg[2] !== '' ? Math.min(size - 1, +rg[2]) : size - 1;
    if (a >= size || a > b) return new Response(null, { status: 416, headers: { ...h, 'Content-Range': `bytes */${size}` } });
    return new Response(Readable.toWeb(fs.createReadStream(file, { start: a, end: b })), { status: 206, headers: { ...h, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': String(b - a + 1) } });
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => app.quit());
