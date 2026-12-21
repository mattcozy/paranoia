// Paranoia desktop app. One window. The launcher lets you Host (this computer runs the game and gets a free
// public link through Cloudflare) or Join (someone else's room, by code or invite link). The game itself is the
// same web game everyone else plays in a browser or from their phone's home screen.
const { app, BrowserWindow, ipcMain, shell, dialog, clipboard } = require('electron');
const path = require('path'), fs = require('fs'), net = require('net'), { spawn } = require('child_process');
let CFG = {}; try { CFG = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8')); } catch {}
let win, hosting = null, tunnel = null, tunnelUrl = '', port = 0, inGame = false;

const binDir = app.isPackaged ? path.join(process.resourcesPath, 'bin') : path.join(__dirname, 'bin', `${process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux'}-${process.arch}`);
const cfBin = path.join(binDir, process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
const status = (s, extra = {}) => { if (win && !win.isDestroyed()) win.webContents.send('status', { s, ...extra }); };

function freePort(start = 3000) { return new Promise(ok => { const tryP = p => { const sv = net.createServer(); sv.once('error', () => tryP(p + 1)); sv.once('listening', () => sv.close(() => ok(p))); sv.listen(p, '127.0.0.1'); }; tryP(start); }); }

async function host() {
  if (hosting) return openGame(`http://localhost:${port}/`);
  port = await freePort(3000);
  process.env.PORT = String(port); process.env.PARANOIA_DATA = path.join(app.getPath('userData'), 'data');
  process.env.PARANOIA_PAGES = CFG.pages || ''; process.env.PARANOIA_RELEASES = CFG.releases || ''; process.env.PARANOIA_LOG = '0';
  hosting = require(path.join(__dirname, 'game', 'server.js')) || true;
  status('Making your public link. This usually takes 5–20 seconds…', { busy: true });
  startTunnel();
}
function startTunnel(tries = 0) {
  if (!fs.existsSync(cfBin)) { status('The link tool is missing, so only people on your Wi-Fi can join. Opening the game…', { warn: true }); return setTimeout(() => openGame(`http://localhost:${port}/`), 1800); }
  let url = '', up = false, opened = false;
  tunnel = spawn(cfBin, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${port}`], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const on = d => { const s = String(d); const m = s.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/); if (m && !/api\.trycloudflare/.test(m[0])) url = m[0]; if (/Registered tunnel connection/.test(s)) up = true;
    if (url && up && !opened) { opened = true; tunnelUrl = url; global.paranoiaLink = url; if (global.paranoiaAnnounceAll) global.paranoiaAnnounceAll(); status('Link ready.', { url }); setTimeout(() => openGame(`http://localhost:${port}/`), 700); } };
  tunnel.stdout.on('data', on); tunnel.stderr.on('data', on);
  tunnel.on('exit', () => { tunnel = null; if (!opened && tries < 2) { status('Link didn’t come up. Trying again…', { busy: true }); setTimeout(() => startTunnel(tries + 1), 1500); } else if (!opened) { status('Couldn’t make a public link (is the internet up?). Only people on your Wi-Fi can join. Opening the game…', { warn: true }); setTimeout(() => openGame(`http://localhost:${port}/`), 2200); } });
  setTimeout(() => { if (!opened && tunnel) { tunnel.kill(); } }, 45000);
}
// Join: a room code, a permanent-link invite, or a bare tunnel link all work
function join(input) {
  const t = String(input || '').trim(); let code = '', h = '';
  try { if (/^https?:\/\//i.test(t)) { const u = new URL(t); code = (u.searchParams.get('r') || '').toUpperCase(); h = u.searchParams.get('h') || (/trycloudflare\.com$/.test(u.hostname) ? u.hostname : ''); } else code = t.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); } catch {}
  if (!code && !h) return status('Paste an invite link or type a 4-letter room code.', { warn: true });
  if (CFG.pages) return openGame(`${CFG.pages}?r=${code}${h ? `&h=${h}` : ''}`);
  if (h) return openGame(`https://${h}/?r=${code}`);
  status('This build doesn’t know the permanent link yet, so it needs the full invite link from the host.', { warn: true });
}
function openGame(url) { inGame = true; win.loadURL(url); }
function backToLauncher() { inGame = false; win.loadFile(path.join(__dirname, 'launcher.html')); }

function create() {
  win = new BrowserWindow({ width: 1280, height: 760, minWidth: 900, minHeight: 560, backgroundColor: '#141010', title: 'Paranoia', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  win.setMenuBarVisibility(false); win.loadFile(path.join(__dirname, 'launcher.html'));
  // Browser shortcuts that wreck a game night do nothing here: Ctrl/Cmd+W, reload, zoom. F11 toggles fullscreen.
  win.webContents.on('before-input-event', (e, i) => { if (i.type !== 'keyDown') return; const k = (i.key || '').toLowerCase(), mod = i.control || i.meta;
    if (mod && ['w', 'r', '=', '+', '-', '0', 'p', 's', 'f', 'g', 'u', 'j'].includes(k)) e.preventDefault();
    if (k === 'f5' || (k === 'f12' && app.isPackaged)) e.preventDefault();
    if (k === 'f11') { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); } });
  win.webContents.setVisualZoomLevelLimits(1, 1);
  // closing mid-night asks first (the game asks the browser the same way)
  win.webContents.on('will-prevent-unload', e => { const c = dialog.showMessageBoxSync(win, { type: 'question', buttons: ['Leave', 'Stay'], defaultId: 1, cancelId: 1, title: 'Leave the game?', message: 'Leave the game?', detail: hosting ? 'You’re the host. If you close Paranoia, the room ends for everyone.' : 'You can get back in from the room code.' }); if (c === 0) e.preventDefault(); });
  win.on('close', e => { if (hosting && inGame && !app.quitting) { const c = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['End the room', 'Keep playing'], defaultId: 1, cancelId: 1, message: 'Close Paranoia?', detail: 'You’re hosting. Closing ends the room for everyone.' }); if (c === 1) e.preventDefault(); else app.quitting = true; } });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('did-fail-load', (e, code, desc, url) => { if (inGame && code !== -3) { backToLauncher(); setTimeout(() => status(`Couldn’t open the game (${desc}). If you’re joining, check the room is still open.`, { warn: true }), 400); } });
}

ipcMain.handle('info', () => ({ version: app.getVersion(), pages: CFG.pages, releases: CFG.releases, hosting: !!hosting, url: tunnelUrl, platform: process.platform }));
ipcMain.on('host', () => host());
ipcMain.on('join', (e, v) => join(v));
ipcMain.on('copy', (e, v) => clipboard.writeText(String(v || '')));
ipcMain.on('open', (e, v) => { if (/^https:\/\//.test(v)) shell.openExternal(v); });
ipcMain.on('fullscreen', () => win.setFullScreen(!win.isFullScreen()));
ipcMain.on('launcher', () => backToLauncher());
// The desktop app can grab the mouse as a mini game starts, without waiting for a click.
ipcMain.on('lockMouse', e => { e.sender.executeJavaScript("(() => { const p = document.querySelector('.pad'); if (p && document.pointerLockElement !== p) { const r = p.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } })()", true).catch(() => {}); });

// Updates. Windows installs them by itself in the background. Macs need a paid Apple certificate for that,
// so on a Mac the launcher just says a new version is out with a button to the download page.
async function updates() {
  if (!app.isPackaged) return;
  if (process.platform === 'win32') { try { const { autoUpdater } = require('electron-updater'); autoUpdater.on('update-downloaded', () => status('An update is ready. It installs next time you close Paranoia.', { update: true })); autoUpdater.checkForUpdates().catch(() => {}); } catch {} return; }
  if (!CFG.repo || typeof fetch !== 'function') return;
  try { const r = await fetch(`https://api.github.com/repos/${CFG.repo}/releases/latest`, { headers: { 'User-Agent': 'paranoia' } }); const j = await r.json(); const v = String(j.tag_name || '').replace(/^v/, ''); if (v && v !== app.getVersion() && newer(v, app.getVersion())) status(`Paranoia ${v} is out.`, { update: true, link: CFG.releases }); } catch {}
}
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) > (y[i] || 0)) return true; if ((x[i] || 0) < (y[i] || 0)) return false; } return false; };

app.whenReady().then(() => { create(); setTimeout(updates, 4000); });
app.on('before-quit', () => { app.quitting = true; if (tunnel) tunnel.kill(); });
app.on('window-all-closed', () => { if (tunnel) tunnel.kill(); app.quit(); });
