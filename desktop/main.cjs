// Desktop shell: runs BLEEDOUT in its own window as a native app (Linux / Windows).
// Game files are served over a private app:// scheme so ES modules load exactly as on the web.
const { app, BrowserWindow, protocol, net, Menu, ipcMain, dialog, shell, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: 'music', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

const ROOT = path.join(__dirname, '..');

// Linux on a Wayland desktop: run through XWayland (X11), not as a native Wayland window. Native
// Wayland Chromium doesn't hold the pointer for the page's mouse lock on every compositor (it slides to
// the edge of the screen and the view stops turning that way); the X11 path grabs it and keeps
// re-centring it. The switch has to be on the command line, so the app restarts itself once with it.
// (BLEEDOUT_WAYLAND=1 keeps the native window.)
const OZ = process.argv.find((a) => a.startsWith('--ozone-platform='));
if (process.platform === 'linux' && !OZ && (process.env.WAYLAND_DISPLAY || process.env.XDG_SESSION_TYPE === 'wayland') && !process.env.BLEEDOUT_WAYLAND) {
  app.relaunch({ args: [...process.argv.slice(1), '--ozone-platform=x11'] });
  app.exit(0);
}

// what the log should say about the display system
ipcMain.handle('sys:info', () => ({
  platform: process.platform,
  session: process.env.XDG_SESSION_TYPE || '?',
  desktop: process.env.XDG_CURRENT_DESKTOP || '?',
  wayland: !!process.env.WAYLAND_DISPLAY,
  ozone: OZ ? OZ.split('=')[1] : (app.commandLine.getSwitchValue('ozone-platform') || 'default'),
}));

// ---- mouse lock watchdog. While the page holds the pointer lock, watch where the real (hidden) OS
// pointer is. Chromium is supposed to keep it in the middle of the window; where it can't (XWayland and
// the like) it creeps to an edge of the screen and sticks there, and the mouse stops reporting motion
// that way. When it reaches an edge the page lets go of the lock and takes it again, which puts the
// pointer back in the middle.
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


// ---- music: the player picks a folder; we scan it (subfolders too) for audio and serve only those files
const AUDIO_EXT = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.opus']);
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const loadSettings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } };
const saveSettings = (s) => { try { fs.mkdirSync(path.dirname(settingsFile()), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); } catch {} };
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
  const win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 960, minHeight: 540,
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
    // CORS header so the page can route it through Web Audio (room reverb)
    return net.fetch(pathToFileURL(file).toString(), { headers: req.headers }).then((r) => {
      const h = new Headers(r.headers); h.set('Access-Control-Allow-Origin', '*');
      return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
    });
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => app.quit());
