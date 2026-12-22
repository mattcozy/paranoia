// Copies the game into desktop/game, writes config.json (the permanent link and the downloads page),
// and downloads the free Cloudflare link tool (cloudflared) for this computer's system if it's missing.
// In GitHub Actions, GITHUB_REPOSITORY (owner/repo) fills in the links automatically.
const fs = require('fs'), path = require('path'), https = require('https'), { execSync } = require('child_process');
const D = path.join(__dirname, '..'), ROOT = path.join(D, '..'), G = path.join(D, 'game');
fs.rmSync(G, { recursive: true, force: true }); fs.mkdirSync(G);
for (const f of ['server.js', 'core.js', 'bots.js', 'games.js', 'content.js', 'parkdata.json', 'lobbydata.json']) fs.copyFileSync(path.join(ROOT, f), path.join(G, f));
fs.cpSync(path.join(ROOT, 'public'), path.join(G, 'public'), { recursive: true });
const repo = process.env.GITHUB_REPOSITORY || process.env.PARANOIA_REPO || '';
const [owner, name] = repo.split('/');
const cfg = { pages: owner ? `https://${owner.toLowerCase()}.github.io/${name}/` : '', releases: repo ? `https://github.com/${repo}/releases/latest` : '', repo };
fs.writeFileSync(path.join(D, 'config.json'), JSON.stringify(cfg, null, 2));
fs.mkdirSync(path.join(D, 'build'), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'public', 'icon-512.png'), path.join(D, 'build', 'icon.png')); fs.copyFileSync(path.join(ROOT, 'public', 'icon-512.png'), path.join(D, 'icon.png'));
// cloudflared, per platform and CPU. electron-builder copies bin/<os>-<arch> into the app.
const targets = (process.env.CF_TARGETS || `${process.platform === 'darwin' ? 'mac' : process.platform === 'win32' ? 'win' : 'linux'}-${process.arch}`).split(',');
const URLS = { 'win-x64': 'cloudflared-windows-amd64.exe', 'mac-x64': 'cloudflared-darwin-amd64.tgz', 'mac-arm64': 'cloudflared-darwin-arm64.tgz', 'linux-x64': 'cloudflared-linux-amd64', 'linux-arm64': 'cloudflared-linux-arm64' };
const get = (u, out) => new Promise((ok, no) => https.get(u, { headers: { 'User-Agent': 'paranoia' } }, r => { if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) return get(r.headers.location, out).then(ok, no); if (r.statusCode !== 200) return no(new Error('HTTP ' + r.statusCode + ' ' + u)); const f = fs.createWriteStream(out); r.pipe(f); f.on('finish', () => f.close(ok)); }).on('error', no));
(async () => { for (const t of targets) { const file = URLS[t]; if (!file) { console.log('no cloudflared for', t); continue; } const dir = path.join(D, 'bin', t), exe = path.join(dir, t.startsWith('win') ? 'cloudflared.exe' : 'cloudflared'); if (fs.existsSync(exe)) continue; fs.mkdirSync(dir, { recursive: true });
    const tmp = path.join(dir, file); console.log('downloading', file); await get(`https://github.com/cloudflare/cloudflared/releases/latest/download/${file}`, tmp);
    if (file.endsWith('.tgz')) { execSync(`tar -xzf "${tmp}" -C "${dir}"`); fs.rmSync(tmp); } else fs.renameSync(tmp, exe); if (!t.startsWith('win')) fs.chmodSync(exe, 0o755); }
  console.log('game copied, config', cfg); })().catch(e => { console.error(e); process.exit(1); });
