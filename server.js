'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const C = require('./content');

const PORT = process.env.PORT || 3000;
const SPEED = Number(process.env.PARANOIA_SPEED || 1);          // test knobs, leave alone
const FORCE_GAMES = (process.env.PARANOIA_GAMES || '').split(',').filter(Boolean);
const FORCE_COIN = process.env.PARANOIA_COIN || '';
const MAX = 8, MIN = 4, CHARS = 24;

/* ---------- static files ---------- */
// Files the server writes (ranks, logs, bug reports, the dev password) go in PARANOIA_DATA when the desktop app sets it,
// because the app's own folder is read-only once installed.
const DATA = process.env.PARANOIA_DATA || __dirname; try { fs.mkdirSync(DATA, { recursive: true }); } catch {}
const PUB = path.join(__dirname, 'public'), zlib = require('zlib'), zips = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  if (p === '/health') { res.writeHead(200); return res.end('ok'); }
  if (p === '/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); return res.end(`window.PN = ${JSON.stringify({ static: false, pages: process.env.PARANOIA_PAGES || '', releases: process.env.PARANOIA_RELEASES || '', relay: RELAY, topic: TOPIC })};`); }
  if (p === '/link') { res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }); return res.end(global.paranoiaLink || ''); }
  if (p === '/') p = '/index.html';
  const f = path.normalize(path.join(PUB, p));
  if (!f.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    const H = { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': /vendor|fonts/.test(p) ? 'public, max-age=604800' : 'no-cache', Vary: 'Accept-Encoding' };
    if (/\.(js|css|html)$/.test(f) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { const z = zips.get(f); H['Content-Encoding'] = 'gzip'; if (z && z.r.equals(b)) { res.writeHead(200, H); return res.end(z.b); } return zlib.gzip(b, (e2, o) => { if (e2) { delete H['Content-Encoding']; res.writeHead(200, H); return res.end(b); } zips.set(f, { r: b, b: o }); res.writeHead(200, H); res.end(o); }); }
    res.writeHead(200, H); res.end(b);
  });
});

/* ---------- playtest notes: device, speed and errors, saved next to the game ---------- */
// Developer tools: the password lives in dev-password.txt next to this file, never in the page.
const RELAY = process.env.PARANOIA_RELAY || 'https://ntfy.sh', TOPIC = process.env.PARANOIA_TOPIC || 'paranoia-party-rooms-v1-';
function announce(code) { const u = global.paranoiaLink; if (!/^https:\/\//.test(u || '') || !code || typeof fetch !== 'function') return; fetch(`${RELAY}/${TOPIC}${code}`, { method: 'POST', body: JSON.stringify({ code, host: u.replace(/^https:\/\//, ''), at: Date.now() }), headers: { Title: 'paranoia' } }).catch(() => {}); }
global.paranoiaAnnounceAll = () => { for (const c of rooms.keys()) announce(c); };
const DEVPW = path.join(DATA, 'dev-password.txt'), RANKS = path.join(DATA, 'ranks.json');
function devPassword() { try { const v = fs.readFileSync(DEVPW, 'utf8').trim(); if (v) return v; } catch {} try { fs.writeFileSync(DEVPW, 'banana\n'); } catch {} return 'banana'; }
let ranks = {}; try { ranks = JSON.parse(fs.readFileSync(RANKS, 'utf8')) || {}; } catch {} let rankT = null;
function rankSave() { clearTimeout(rankT); rankT = setTimeout(() => fs.writeFile(RANKS, JSON.stringify(ranks), () => {}), 1500); }
function rankLog(dev, name, lv, pr, xp, why) { if (!/^[a-z0-9]{8,24}$/.test(dev || '')) return; const r = ranks[dev] || (ranks[dev] = { names: [], hist: [] }); if (!r.names.includes(name)) r.names.push(name); r.names = r.names.slice(-6); const l = r.hist[r.hist.length - 1]; if (l && l.lv === lv && l.pr === pr && l.name === name && !why) { l.xp = xp; l.at = Date.now(); } else r.hist.push({ lv, pr, xp, name, at: Date.now(), why: why || '' }); r.hist = r.hist.slice(-40); rankSave(); }
function note(t) { const l = `${new Date().toLocaleTimeString()}  ${t}`; console.log('  ' + l); if (process.env.PARANOIA_LOG !== '0') fs.appendFile(path.join(DATA, 'playtest-log.txt'), l + '\n', () => {}); }

/* ---------- rooms ---------- */
const { GAMES, rnd, pick, shuffle, clean, clamp } = require('./games');
const rooms = new Map();
const WIN = 200, FREE_BET = 50, SAB_COST = 100, HUSH_MIN = 100, TRACKS = 12, VOTING = ['cringe', 'quip', 'draw', 'fit'];
class Room {
  constructor(code) { this.code = code; this.speed = SPEED; this.players = []; this.phase = 'lobby'; this.host = null; this.rounds = 2; this.round = 0; this.turn = null; this.game = null; this.bag = []; this.touched = Date.now(); this.poster = null; this.aux = null; this.song = { n: 0, at: Date.now(), on: true }; }
  get(id) { return this.players.find(p => p.id === id); }
  after(ms, fn) { clearTimeout(this.timer); ms *= SPEED; this.fn = fn; this.ends = Date.now() + ms; this.timer = setTimeout(() => this.fire(), ms); }
  fire() { clearTimeout(this.timer); const f = this.fn; this.fn = null; this.ends = 0; if (f) { try { f(); } catch (e) { console.error(e); this.toLobby(); } } }
  stop() { clearTimeout(this.timer); this.fn = null; this.ends = 0; }
  cast(o, not) { const s = JSON.stringify(o); for (const p of this.players) if (p.ws && p.id !== not) p.ws.send(s); }
  push() { if (this.q) return; this.q = true; setImmediate(() => { this.q = false; for (const p of this.players) this.sendState(p); }); }
  sendState(p) { if (p.ws) p.ws.send(JSON.stringify(this.view(p.id))); }
  // money never drops below zero
  pay(id, n) { const p = this.get(id); if (!p) return 0; const was = p.score; p.score = Math.max(0, p.score + Math.round(n)); const d = p.score - was, t = this.turn; if (t && d) { t.gains = t.gains || {}; t.gains[id] = (t.gains[id] || 0) + d; } this.fixAux(); return d; }
  fixAux() { const on = this.players.filter(p => p.on), top = Math.max(0, ...on.map(p => p.score)), cur = on.find(p => p.id === this.aux); if (cur && cur.score >= top) return; const best = on.filter(p => p.score === top); this.aux = best.length ? (best.find(p => p.id === this.host) || best[0]).id : null; }
  hang(art, who, by) { this.poster = { art, who, by }; this.cast({ t: 'poster', ...this.poster }); }
  view(pid) {
    const t = this.turn, G = t && t.game && GAMES[t.game], ph = this.phase, me = this.get(pid);
    const s = { t: 'state', phase: ph, you: pid, code: this.code, host: this.host, knife: this.knife || 'once', rounds: this.rounds, autoR: this.autoR !== false, round: this.round, left: this.ends ? Math.max(0, this.ends - Date.now()) : 0, min: MIN, aux: this.aux, song: { n: this.song.n, on: this.song.on, pos: Date.now() - this.song.at },
      players: this.players.map(p => ({ id: p.id, name: p.name, char: p.char, score: p.score, on: p.on, sab: p.sab || 0, fit: p.fit || null, look: p.look || null, rank: p.rank || null })), order: this.order || [] }; if (ph === 'final') s.awards = this.awardList || [];
    if (ph === 'write') { const i = this.order.indexOf(pid); s.to = i < 0 ? null : this.order[(i + 1) % this.order.length]; s.sent = this.order.filter(x => this.qs[x]); s.mine = !!this.qs[pid]; s.ideas = me.ideas; }
    if (t) {
      const knows = pid === t.ans || pid === t.ask || (t.told && t.told[pid]), open = ph === 'reveal' && t.out;
      s.turn = { ans: t.ans, ask: t.ask, named: ph !== 'pick' && (open || pid === t.ans || (t.told && t.told[pid])) ? t.named : null, n: t.n, total: this.order ? this.order.length : 0, practice: !!t.practice };
      if (t.q && (knows || open)) s.turn.q = t.q;
      if (t.rival && ['versus', 'game', 'result'].includes(ph)) s.turn.rival = t.rival;
      if (ph !== 'pick') s.turn.coin = t.coin;
      if (ph === 'reveal') { s.turn.out = t.out; if (!t.out && !t.practice) { s.turn.offers = pid === t.ans ? t.offers : pid !== t.ask && t.offers && t.offers[pid] ? { [pid]: t.offers[pid] } : {}; s.turn.told = !!(t.told && t.told[pid]); s.turn.no = !!(t.no && t.no[pid]); } }
      if (['result', 'hush', 'outbid', 'reveal'].includes(ph)) { s.turn.winner = t.winner; s.turn.note = t.note; s.turn.gains = t.gains; s.turn.hush = t.hush || null; s.turn.outbid = t.outbid || null; s.turn.refund = t.refund || null; }
      if (ph === 'outbid') { s.turn.bid = t.bids[pid] || 0; s.turn.bidders = Object.keys(t.bids).length; } s.turn.hushMin = HUSH_MIN;
      const L = G && G.secret && ph === 'versus' ? GAMES[t.fakeId] || G : G; if (G && ph !== 'coin') { s.turn.game = L === G ? t.game : t.fakeId; s.turn.title = L.title; s.turn.rules = L.rules; s.turn.canBet = L.bets && !t.practice; s.turn.bet = t.bets[pid] || null; if (ph === 'versus' && s.turn.canBet) s.turn.pool = this.pool(); if (ph === 'result') { s.turn.burn = t.burn || 0; s.turn.pot = t.pot || 0; } s.turn.tieNote = t.tieNote || null; s.turn.free = FREE_BET;
        const f = pid === t.ans || pid === t.ask, used = t.sabs && t.sabs[pid]; s.turn.sab = null; s.turn.sabWhy = G.secret || t.practice ? null : f ? 'Fighters can’t sabotage. The crowd can.' : used ? 'You’ve used your sabotage for this fight.' : !(me.sab > 0) && me.score < SAB_COST ? `Sabotage costs ${'$' + SAB_COST}. Get named and revealed to earn a free one.` : null; s.turn.sabList = G.sab; if (!f && !used && t.sabs && G.sab.length) { if (me.sab > 0 || t.practice) s.turn.sab = G.sab; else if (me.score >= SAB_COST) { s.turn.sab = G.sab; s.turn.sabCost = SAB_COST; } } }
    }
    if (ph === 'game' && this.game) s.game = this.game.view(pid);
    return s;
  }
  fixHost() { const h = this.get(this.host); if (!h || !h.on) { const n = this.players.find(p => p.on); if (n) this.host = n.id; } this.fixAux(); }
  st(id) { const S = this.stats || (this.stats = {}); return S[id] || (S[id] = { won: 0, lost: 0, betW: 0, betL: 0, spent: 0, thrown: 0, named: 0, hush: 0, outed: 0, best: 0 }); }
  // About 30 minutes a night: roughly 3 minutes per turn, one turn per player per time around the circle.
  autoRounds() { const n = Math.max(3, this.players.filter(p => p.on !== false).length); return clamp(Math.round(30 / (n * 3)), 1, 5); }
  begin() { if (this.autoR !== false) this.rounds = this.autoRounds(); this.stats = {}; this.h2h = {}; this.players.forEach(p => { p.score = 0; p.fit = null; p.sab = 0; }); this.round = 0; this.lastPairs = null; this.fights = 0; this.knifed = false; this.bag = []; this.poster = null; this.cast({ t: 'poster' }); this.fixAux(); this.nextRound(); }
  autoChars() { for (const p of this.players) if (p.char == null) { const free = shuffle([...Array(CHARS).keys()]).filter(c => !this.players.some(q => q.char === c)); p.char = free[0]; } }
  // new seats every round: try a pile of shuffles and keep the one with the fewest repeat neighbours
  seat(on) { const pairs = o => o.map((id, i) => [id, o[(i + 1) % o.length]].sort().join('|')); let best = null, bs = 1e9; for (let k = 0; k < 60; k++) { const o = shuffle(on.slice()), s = pairs(o).filter(q => this.lastPairs && this.lastPairs.has(q)).length; if (s < bs) { bs = s; best = o; if (!s) break; } } this.lastPairs = new Set(pairs(best)); return best; }
  nextRound() {
    this.autoChars(); const on = this.players.filter(p => p.on).map(p => p.id); if (on.length < 3) return this.toLobby();
    this.round++; this.order = this.seat(on); this.qs = {}; this.turn = null; this.phase = 'write'; for (const p of this.players) p.ideas = shuffle(C.QUESTIONS).slice(0, 8);
    this.after(100000, () => this.startTurns()); this.push();
  }
  startTurns() { const spare = shuffle(C.QUESTIONS); for (const id of this.order) if (!this.qs[id]) this.qs[id] = spare.pop(); this.i = -1; this.nextTurn(); }
  nextTurn() {
    this.game = null; this.i++; while (this.i < this.order.length && !(this.get(this.order[this.i]) || {}).on) this.i++;
    if (this.i >= this.order.length) return this.scores();
    const n = this.order.length, ans = this.order[this.i], ask = this.order[(this.i + n - 1) % n];
    this.turn = { ans, ask, q: this.qs[ask], named: null, n: this.i + 1, bets: {} }; this.phase = 'pick'; this.after(45000, () => this.setNamed(pick(this.players.filter(p => p.id !== ans)).id)); this.push();
  }
  setNamed(id) { this.turn.named = id; this.coin(); }
  coin() {
    const t = this.turn; t.coin = FORCE_COIN || (Math.random() < .5 ? 'heads' : 'tails'); this.phase = 'coin';
    if (t.coin === 'heads') { t.out = true; this.after(8200, () => this.reveal()); } else { t.game = this.drawGame(); this.after(8200, () => this.versus()); } this.push();
  }
  // the quiet one never shows up the first time around the circle
  // the knife round: the host sets how often (off, rare, once a night, often). Never on the very first fight of a night.
  knifeNow() { if (this.turn.practice || (this.round === 1 && this.fights === 0)) return false; const k = this.knife || 'once'; if (k === 'off') return false; if (k === 'rare') return Math.random() < .07; if (k === 'often') return Math.random() < .22;
    if (this.knifed) return false; const left = Math.max(1, (this.rounds - this.round) * this.order.length + (this.order.length - this.i)); return Math.random() < 1.6 / left; }
  drawGame() { this.fights = (this.fights || 0) + 1; if (!FORCE_GAMES.length && this.knifeNow()) { this.knifed = true; return 'knife'; } if (FORCE_GAMES.length) { if (!this.bag.length) this.bag = FORCE_GAMES.slice(); return this.bag.shift(); } for (let k = 0; k < 2; k++) { const i = this.bag.findIndex(g => g !== 'knife'); if (i >= 0) return this.bag.splice(i, 1)[0]; this.bag = [...shuffle(Object.keys(GAMES).filter(g => g !== 'knife' && !this.bag.includes(g))), ...this.bag]; } return 'duel'; }
  // Pool betting: every stake goes in one pot and the people who backed the winner split it by stake size.
  // Nobody backed the winner? The pot burns. Broke players get a free chip the house puts in.
  stake(id, b) { const p = this.get(id); return b.free ? FREE_BET : Math.min(b.amt, p ? p.score : 0); }
  pool() { const t = this.turn, o = { [t.ans]: 0, [t.ask]: 0 }; let n = 0; for (const [id, b] of Object.entries(t.bets || {})) { if (o[b.id] == null) continue; o[b.id] += this.stake(id, b); n++; } o.n = n; return o; }
  settle(w) { const t = this.turn, B = Object.entries(t.bets || {}).map(([id, b]) => ({ id, b, s: this.stake(id, b) })).filter(x => x.s > 0); if (!B.length) return; const pot = B.reduce((a, x) => a + x.s, 0), SW = B.filter(x => x.b.id === w).reduce((a, x) => a + x.s, 0);
    for (const x of B) if (x.b.id !== w && !x.b.free) { this.pay(x.id, -x.s); this.st(x.id).betL += x.s; }
    if (!SW) { t.burn = B.filter(x => !x.b.free).reduce((a, x) => a + x.s, 0); return; }
    for (const x of B) if (x.b.id === w) { const net = Math.floor(pot * x.s / SW) - (x.b.free ? 0 : x.s); if (net > 0) { this.pay(x.id, net); this.st(x.id).betW += net; } } t.pot = pot; }
  versus() { const t = this.turn, G = GAMES[t.game]; t.sabs = {}; if (!t.practice) { const H = (this.h2h || {})[[t.ans, t.ask].sort().join('|')]; t.rival = H ? { [t.ans]: H[t.ans] || 0, [t.ask]: H[t.ask] || 0 } : null; this.st(t.named || t.ans).named++; } if (G.secret && !t.fakeId) t.fakeId = pick(['blackjack', 'race', 'duel', 'zombies', 'fps', 'rift']); const L = G.secret ? GAMES[t.fakeId] : G; this.phase = 'versus'; this.after(L.bets && !t.practice ? 15000 : 7000, () => this.play()); this.push(); }
  play() { const t = this.turn; this.phase = 'game'; this.game = new GAMES[t.game](this, t.ans, t.ask); this.game.start(); for (const id of [t.ans, t.ask]) if (!(this.get(id) || {}).on) this.forfeit(id); }
  tiebreak(note) { const t = this.turn; t.single = true; t.tieNote = `${note}. One round of pistols settles it.`; t.game = 'duel'; this.game = null; t.sabs = t.sabs || {}; this.phase = 'versus'; this.after(5000, () => this.play()); this.push(); }
  forfeit(id) { const g = this.game; setTimeout(() => { const p = this.get(id); if (g && g === this.game && !g.over && !(p && p.on)) g.finish(g.other(id), 'The other one disconnected'); }, 12000); }
  gameOver(w, note) {
    const t = this.turn; t.winner = w; t.note = note; t.gains = {}; this.game = null; this.phase = 'result';
    if (t.practice) { this.after(5000, () => this.toLobby()); return this.push(); }
    this.pay(w, WIN); this.settle(w);
    if (w) { const l = w === t.ans ? t.ask : t.ans, k = [w, l].sort().join('|'), H = this.h2h || (this.h2h = {}); H[k] = H[k] || {}; H[k][w] = (H[k][w] || 0) + 1; this.st(w).won++; this.st(l).lost++; }
    t.out = w === t.ask; const a = this.get(t.ans); this.after(5500, () => t.out && a && a.on && a.score >= HUSH_MIN ? this.hush() : this.reveal()); this.push();
  }
  hush() { this.phase = 'hush'; this.after(14000, () => this.reveal()); this.push(); }
  outbid() { const t = this.turn; t.bids = {}; this.phase = 'outbid'; this.after(15000, () => this.settleHush()); this.push(); }
  settleHush() {
    const t = this.turn, a = this.get(t.ans), best = Object.entries(t.bids).filter(([id, n]) => (this.get(id) || {}).score >= n).sort((x, y) => y[1] - x[1])[0]; t.gains = {};
    if (best) { t.outbid = { id: best[0], amt: best[1] }; this.pay(best[0], -best[1]); if (best[0] !== t.ask) this.pay(t.ask, best[1]); t.out = true; }
    else { const n = Math.min(t.hush, a ? a.score : 0); this.pay(t.ans, -n); this.pay(t.ask, n); t.out = false; this.st(t.ans).hush += n; } this.reveal();
  }
  reveal() { const t = this.turn; this.phase = 'reveal'; if (t.out && !t.practice) { const w = this.get(t.named); if (w) w.sab = (w.sab || 0) + 1; } t.offers = {}; t.told = {}; t.no = {}; this.after(t.out ? 14000 : 18000, () => this.nextTurn()); this.push(); }
  awards() { const S = this.stats || {}, on = this.players, top = (k, min = 1) => { let b = null; for (const p of on) { const v = (S[p.id] || {})[k] || 0; if (v >= min && (!b || v > b[1])) b = [p.id, v]; } return b; }, A = [];
    const add = (k, title, line, min) => { const b = top(k, min); if (b) A.push({ id: b[0], title, line: line(b[1]) }); };
    add('won', 'Undefeated-ish', n => `Won ${n} fight${n > 1 ? 's' : ''}`); add('lost', 'Punching Bag', n => `Lost ${n} fight${n > 1 ? 's' : ''}`); add('betW', 'The Bookie', n => `Won $${n} betting`); add('betL', 'Bad Gambler', n => `Lost $${n} on bets`); add('spent', 'Big Spender', n => `Spent $${n} on chaos`); add('thrown', 'Heckler', n => `Threw ${n} thing${n > 1 ? 's' : ''} at people`); add('hush', 'Secret Keeper', n => `Paid $${n} to keep it quiet`);
    let riv = null; for (const [k, v] of Object.entries(this.h2h || {})) { const n = Object.values(v).reduce((a, b) => a + b, 0); if (n >= 2 && (!riv || n > riv[1])) riv = [k, n, v]; } if (riv) { const [a, b] = riv[0].split('|'); A.push({ id: a, id2: b, title: 'Rivals', line: `Fought ${riv[1]} times · ${riv[2][a] || 0} to ${riv[2][b] || 0}` }); }
    return A.slice(0, 8); }
  scores() { this.turn = null; const last = this.round >= this.rounds; if (last) { this.phase = 'final'; this.stop(); this.awardList = this.awards(); } else { this.phase = 'scores'; this.after(12000, () => this.nextRound()); } this.push(); }
  toLobby() { this.stop(); if (this.game) { this.game.over = true; this.game.stop(); } this.phase = 'lobby'; this.turn = null; this.game = null; this.order = []; this.fixHost(); for (const p of this.players) if (!p.on) this.expire(p); this.push(); }
  expire(p) { setTimeout(() => { if (!p.on && this.phase === 'lobby') this.remove(p.id); }, 45000); }
  practice(id) {
    const on = shuffle(this.players.filter(p => p.on && p.id !== this.host)); if (!GAMES[id] || !on.length) return; this.autoChars(); const b = on[0].id, rest = on[1];
    this.turn = { ans: this.host, ask: b, named: rest ? rest.id : b, n: 0, bets: {}, practice: true, game: id, coin: 'tails' }; this.order = this.players.filter(p => p.on).map(p => p.id); this.versus();
  }
  remove(id) { this.players = this.players.filter(p => p.id !== id); this.fixHost(); this.push(); }
  msg(p, m) {
    this.touched = Date.now(); const t = this.turn, host = p.id === this.host, F = t && (p.id === t.ans || p.id === t.ask), amt = clamp(Math.floor(Number(m.amt)) || 0, 0, p.score);
    switch (m.t) {
      case 'knifeset': if (host && this.phase === 'lobby' && ['off', 'rare', 'once', 'often'].includes(m.v)) { this.knife = m.v; this.push(); } break;
      case 'look': if (this.phase === 'lobby' && Array.isArray(m.look) && (m.look.length === 5 || m.look.length === 6) && m.look.every(v => Number.isInteger(v) && v >= -1 && v < 200)) { p.look = m.look; this.push(); } break;
      case 'rank': { const lv = m.lv | 0, pr = m.pr | 0, xp = clamp(m.xp | 0, 0, 1e6); if (lv >= 1 && lv <= 30 && pr >= 0 && pr <= 10) { p.rank = [lv, pr]; p.xp = xp; if (typeof m.dev === 'string') p.dev = m.dev.slice(0, 24); rankLog(p.dev, p.name, lv, pr, xp); this.push(); } } break;
      case 'devlogin': { const now = Date.now(); if (now - (p.devTry || 0) < 1500) break; p.devTry = now; const ok = String(m.pw || '') === devPassword(); p.admin = ok; if (p.ws) p.ws.send(JSON.stringify({ t: 'devok', ok })); if (ok) note(`${p.name} opened developer tools`); } break;
      case 'devlist': if (p.admin && p.ws) p.ws.send(JSON.stringify({ t: 'devdata', saves: ranks, live: this.players.map(q => ({ id: q.id, name: q.name, dev: q.dev || null, rank: q.rank || null, xp: q.xp || 0, on: q.on })) })); break;
      case 'devapply': if (p.admin) { const q = this.get(m.id), lv = m.lv | 0, pr = m.pr | 0, xp = clamp(m.xp | 0, 0, 1e6); if (q && q.ws && lv >= 1 && lv <= 30 && pr >= 0 && pr <= 10) { q.ws.send(JSON.stringify({ t: 'setrank', lv, pr, xp })); rankLog(q.dev, q.name, lv, pr, xp, 'set by ' + p.name); note(`${p.name} set ${q.name} to level ${lv}, prestige ${pr}`); if (p.ws) p.ws.send(JSON.stringify({ t: 'devdone', name: q.name })); } } break;
      case 'char': if (this.phase === 'lobby' && Number.isInteger(m.c) && m.c >= 0 && m.c < CHARS && !this.players.some(q => q.char === m.c && q !== p)) { p.char = m.c; this.push(); } break;
      case 'rounds': if (host && this.phase === 'lobby') { this.autoR = m.n === 'auto'; if (!this.autoR) this.rounds = clamp(m.n | 0, 1, 5); else this.rounds = this.autoRounds(); this.push(); } break;
      case 'start': if (host && this.phase === 'lobby' && this.players.filter(q => q.on).length >= MIN) this.begin(); break;
      case 'practice': if (host && this.phase === 'lobby') this.practice(m.g); break;
      case 'kick': if (host && m.id !== p.id) { const k = this.get(m.id); if (k) { if (k.ws) { try { k.ws.send('{"t":"bye","why":"The host removed you from the room. You can rejoin with the link.","kick":1}'); k.ws.close(); } catch {} } k.on = false; k.ws = null; const g = this.game; if (g && !g.over && g.isF(k.id)) g.finish(g.other(k.id), `${k.name} was removed`); if (this.phase === 'lobby' || !(t && (k.id === t.ans || k.id === t.ask))) this.remove(k.id); else this.fixHost(); this.push(); } } break;
      case 'again': if (host && this.phase === 'final') this.toLobby(); break;
      case 'quit': if (host && this.phase !== 'lobby') this.toLobby(); break;
      case 'next': if (host && (this.phase === 'scores' || (this.phase === 'reveal' && (t.out || this.ends - Date.now() < 9000 * SPEED)))) this.fire(); break;
      case 'song': if (p.id === this.aux) { if (Number.isInteger(m.n) && m.n >= 0 && m.n < TRACKS) { this.song = { n: m.n, at: Date.now(), on: true }; } else if (typeof m.on === 'boolean') { if (m.on && !this.song.on) this.song.at = Date.now(); this.song.on = m.on; } this.push(); } break;
      case 'q': { const q = clean(m.text, 160); if (this.phase === 'write' && q && this.order.includes(p.id) && !this.qs[p.id]) { this.qs[p.id] = q; if (this.order.every(id => this.qs[id] || !(this.get(id) || {}).on)) this.startTurns(); else this.push(); } break; }
      case 'pick': if (this.phase === 'pick' && p.id === t.ans && m.id !== p.id && this.get(m.id)) this.setNamed(m.id); break;
      case 'bet': if (this.phase === 'versus' && (GAMES[t.game].secret ? GAMES[t.fakeId] : GAMES[t.game]).bets && !t.practice && !t.tieNote && !F && (m.id === t.ans || m.id === t.ask)) { const free = p.score <= 0; if (free || amt > 0) { t.bets[p.id] = { id: m.id, amt: free ? FREE_BET : amt, free }; this.push(); } } break;
      case 'pelt': { const g = this.game, P = { mayo: 25, worms: 50, plank: 100, chair: 200, acid: 350, piano: 750 }, ok = { fps: ['play'], zombies: ['play'], race: ['play'], duel: ['ready', 'draw'], fit: ['walk'], rift: ['play'] }; if (g && t.game === 'fit' && g.walker) m.id = g.walker; if (this.phase !== 'game' || !g || g.over || g.isF(p.id) || !P[m.k] || !g.isF(m.id) || !(ok[t.game] || []).includes(g.stage)) break; if (t.game === 'fit' && g.walker && m.id !== g.walker) break; const now = Date.now(); if (now - (p.pelt || 0) < 2200) break; if (!t.practice && p.score < P[m.k]) break; p.pelt = now; if (!t.practice) { this.pay(p.id, -P[m.k]); this.st(p.id).spent += P[m.k]; this.st(p.id).thrown++; } g.pelted && g.pelted(m.id, m.k); this.cast({ t: 'ev', e: 'pelt', k: m.k, by: p.id, who: m.id }); this.push(); } break;
      case 'bug': { const now = Date.now(), txt = String(m.text || '').slice(0, 800).replace(/[\r\n]+/g, ' / '), dev = String(m.dev || '').slice(0, 260); if (txt.length < 4 || now - (p.bugAt || 0) < 15000) break; p.bugAt = now; const t = this.turn, line = `[${new Date(now).toISOString()}] room ${this.code} · round ${this.round} · ${t ? 'turn ' + t.n + (t.game ? ' · ' + t.game : '') : this.phase} · ${p.name}: ${txt}\n    device: ${dev}\n`; fs.appendFile(path.join(DATA, 'bug-reports.txt'), line, () => {}); note(`Bug report from ${p.name}: ${txt.slice(0, 120)}`); } break;
      case 'testend': if (process.env.PARANOIA_TEST && this.phase === 'game' && this.game && !this.game.over) this.game.finish(this.game.a, 'test'); break;
      case 'react': break; case 'react_old': { const now = Date.now(), R = ['lol', 'omg', 'fire', 'dead', 'clap', 'clown']; if (!R.includes(m.k) || now - (p.rx || 0) < 900 || ['lobby'].includes(this.phase)) break; p.rx = now; this.cast({ t: 'ev', e: 'react', k: m.k, by: p.id }); } break;
      case 'sab': if (this.phase === 'game' && this.game && !this.game.over && !F && !t.sabs[p.id] && this.game.isF(m.id) && GAMES[t.game].sab.includes(m.k)) { const free = t.practice || p.sab > 0; if (!free && p.score < SAB_COST) break; if (!this.game.sabotage(m.k, m.id)) break; t.sabs[p.id] = true; if (!free) { this.pay(p.id, -SAB_COST); this.st(p.id).spent += SAB_COST; } else if (!t.practice) p.sab--; this.cast({ t: 'fx', k: m.k, to: m.id, by: p.id, quiet: !!GAMES[t.game].secret }); this.push(); } break;
      case 'hush': if (this.phase === 'hush' && p.id === t.ans) { if (amt >= HUSH_MIN) { t.hush = amt; this.outbid(); } else if (m.amt === 0) this.reveal(); } break;
      case 'bid': if (this.phase === 'outbid' && p.id !== t.ans && amt > t.hush) { t.bids[p.id] = amt; this.push(); } break;
      case 'offer': if (this.phase === 'reveal' && !t.out && !F && !t.told[p.id] && !t.no[p.id] && amt >= 10) { t.offers[p.id] = amt; this.push(); } break;
      case 'answer': if (this.phase === 'reveal' && !t.out && p.id === t.ans && t.offers[m.id]) { const o = t.offers[m.id], b = this.get(m.id); delete t.offers[m.id]; if (m.yes && b && b.score >= o) { this.pay(m.id, -o); this.pay(p.id, o); t.told[m.id] = true; } else t.no[m.id] = true; this.push(); } break;
      case 'g': if (this.phase === 'game' && this.game && !this.game.over) { if (m.a === 'loaded') this.game.loaded(p.id); else this.game.msg(p.id, m); } break;
      case 'rt': if (this.phase === 'game' && this.game && this.game.isF(p.id) && Array.isArray(m.d) && m.d.length < 60) { this.game.rt(p.id, m.d); this.cast({ t: 'rt', f: p.id, d: m.d }, p.id); } break;
    }
  }
  drop(p) {
    p.on = false; p.ws = null; this.fixHost(); if (this.phase === 'lobby') this.expire(p);
    if (this.phase === 'pick' && this.turn.ans === p.id) { const f = this.fn; setTimeout(() => { if (!p.on && this.phase === 'pick' && this.fn === f) this.fire(); }, 12000); }
    const all = () => this.players.some(q => q.on) && this.order.every(id => this.qs[id] || !(this.get(id) || {}).on); if (this.phase === 'write' && all()) setTimeout(() => { if (this.phase === 'write' && all()) this.startTurns(); }, 8000);
    if (this.phase === 'game' && this.game && this.game.isF(p.id)) this.forfeit(p.id); this.push();
  }
}

/* ---------- sockets ---------- */
const wss = new WebSocketServer({ server, maxPayload: 200 * 1024 });
const LET = 'BCDFGHJKLMNPQRSTVWXZ';
function newCode() { let c; do c = Array.from({ length: 4 }, () => LET[rnd(LET.length)]).join(''); while (rooms.has(c)); return c; }
wss.on('connection', ws => {
  let room = null, me = null, notes = 0, budget = 140, at = Date.now();
  ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  const err = why => ws.send(JSON.stringify({ t: 'err', why }));
  ws.on('message', raw => {
    const now = Date.now(); budget = Math.min(180, budget + (now - at) * .11); at = now; if (--budget < 0) return;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return ws.send('{"t":"pong"}');
    if (m.t === 'dev') { if (me && (notes = notes + 1) < 80) note(`${me.name} | ${clean(m.k, 12)} | ${clean(m.v, 400)}`); return; }
    if (!me) {
      if (m.t === 'rejoin') {
        const r = rooms.get(String(m.code || '').toUpperCase()), p = r && r.players.find(q => q.token === m.token);
        if (!p) return ws.send('{"t":"gone"}');
        if (p.ws && p.ws !== ws) { const o = p.ws; p.ws = null; o.send('{"t":"bye","why":"You opened the game somewhere else."}'); o.close(); }
        room = r; me = p; p.ws = ws; p.on = true; r.fixHost(); if (r.poster) ws.send(JSON.stringify({ t: 'poster', ...r.poster })); r.push(); return;
      }
      if (m.t !== 'create' && m.t !== 'join') return;
      const name = clean(m.name, 12); if (!name) return err('Type a name first.');
      if (m.t === 'create') { if (rooms.size > 300) return err('The server is full right now.'); room = new Room(newCode()); rooms.set(room.code, room); announce(room.code); }
      else {
        room = rooms.get(String(m.code || '').toUpperCase().trim()); if (!room) return err('No room with that code.');
        if (room.players.length >= MAX) { room = null; return err('That room is full. Eight is the max.'); }
        if (room.players.some(p => p.name.toLowerCase() === name.toLowerCase())) { room = null; return err('Someone already took that name.'); }
      }
      me = { id: crypto.randomBytes(4).toString('hex'), token: crypto.randomBytes(16).toString('hex'), name, char: null, score: 0, fit: null, on: true, ws };
      room.players.push(me); if (room.phase !== 'lobby') room.autoChars(); room.fixHost();
      ws.send(JSON.stringify({ t: 'hi', id: me.id, token: me.token, code: room.code })); if (room.poster) ws.send(JSON.stringify({ t: 'poster', ...room.poster })); room.push(); return;
    }
    if (m.t === 'leave') { const r = room, p = me; me = null; room = null; p.ws = null; r.drop(p); if (r.phase === 'lobby') r.remove(p.id); return; }
    try { room.msg(me, m); } catch (e) { console.error(e); }
  });
  ws.on('close', () => { if (me && me.ws === ws) room.drop(me); });
});
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
  for (const [c, r] of rooms) if (!r.players.some(p => p.on) && Date.now() - r.touched > 15 * 60000) { r.stop(); if (r.game) r.game.stop(); rooms.delete(c); }
}, 15000);
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Paranoia may already be running in another window.` : e); process.exit(1); });
server.listen(PORT, () => console.log(`\n  Paranoia is running.\n  On this computer: http://localhost:${PORT}\n`));
