// Starts the game, opens a Cloudflare quick link, and tells you when it is safe to share
const { spawn, spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), win = process.platform === 'win32', PORT = process.env.PORT || 3000;
const say = (...l) => console.log(l.map(x => '  ' + x).join('\n')), env = process.env;
function find() {
  if (env.PARANOIA_CLOUDFLARED) return env.PARANOIA_CLOUDFLARED;
  const c = win ? [path.join(env.LOCALAPPDATA || '', 'Microsoft', 'WinGet', 'Links', 'cloudflared.exe'), 'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe', 'C:\\Program Files\\cloudflared\\cloudflared.exe', path.join(__dirname, 'cloudflared.exe')] : ['/opt/homebrew/bin/cloudflared', '/usr/local/bin/cloudflared', '/usr/bin/cloudflared'];
  const p = c.find(f => fs.existsSync(f)); if (p) return p; const r = spawnSync(win ? 'where' : 'which', ['cloudflared'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : null;
}
const copy = t => { try { const p = spawn(win ? 'clip' : 'pbcopy', [], { stdio: ['pipe', 'ignore', 'ignore'] }); p.on('error', () => {}); p.stdin.on('error', () => {}); p.stdin.end(t); return win || process.platform === 'darwin'; } catch { return false; } };
require('./server.js');
const bin = find(); let child, tries = 0;
if (!bin) setTimeout(() => say('', 'The link tool is not installed, so only this computer can play right now.', 'Open the Start menu, type cmd, press Enter, and run:', '', '    ' + (win ? 'winget install --id Cloudflare.cloudflared' : 'brew install cloudflared'), '', 'Then close this window and open Host Paranoia again.', ''), 600);
else setTimeout(link, 600);
function link() {
  const cfg = ['config.yml', 'config.yaml'].map(f => path.join(env.USERPROFILE || env.HOME || '', '.cloudflared', f)).find(f => fs.existsSync(f)); if (cfg) say('', `Heads up: quick links do not work while this file exists. Rename it first: ${cfg}`);
  say('Making your link. Give it about a minute…'); let url = '', up = false, shown = false, tail = []; child = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  const on = d => { const s = String(d); tail = tail.concat(s.trim().split('\n')).slice(-6); const m = s.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/); if (m && !/api\.trycloudflare/.test(m[0])) url = m[0]; if (/Registered tunnel connection/.test(s)) up = true; if (url && up && !shown) { shown = true; tries = 0; wait(url); } };
  child.stdout.on('data', on); child.stderr.on('data', on); child.on('error', e => say(`The link tool would not start: ${e.message}`));
  child.on('exit', c => { if (child.bye) return; say('', shown ? 'The link dropped. Making a new one. Send everyone the new link. Your room is still open.' : 'Could not make a link. The last thing it said was:', ...(shown ? [] : tail)); if (tries++ < 4) setTimeout(link, 4000 * tries); else say('Giving up. Check your internet, then close this window and open it again.'); });
}
// a link that is opened before it is ready can look dead for up to half an hour, so nobody sees it until it is
function wait(url) {
  let n = +env.PARANOIA_WAIT || 35; const t = setInterval(() => { if (--n > 0) { if (n % 5 === 0) say(`Link ready in ${n} seconds…`); return; } clearInterval(t); global.paranoiaLink = url; if (global.paranoiaAnnounceAll) global.paranoiaAnnounceAll(); const ok = copy(url); say('', '='.repeat(64), '', '  YOUR LINK:', '', '  ' + url, '', ok ? '  It is already copied. Open it yourself, make a room,' : '  Open it yourself, make a room,', '  then press Copy link in the lobby and send that to your friends.', '', '  Keep this window open while you play.', '', '='.repeat(64), ''); }, 1000);
}
const bye = () => { if (child) { child.bye = true; child.kill(); } }; process.on('exit', bye); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { bye(); process.exit(); });
