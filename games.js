'use strict';
// Rules for every mini game. The server decides hits, votes, cards and winners.
const C = require('./content');
// Same park layout the browser uses (public/js/parkdata.js), as JSON so the cloud server can bundle it.
const PARK = require('./parkdata.json');
const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const num = v => (Number.isFinite(v) ? v : 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = v => Math.round(v * 100) / 100;

class Mini {
  constructor(room, a, b) { this.room = room; this.a = a; this.b = b; this.stage = ''; this.over = false; this.key = 0; this.timers = []; }
  static bets = false; static sab = ['ink', 'shake'];
  get now() { return Date.now(); }
  other(id) { return id === this.a ? this.b : this.a; }
  isF(id) { return id === this.a || id === this.b; }
  later(ms, f) { this.timers.push(setTimeout(() => { if (!this.over) f(); }, ms * this.room.speed)); }
  every(ms, f) { this.timers.push(setInterval(() => { if (!this.over) f(); }, ms)); }
  stop() { this.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); this.timers = []; }
  go(stage, ms, fn) { if (this.over) return; this.stage = stage; this.key++; this.room.after(ms, () => { if (!this.over) fn(); }); this.room.push(); }
  finish(w, note) { if (this.over) return; this.over = true; this.stop(); this.room.gameOver(w, note || ''); }
  tie(note) { if (this.over) return; this.over = true; this.stop(); this.room.tiebreak(note || ''); }
  base() { return { id: this.constructor.id, a: this.a, b: this.b, stage: this.stage, key: this.key }; }
  view() { return this.base(); }
  msg() {} rt() {} sabotage() { return true; }
  cast(o) { this.room.cast({ t: 'ev', ...o }); }
  // nobody starts until both fighters' devices have the map on screen (14 seconds at most)
  load(f) { this.ldd = {}; this.after = f; this.go('load', 14000, f); }
  loaded(pid) { if (this.stage !== 'load' || !this.isF(pid)) return; this.ldd[pid] = true; if (this.ldd[this.a] && this.ldd[this.b]) { const f = this.after; this.after = null; f && f(); } }
  voters() { return this.room.players.filter(p => p.on && !this.isF(p.id)); }
  startVote(entries, anon, ask, between, ms = 25000) {
    this.entries = anon ? shuffle(entries) : entries; this.anon = anon; this.ask = ask; this.votes = {};
    if (!this.voters().length) return this.tie('Nobody around to vote');
    const open = () => this.go('vote', ms, () => this.endVote()); between ? between(open) : open();
  }
  vote(pid, i) { if (this.stage !== 'vote' || this.isF(pid) || !(i === 0 || i === 1)) return; this.votes[pid] = i; if (this.voters().every(v => this.votes[v.id] != null)) this.endVote(); else this.room.push(); }
  endVote() { const t = [0, 0]; Object.values(this.votes).forEach(i => t[i]++); this.tally = t; const w = t[0] === t[1] ? null : this.entries[t[0] > t[1] ? 0 : 1].by; if (w) this.won && this.won(w); this.go('tally', this.tallyMs || 8500, () => w ? this.finish(w, `${Math.max(...t)} to ${Math.min(...t)}`) : this.tie('Dead even vote')); }
  voteView(pid) { if (!this.entries || !['show', 'vote', 'tally'].includes(this.stage)) return {}; const show = !this.anon || this.stage === 'tally'; return { ask: this.ask, entries: this.entries.map(e => ({ ...e, by: show ? e.by : null })), myVote: this.votes[pid] ?? null, votedN: Object.keys(this.votes).length, votersN: this.voters().length, tally: this.stage === 'tally' ? this.tally : null }; }
}

/* ---------- 1v1 Gunfight ---------- */
const WEP = [{ d: 32, h: 1.4, gap: 88, far: 16 }, { d: 24, h: 1.35, gap: 54, far: 9 }, { d: 18, h: 1.2, gap: 180, far: 7, n: 10 }, { d: 100, h: 1.5, gap: 1100, far: 60 }, { d: 0, h: 1, gap: 0, far: 0 }, { d: 34, h: 1.5, gap: 130, far: 11 }];
class Gunfight extends Mini {
  static id = 'fps'; static title = '1v1 Gunfight'; static bets = true; static sab = ['flip', 'shake', 'ink'];
  static rules = 'First to 3 kills. When you die you have 5 seconds to pick a gun. Do nothing and you keep the one you had. Headshots hurt more.';
  start() {
    const z = v => ({ [this.a]: v, [this.b]: v }); this.k = z(0); this.hp = z(100); this.hitAt = z(0); this.dead = z(0); this.safe = z(0); this.last = z(0); this.dmg = z(0); this.cls = {}; this.died = z(0); this.eq = {}; this.had = { [this.a]: new Set(), [this.b]: new Set() }; this.eqT = {}; this.roll(this.a); this.roll(this.b);
    this.map = ((typeof process !== 'undefined' && process.env.PARANOIA_MAP) || '') || pick(['market', 'dock', 'pit', 'showers']); this.go('pick', 12000, () => this.count());
  }
  count() { for (const p of [this.a, this.b]) if (this.cls[p] == null) this.cls[p] = rnd(5); this.load(() => this.go('count', 3800, () => this.go('play', 90000, () => this.time()))); }
  time() { const x = this.k[this.a], y = this.k[this.b]; if (x !== y) return this.finish(x > y ? this.a : this.b, `${Math.max(x, y)} to ${Math.min(x, y)}`); const p = Math.round(this.dmg[this.a]), q = Math.round(this.dmg[this.b]); p === q ? this.tie('Tied on kills and damage') : this.finish(p > q ? this.a : this.b, `Tied on kills, ${Math.max(p, q)} damage to ${Math.min(p, q)}`); }
  cur(id) { const s = this.now - this.hitAt[id] - 4000; return Math.min(100, this.hp[id] + Math.max(0, s) * .03); }
  roll(p) { const k = pick(['frag', 'knife', 'thermite', 'flash', 'mine', 'glass']); this.eq[p] = k; this.had[p].add(k); return k; }
  hurt(by, who, d, how) {
    const now = this.now; if (this.stage !== 'play' || d <= 0 || now < this.dead[who] || now < this.safe[who]) return;
    const left = this.cur(who), took = Math.min(left, d); this.hp[who] = left - d; this.hitAt[who] = now; if (by !== who) this.dmg[by] += took;
    if (this.hp[who] > .5) return this.cast({ e: 'hp', who, by, hp: Math.ceil(this.hp[who]), head: how === 'head' });
    const sc = by === who ? this.other(who) : by; this.k[sc]++; const ne = this.roll(who); this.hp[who] = 100; this.hitAt[who] = 0; this.died[who] = now; this.dead[who] = now + 5000; this.safe[who] = now + 6100;
    this.cast({ e: 'kill', by, who, how, k: this.k, eq: { [who]: ne }, cls: { [who]: this.cls[who] } }); this.room.push(); if (this.k[sc] >= 3) { this.stage = 'end'; this.room.after(2200, () => this.finish(sc, `3 to ${this.k[this.other(sc)]}`)); }
  }
  // where everyone is, so a bot can look for you
  rt(pid, d) { if (d[0] === 'p') (this.pos || (this.pos = {}))[pid] = { x: clamp(num(d[1]), -40, 40), y: clamp(num(d[2]), -4, 20), z: clamp(num(d[3]), -40, 40) }; }
  msg(pid, m) {
    if (!this.isF(pid)) return;
    // Lethal and tactical gear. Each kind hurts in its own way; rate limits keep spam out.
    if (m.a === 'eq' && this.stage === 'play') { const k = m.k, H = this.had[pid], now = this.now, last = this.eqT[pid + k] || 0, foe2 = this.other(pid), fall = (d, R, D) => (Number.isFinite(d) && d < R ? D * (1 - d / R) : 0);
      if (k === 'frag' && H.has('frag') && now - last > 600) { this.eqT[pid + k] = now; const e = fall(m.f, 5.2, 150), sf = fall(m.s, 5.2, 150) * .6; if (e) this.hurt(pid, foe2, e, 'frag'); if (sf) this.hurt(pid, pid, sf, 'frag'); }
      if (k === 'knife' && H.has('knife') && now - last > 600) { this.eqT[pid + k] = now; this.hurt(pid, foe2, 100, 'knife'); }
      if (k === 'burn' && H.has('thermite') && now - last > 380) { this.eqT[pid + k] = now; this.hurt(pid, foe2, 11, 'burn'); }
      if (k === 'mine' && H.has('mine') && now - last > 600) { this.eqT[pid + k] = now; const e = fall(m.f, 3.8, 130), sf = fall(m.s, 3.8, 130) * .6; if (e) this.hurt(pid, foe2, e, 'mine'); if (sf) this.hurt(pid, pid, sf, 'mine'); }
      if (k === 'glass' && this.had[foe2].has('glass') && now - last > 480) { this.eqT[pid + k] = now; this.hurt(foe2, pid, 4, 'glass'); }
      return; }
    if (m.a === 'class' && this.stage === 'play' && this.now < this.dead[pid] && Number.isInteger(m.c) && m.c >= 0 && m.c < 5) { this.cls[pid] = m.c; this.dead[pid] = Math.min(this.dead[pid], Math.max(this.died[pid] + 2000, this.now + 100)); this.safe[pid] = this.dead[pid] + 1100; this.cast({ e: 'up', who: pid, c: m.c, ms: Math.max(0, this.dead[pid] - this.now) }); return; }
    if (m.a === 'class' && this.stage === 'pick' && Number.isInteger(m.c) && m.c >= 0 && m.c < 5) { this.cls[pid] = m.c; if (this.cls[this.other(pid)] != null) this.count(); else this.room.push(); return; }
    if (this.stage !== 'play' || (this.now < this.dead[pid] && this.now > this.died[pid] + 150)) return; const foe = this.other(pid), me = this.cls[pid];
    if (m.a === 'hit') { const w = m.w === 5 ? 5 : me, q = WEP[w]; if (!q.d || this.now - this.last[pid] < q.gap * .7) return; this.last[pid] = this.now; const dist = clamp(num(m.d), 0, 60), n = q.n ? clamp(m.n | 0, 1, q.n) : 1, fall = dist > q.far ? Math.max(.45, 1 - (dist - q.far) * .07) : 1; this.hurt(pid, foe, q.d * n * fall * (m.h ? q.h : 1), m.h ? 'head' : 'gun'); }
    else if (m.a === 'boom' && me === 4 && this.now - this.last[pid] > 350) { this.last[pid] = this.now; const f = d => (Number.isFinite(d) && d < 4.8 ? 190 * (1 - d / 5.6) : 0); const s = f(m.s) * .6, e = f(m.f); if (e) this.hurt(pid, foe, e, 'boom'); if (s) this.hurt(pid, pid, s, 'boom'); }
  }
  view(pid) { return { ...this.base(), map: this.map, eq: this.eq, k: this.k, cls: this.stage === 'pick' ? { [pid]: this.cls[pid] } : this.cls, ready: Object.keys(this.cls).length, dmg: { [this.a]: Math.round(this.dmg[this.a]), [this.b]: Math.round(this.dmg[this.b]) } }; }
}

/* ---------- Last Night: one horde, two players, the server runs the zombies ---------- */
/* ---------- where zombies and bots can walk: every spot in a map has one or more floors, joined by steps, climbs and drops ---------- */
const LOBBY = require('./lobbydata.json'), ZMAPS = { park: { id: 'park', flat: true, px: PARK.hx - .4, pz: PARK.hz - .4, ...PARK }, lobby: LOBBY };
const GS = .5, SO = .45, inB = (b, x, z, r) => { let u = x - b.x, v = z - b.z; if (b.r) { const c = Math.cos(b.r), s = Math.sin(b.r); [u, v] = [u * c - v * s, u * s + v * c]; } return Math.abs(u) < b.w / 2 + r && Math.abs(v) < b.d / 2 + r; };
class Nav {
  constructor(M) {
    const N = this; N.M = M; N.gw = Math.round(M.hx * 2 / GS) + 1; N.gh = Math.round(M.hz * 2 / GS) + 1; N.B = M.boxes.filter(b => b.k !== 'air'); N.at = []; const X = N.x = [], Z = N.z = [], H = N.h = [], cl = [];
    for (let j = 0; j < N.gh; j++) for (let i = 0; i < N.gw; i++) { const x = i * GS - M.hx, z = j * GS - M.hz, L = []; N.at.push(L); let c = [[0, 0]]; if (!M.flat) for (const b of N.B) if (!b.soft && b.h < 3.5 && inB(b, x, z, 0)) c.push([b.h, b.cl ? 1 : 0]); c = c.filter(([y], q) => !c.some(([v], w) => w !== q && (v > y ? v - y <= SO : v === y && w < q))); for (const [y, k] of c) if (!N.hit(x, z, .3, y)) { L.push(X.length); X.push(x); Z.push(z); H.push(y); cl.push(k); } }
    const n = X.length; N.out = Array.from({ length: n }, () => []); N.back = Array.from({ length: n }, () => []); const near = (a, m) => Math.abs(H[a] - H[m]) <= SO + .05 || ((cl[a] || cl[m]) && Math.abs(H[a] - H[m]) <= .9), cellOf = (i, j) => (i < 0 || j < 0 || i >= N.gw || j >= N.gh ? [] : N.at[j * N.gw + i]);
    for (let j = 0; j < N.gh; j++) for (let i = 0; i < N.gw; i++) for (const a of cellOf(i, j)) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (!u && !v) continue; for (const m of cellOf(i + u, j + v)) { if (near(a, m)) { if (u && v && !(cellOf(i + u, j).some(q => near(a, q)) && cellOf(i, j + v).some(q => near(a, q)))) continue; } else if (u && v || H[m] >= H[a] || H[a] - H[m] > 3.6 || M.flat || N.hit(X[a] + u * .25, Z[a] + v * .25, .12, H[a]) || N.hit(X[m], Z[m], .2, H[a] - .3) || cellOf(i + u, j + v).some(q => H[q] > H[m] && H[q] <= H[a] + SO)) continue; N.out[a].push([m, u && v ? 1 : 0]); if (!(u && v)) N.back[m].push(a); } }
  }
  // does a body this wide, standing at this height, touch anything it can't step or climb over?
  hit(x, z, r, y = 0) { if (this.M.flat) return this.B.some(b => inB(b, x, z, r)); return this.B.some(b => !b.cl && y < b.h - SO - .01 && (b.b == null || y + 1.7 > b.b) && inB(b, x, z, r)); }
  floor(x, z, y = 0) { if (this.M.flat) return 0; let f = 0; for (const b of this.B) if (!b.soft && b.h > f && b.h <= y + (b.cl ? .95 : SO + .05) && inB(b, x, z, 0)) f = b.h; return f; }
  node(x, z, y = 0) { const i = clamp(Math.round((x + this.M.hx) / GS), 0, this.gw - 1), j = clamp(Math.round((z + this.M.hz) / GS), 0, this.gh - 1); let b = -1, bs = 1e9; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (i + u < 0 || j + v < 0 || i + u >= this.gw || j + v >= this.gh) continue; for (const n of this.at[(j + v) * this.gw + i + u]) { const dy = this.h[n] - y, s = Math.hypot(this.x[n] - x, this.z[n] - z) + (dy > .6 ? 9 : 0) + Math.abs(dy) * 2; if (s < bs) { bs = s; b = n; } } } return b; }
  flow(x, z, y = 0) { const d = new Int16Array(this.x.length).fill(-1), s = this.node(x, z, y); if (s < 0) return d; const q = [s]; d[s] = 0; for (let h = 0; h < q.length; h++) for (const n of this.back[q[h]]) if (d[n] < 0) { d[n] = d[q[h]] + 1; q.push(n); } return d; }
  // the best next spot from here, or null when you're already there
  next(f, x, z, y = 0) { const n = this.node(x, z, y); if (n < 0) return null; let best = f[n] < 0 ? 9999 : f[n], g = -1; for (const [m, dg] of this.out[n]) { if (f[m] < 0) continue; const w = f[m] + (dg ? .4 : 0); if (w < best) { best = w; g = m; } } return g < 0 ? null : { x: this.x[g], z: this.z[g], y: this.h[g] }; }
  sees(a, b) { const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / .25), y0 = (a.y || 0) + 1.4, y1 = (b.y || 0) + 1.1; for (let s = 1; s < n; s++) { const t = s / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = y0 + (y1 - y0) * t; if (this.B.some(q => !q.soft && (this.M.flat || y < q.h) && y > (q.b || 0) && inB(q, x, z, .02))) return false; } return true; }
}
const NAVS = {}, navOf = id => NAVS[id] || (NAVS[id] = new Nav(ZMAPS[id]));
const GUNS = [0, 1, 2], AMMO = [60, 70, 14];
class Zombies extends Mini {
  static id = 'zombies'; static title = 'Last Night'; static bets = true; static sab = ['flip', 'shake', 'ink'];
  static rules = 'One horde, two of you. Grab guns, grab drops, outlive the other one.';
  start() {
    const env = (typeof process !== 'undefined' && process.env.PARANOIA_ZMAP) || ''; this.map = ZMAPS[env] ? env : pick(Object.keys(ZMAPS)); const M = this.M = ZMAPS[this.map]; this.nav = navOf(this.map); const z = v => ({ [this.a]: v, [this.b]: v }); this.kl = z(0); this.hp = z(150); this.gun = z(5); this.pos = { [this.a]: { x: M.players[0][0], z: M.players[0][1], y: 0 }, [this.b]: { x: M.players[1][0], z: M.players[1][1], y: 0 } };
    this.Z = []; this.id = 1; this.items = []; this.bait = null; this.last = z(0); this.spots = shuffle(M.guns); this.sp = 0; this.gt = 0; for (let i = 0; i < 5; i++) this.drop('gun', this.spots[i][0], this.spots[i][1], GUNS[i % 3], this.spots[i][2]);
    this.load(() => this.go('count', 4200, () => { this.t0 = this.now; this.tk = this.now; for (let i = 0; i < 6; i++) this.spawn(); this.every(66, () => this.tick()); this.go('play', 60000, () => { const x = this.kl[this.a], y = this.kl[this.b]; x === y ? this.tie('Same kills, both alive') : this.finish(x > y ? this.a : this.b, `${Math.max(x, y)} kills to ${Math.min(x, y)}`); }); }));
  }
  drop(k, x, z, g, y) { this.items.push({ i: this.id++, k, x: r2(x), z: r2(z), y: r2(y || 0), g, t: this.now + (k === 'gun' ? 1e9 : 11000) }); }
  spawn() { const s = this.M.spawns.filter(q => [this.a, this.b].every(p => Math.hypot(q[0] - this.pos[p].x, q[1] - this.pos[p].z) > 9)), q = pick(s.length ? s : this.M.spawns), el = (this.now - this.t0) / 1000, run = Math.random() < (el < 15 ? .08 : .22); this.Z.push({ i: this.id++, x: q[0] + Math.random() * .6 - .3, z: q[1] + Math.random() * .6 - .3, y: q[2] || 0, r: run ? 1 : 0, hp: run ? 40 : 80 + el * .6, v: run ? 4.1 + Math.random() * .5 : 1.6 + Math.random() * .5 + el * .015, cd: 0, st: 0 }); }
  tick() {
    const now = this.now, dt = Math.min(.15, (now - this.tk) / 1000); this.tk = now; if (this.stage !== 'play') return; const el = (now - this.t0) / 1000; for (const id of [this.a, this.b]) { const q = this.room.get(id); if (q && q.bot) this.bot(id, dt); }
    this.sp -= dt; if (this.sp <= 0 && this.Z.length < Math.min(30, 8 + el * .45)) { this.sp = Math.max(.35, 1.1 - el * .014); this.spawn(); }
    if (now - this.gt > 260) { this.gt = now; this.fl = {}; for (const t of [this.a, this.b]) { const q = this.pos[t]; this.fl[t] = this.nav.flow(q.x, q.z, q.y); } } if (this.bait && now > this.bait.t) this.bait = null;
    for (const z of this.Z) {
      z.cd -= dt; if (z.st > 0) { z.st -= dt; continue; } let who = this.bait ? this.bait.who : null; if (!who) { const c = this.nav.node(z.x, z.z, z.y), da = c < 0 ? -1 : this.fl[this.a][c], db = c < 0 ? -1 : this.fl[this.b][c]; who = (da < 0 ? 999 : da) <= (db < 0 ? 999 : db) ? this.a : this.b; }
      const p = this.pos[who], dx = p.x - z.x, dz = p.z - z.z, D = Math.hypot(dx, dz) || 1; let mx = dx / D, mz = dz / D;
      const lvl = Math.abs((p.y || 0) - z.y) < .9; if (D > 1.6 || !lvl) { const g = this.nav.next(this.fl[who], z.x, z.z, z.y); if (g) { const bx = g.x - z.x, bz = g.z - z.z, l = Math.hypot(bx, bz); if (l > .01) { mx = bx / l; mz = bz / l; } } }
      for (const o of this.Z) { if (o === z || Math.abs(o.y - z.y) > 1) continue; const ex = z.x - o.x, ez = z.z - o.z, e = ex * ex + ez * ez; if (e < .4 && e > 1e-4) { const q = Math.sqrt(e); mx += ex / q * .55; mz += ez / q * .55; } }
      const N = this.nav, M = this.M; if (D > .95 || !lvl) { const l = Math.max(1, Math.hypot(mx, mz)), v = z.v * (z.up ? .6 : 1), sx = mx / l * v * dt, sz = mz / l * v * dt; const R = M.flat ? .27 : z.sk > .5 ? .04 : .2, ox = z.x, oz = z.z; if (!N.hit(z.x + sx, z.z, R, z.y)) z.x += sx; if (!N.hit(z.x, z.z + sz, R, z.y)) z.z += sz; z.sk = Math.hypot(z.x - ox, z.z - oz) < v * dt * .25 ? (z.sk || 0) + dt : Math.max(0, (z.sk || 0) - dt * 2); /* snagged on a corner: squeeze past */ const lx = M.hx - .4, lz = M.hz - .4; z.x = clamp(z.x, -lx, lx); z.z = clamp(z.z, -lz, lz); }
      if (!M.flat) { const f = N.floor(z.x, z.z, z.y); z.up = Math.abs(f - z.y) > .1; if (f > z.y) z.y = Math.min(f, z.y + 3.6 * dt); else if (f < z.y) { z.vy = (z.vy || 0) + 14 * dt; z.y = Math.max(f, z.y - Math.max(2.4, z.vy) * dt); } else z.vy = 0; }
      for (const t of [this.a, this.b]) { const q = this.pos[t]; if (z.cd <= 0 && Math.hypot(q.x - z.x, q.z - z.z) < 1.15 && Math.abs((q.y || 0) - z.y) < 1.1) { z.cd = z.r ? 1.1 : 1.4; this.hp[t] -= z.r ? 7 : 11; this.cast({ e: 'bite', who: t, hp: Math.max(0, Math.round(this.hp[t])), x: r2(z.x), z: r2(z.z) }); if (this.hp[t] <= 0) { this.stage = 'end'; this.cast({ e: 'dead', who: t }); this.snap(); this.room.after(2600, () => this.finish(this.other(t), `Outlived the other one by staying out of reach`)); return; } } }
    }
    for (const t of [this.a, this.b]) { const q = this.pos[t]; for (const it of this.items) if (!it.got && Math.hypot(q.x - it.x, q.z - it.z) < 1.15 && Math.abs((q.y || 0) - it.y) < 1.5) this.take(t, it); } this.items = this.items.filter(i => !i.got && i.t > now); this.snap();
  }
  take(t, it) {
    it.got = true; if (it.k === 'gun') { this.gun[t] = it.g; this.later(9000, () => { const f = this.M.guns.filter(g => !this.items.some(i => Math.hypot(i.x - g[0], i.z - g[1]) < 1)); if (f.length) { const q = pick(f); this.drop('gun', q[0], q[1], pick(GUNS), q[2]); }; }); }
    if (it.k === 'health') this.hp[t] = Math.min(150, this.hp[t] + 50); if (it.k === 'bait') this.bait = { who: this.other(t), t: this.now + 5500 };
    if (it.k === 'shock') { const q = this.pos[t]; for (const z of this.Z) { const dx = z.x - q.x, dz = z.z - q.z, d = Math.hypot(dx, dz) || 1; if (d > 7 || Math.abs((q.y || 0) - z.y) > 1.6) continue; z.st = 1.5; z.hp -= 30; for (let s = 0; s < 9; s++) { const x = z.x + dx / d * .4, y = z.z + dz / d * .4; if (this.nav.hit(x, y, .27, z.y)) break; z.x = x; z.z = y; } } this.Z = this.Z.filter(z => { if (z.hp > 0) return true; this.kl[t]++; return false; }); }
    this.cast({ e: 'take', who: t, k: it.k, g: it.g, n: it.k === 'gun' ? AMMO[it.g] : 0, hp: Math.round(this.hp[t]), x: it.x, z: it.z });
  }
  snap() { this.room.cast({ t: 'rt', f: 'z', d: ['h', this.kl[this.a], this.kl[this.b], Math.max(0, Math.round(this.hp[this.a])), Math.max(0, Math.round(this.hp[this.b])), this.bait ? this.bait.who : 0, this.items.map(i => [i.i, i.k, i.x, i.z, i.g ?? 0, i.y]), this.Z.map(z => [z.i, r2(z.x), r2(z.z), z.r, z.st > 0 ? 1 : 0, r2(z.y)])] }); }
  // A bot survivor: grab a gun, keep its distance from the horde, shoot what it can see.
  bot(id, dt) {
    const B = this.bots || (this.bots = {}), b = B[id] || (B[id] = { yaw: 0, ammo: 0, g: 5, aim: 0, wp: null, wpT: 0, ff: null, ffT: 0, ffK: '', send: 0, miss: 0 }), me = this.pos[id], now = this.now, N = this.nav, dst = q => Math.hypot(q.x - me.x, q.z - me.z) + Math.abs((q.y || 0) - (me.y || 0)) * 2;
    if (this.gun[id] !== b.g) { b.g = this.gun[id]; b.ammo = b.g === 5 ? 1e9 : AMMO[b.g]; }
    let near = null, nd = 1e9; for (const z of this.Z) { const d = dst(z); if (d < nd) { nd = d; near = z; } }
    // where to go: a gun if it only has the pistol, health if it's hurting, otherwise a spot away from the horde
    let tgt = null; const items = this.items.filter(i => !i.got), close = k => items.filter(i => i.k === k).sort((u, v) => dst(u) - dst(v))[0];
    if (this.gun[id] === 5) tgt = close('gun'); if (!tgt && this.hp[id] < 90) tgt = close('health'); if (!tgt && nd > 5) tgt = close('shock') || null;
    if (!tgt) { if (!b.wp || now > b.wpT || Math.hypot(b.wp.x - me.x, b.wp.z - me.z) < 1.5) { const opts = this.M.guns.concat(this.M.players).map(([x, z, y = 0]) => ({ x, z, y, s: Math.min(...this.Z.map(q => Math.hypot(q.x - x, q.z - z)), 30) - Math.hypot(x - me.x, z - me.z) * .25 })); opts.sort((u, v) => v.s - u.s); b.wp = opts[rnd(Math.min(3, opts.length))]; b.wpT = now + 4000 + rnd(3000); } tgt = b.wp; }
    // walk the grid toward the target, and step sideways off any zombie that gets too close
    const k = N.node(tgt.x, tgt.z, tgt.y || 0); if (b.ffK !== k || now > b.ffT) { b.ff = N.flow(tgt.x, tgt.z, tgt.y || 0); b.ffK = k; b.ffT = now + 700; }
    let mx = tgt.x - me.x, mz = tgt.z - me.z; { const g = N.next(b.ff, me.x, me.z, me.y || 0); if (g) { mx = g.x - me.x; mz = g.z - me.z; } }
    let l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
    for (const z of this.Z) { const ex = me.x - z.x, ez = me.z - z.z, e = Math.hypot(ex, ez); if (e < 3.2 && e > .01 && Math.abs(z.y - (me.y || 0)) < 1.4) { mx += ex / e * (3.2 - e) * .9; mz += ez / e * (3.2 - e) * .9; } }
    l = Math.hypot(mx, mz); const sp = 4.4, moving = l > .05 && Math.hypot(tgt.x - me.x, tgt.z - me.z) > .6;
    if (moving) { const sx = mx / l * sp * dt, sz = mz / l * sp * dt; const y = me.y || 0, P = this.M; if (!N.hit(me.x + sx, me.z, .3, y)) me.x = clamp(me.x + sx, -P.px, P.px); if (!N.hit(me.x, me.z + sz, .3, y)) me.z = clamp(me.z + sz, -P.pz, P.pz); } if (!this.M.flat) { const f = N.floor(me.x, me.z, me.y || 0); me.y = f > me.y ? Math.min(f, me.y + 4 * dt) : Math.max(f, me.y - 6 * dt); }
    // shoot the closest zombie it can see; it misses about a third of the time
    const g = this.gun[id], q = WEP[g]; let face = moving ? Math.atan2(-mx, -mz) : b.yaw;
    if (near && nd < 13 && N.sees(me, near)) { face = Math.atan2(-(near.x - me.x), -(near.z - me.z)); if (now - this.last[id] >= q.gap * 1.25 && now > b.aim) { b.aim = now + 120 + rnd(220); const hit = Math.random() < .68, head = hit && Math.random() < .2, ex = near.x + (hit ? 0 : Math.random() * 2 - 1), ez = near.z + (hit ? 0 : Math.random() * 2 - 1);
        this.room.cast({ t: 'rt', f: id, d: ['s', g, r2(ex), r2((near.y || 0) + (head ? 1.6 : 1.1)), r2(ez)] }, id); if (hit) this.msg(id, { a: 'zhit', w: g, z: [[near.i, head ? 1 : 0, q.n ? 4 + rnd(4) : 1]] }); else this.last[id] = now;
        if (g !== 5 && --b.ammo <= 0) this.msg(id, { a: 'drop' }); } }
    b.yaw += (((face - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 10);
    if (now > b.send) { b.send = now + 110; this.room.cast({ t: 'rt', f: id, d: ['p', r2(me.x), r2(me.y || 0), r2(me.z), r2(b.yaw), 0, moving ? 1 : 0, g, 0] }, id); }
  }
  rt(pid, d) { if (d[0] === 'p') this.pos[pid] = { x: clamp(num(d[1]), -this.M.px - .4, this.M.px + .4), y: num(d[2]), z: clamp(num(d[3]), -this.M.pz - .4, this.M.pz + .4) }; }
  msg(pid, m) {
    if (m.a === 'drop') { if (this.isF(pid)) this.gun[pid] = 5; return; }
    if (m.a !== 'zhit' || !this.isF(pid) || this.stage !== 'play' || !Array.isArray(m.z)) return; const w = m.w === 5 ? 5 : this.gun[pid], q = WEP[w]; if (this.now - this.last[pid] < q.gap * .6) return; this.last[pid] = this.now;
    for (const e of m.z.slice(0, 6)) { const z = this.Z.find(o => o.i === e[0]); if (!z) continue; z.hp -= q.d * 1.35 * (q.n ? clamp(e[2] | 0, 1, 8) : 1) * (e[1] ? 1.7 : 1); z.st = Math.max(z.st, .06); if (z.hp <= 0) { this.Z.splice(this.Z.indexOf(z), 1); this.kl[pid]++; this.cast({ e: 'zdead', i: z.i, by: pid, x: r2(z.x), z: r2(z.z), y: r2(z.y), h: e[1] ? 1 : 0 }); if (Math.random() < .2 && this.items.filter(i => i.k !== 'gun').length < 5) this.drop(pick(['health', 'health', 'shock', 'bait']), clamp(z.x, -this.M.px, this.M.px), clamp(z.z, -this.M.pz, this.M.pz), null, this.nav.floor(z.x, z.z, z.y)); } }
  }
  view() { return { ...this.base(), map: this.map }; }
}

/* ---------- Getaway: the answerer runs, the asker chases ---------- */
const CARS = [{ n: 'Ice cream truck', v: 23, m: 2.2, hp: 1.5 }, { n: 'Golf cart', v: 18, m: .5, hp: .55 }, { n: 'Hearse', v: 27, m: 1.6, hp: 1.15 }, { n: 'Shopping cart with an engine', v: 31, m: .4, hp: .4 }, { n: 'Monster truck', v: 26, m: 3, hp: 1.9 }, { n: 'Lawn mower', v: 16, m: .45, hp: .6 }, { n: 'Couch on wheels', v: 29, m: 1, hp: .9 }, { n: 'Bathtub on wheels', v: 25, m: .8, hp: .75 }];
const HOMES = [[126, 63], [-126, 63], [126, -63], [-126, -63], [84, 63], [-84, 63], [84, -63], [-84, -63]];
class Getaway extends Mini {
  static id = 'race'; static title = 'Getaway'; static bets = true; static sab = ['flip', 'shake', 'ink'];
  static rules = 'One runs, one chases across a bigger, meaner town: narrow streets, roadworks, parked cars, oil and a freight train. Reach the hideout or survive 2:00. The chaser wrecks you with rams and rockets.';
  start() { this.run = this.a; this.chase = this.b; this.car = { [this.a]: rnd(CARS.length), [this.b]: rnd(CARS.length) }; const r = CARS[this.car[this.run]], c = CARS[this.car[this.chase]]; this.head = Math.round(clamp(3000 + (c.v - r.v) * 110, 2200, 4200)); this.side = pick([-1, 1]); const far = HOMES.map(h => [h, Math.hypot(h[0] - this.side * 126, h[1] + 21)]).sort((p, q) => q[1] - p[1]); this.home = pick(far.slice(0, 2))[0]; this.rk = 0; this.rocks = {}; this.max = Math.round(100 * r.hp); this.hp = this.max; this.seed = rnd(1e5); this.pos = {}; this.last = 0; this.load(() => this.go('count', 5200, () => this.go('play', 120000, () => this.finish(this.run, 'Survived 2:00')))); }
  rt(pid, d) { if (d[0] === 'r') this.pos[pid] = [num(d[1]), num(d[2]), num(d[3])]; }
  msg(pid, m) {
    if (!this.isF(pid) || this.stage !== 'play') return; const p = this.pos[this.run], q = this.pos[this.chase];
    if (m.a === 'ram' && pid === this.chase && p && q && this.now - this.last > 650 && Math.hypot(p[0] - q[0], p[2] - q[2]) < 9) { this.last = this.now; const d = clamp(num(m.v), 0, 45) * .8 * Math.sqrt(CARS[this.car[this.chase]].m); if (d < 4) return; this.hp = Math.max(0, this.hp - Math.min(48, d)); this.cast({ e: 'ram', hp: Math.round(this.hp), d: Math.round(d), x: r2((p[0] + q[0]) / 2), y: r2(p[1]), z: r2((p[2] + q[2]) / 2) }); if (this.hp <= 0) { this.stage = 'end'; this.cast({ e: 'wreck', who: this.run }); this.room.after(3200, () => this.finish(this.chase, 'Wrecked them')); } }
    else if (m.a === 'train' && pid === this.run && this.stage === 'play' && this.now - (this.trT || 0) > 1500) { this.trT = this.now; this.hp = Math.max(0, this.hp - 22); this.cast({ e: 'ram', hp: Math.round(this.hp), d: 22, x: 0, y: -50, z: 0 }); if (this.hp <= 0) { this.stage = 'end'; this.cast({ e: 'wreck', who: this.run }); this.room.after(3200, () => this.finish(this.chase, 'Hit by a train')); } }
    else if (m.a === 'rocket' && pid === this.chase && q && this.now - this.rk > 3800) { this.rk = this.now; const id = this.now; this.rocks[id] = 1; this.cast({ e: 'rocket', id, x: r2(clamp(num(m.x), -400, 400)), y: r2(clamp(num(m.y), -5, 60)), z: r2(clamp(num(m.z), -400, 400)), yaw: r2(num(m.yaw)) }); }
    else if (m.a === 'rhit' && pid === this.chase && p && this.rocks[m.id] && this.now - m.id < 3200 && Math.hypot(p[0] - num(m.x), p[2] - num(m.z)) < 7) { delete this.rocks[m.id]; this.hp = Math.max(0, this.hp - 24); this.cast({ e: 'rhit', id: m.id, hp: Math.round(this.hp), x: r2(p[0]), y: r2(p[1]), z: r2(p[2]) }); if (this.hp <= 0) { this.stage = 'end'; this.cast({ e: 'wreck', who: this.run }); this.room.after(3200, () => this.finish(this.chase, 'Wrecked them')); } }
    else if (m.a === 'home' && pid === this.run && p && Math.hypot(p[0] - this.home[0], p[2] - this.home[1]) < 11) { this.stage = 'end'; this.cast({ e: 'home', who: this.run }); this.room.after(2600, () => this.finish(this.run, 'Made it to the hideout')); }
  }
  pelted(id, k) { const d = { plank: 6, chair: 12, acid: 8, piano: 30 }[k]; if (!d || id !== this.run || this.stage !== 'play') return; this.later(800, () => { if (this.stage !== 'play') return; this.hp = Math.max(0, this.hp - d); this.cast({ e: 'ram', hp: Math.round(this.hp), d, x: 0, y: -50, z: 0 }); if (this.hp <= 0) { this.stage = 'end'; this.cast({ e: 'wreck', who: this.run }); this.room.after(3200, () => this.finish(this.chase, 'The crowd finished them off')); } }); }
  view() { return { ...this.base(), run: this.run, chase: this.chase, car: this.car, head: this.head, side: this.side, home: this.home, hp: Math.round(this.hp), max: this.max, seed: this.seed }; }
}

/* ---------- Pistol Duel ---------- */
const FAKES = ['DRAMA', 'DRAIN', 'DRAKE', 'DRAFT', 'DRAG', 'BRAWL', 'DROOL', 'PRAWN', 'DRAWER'].filter(w => w !== 'DRAKE');
const PARTS = ['head', 'chest', 'gut', 'arm', 'leg'];
class Duel extends Mini {
  static id = 'duel'; static title = 'Pistol Duel'; static bets = true; static sab = ['fake', 'ink', 'shake'];
  static rules = 'Back to back at sundown. Ten paces, turn, then wait for DRAW. One hit wins the round, best of 3. Shoot early and your gun blows up, which costs you half a second.';
  start() { this.need = this.room.turn.single ? 1 : 2; this.w = { [this.a]: 0, [this.b]: 0 }; this.n = 0; this.dry = 0; this.load(() => this.ready()); }
  fresh() { this.hit = {}; this.at = {}; this.part = {}; this.jam = {}; this.sh = { [this.a]: 0, [this.b]: 0 }; this.res = null; }
  ready() { this.n++; this.fresh(); const n = this.n; this.off = rnd(1e4); this.go('walk', 4600, () => { if (this.n === n) this.ready2(); }); }
  ready2() {
    this.fresh(); const w = 2200 + rnd(4300);
    if (w > 4000 && Math.random() < .6) for (let t = 1500 + rnd(1800); t < w - 1500; t += 2300 + rnd(4200)) this.later(t, ((n, word) => () => { if (this.stage === 'ready' && this.n === n) this.cast({ e: 'fake', w: word }); })(this.n, pick(FAKES)));
    this.go('ready', w, () => { this.dAt = Date.now(); this.go('draw', 14000, () => { if (this.res) return; if (!this.sh[this.a] && !this.sh[this.b]) this.dry++; if (this.n > 6 || this.dry > 1) this.shot(pick([this.a, this.b]), 'none'); else this.ready(); }); });
  }
  msg(pid, m) {
    if (!this.isF(pid) || m.n !== this.n || this.res) return;
    const at = Array.isArray(m.at) && m.at.length === 3 ? m.at.map(v => clamp(num(v), -40, 40)) : null;
    // a click just before DRAW can land here just after it: that still counts as early
    if (m.a === 'early' && !this.jam[pid] && this.hit[pid] == null && (this.stage === 'ready' || (this.stage === 'draw' && Date.now() - this.dAt < 700))) { this.jam[pid] = true; this.cast({ e: 'early', who: pid }); }
    if (this.stage !== 'draw' || this.hit[pid] != null) return;
    if (m.a === 'miss') { this.sh[pid]++; this.cast({ e: 'miss', who: pid, at }); }
    else if (m.a === 'grab') this.cast({ e: 'grab', who: pid });
    else if (m.a === 'hit') { this.sh[pid]++; this.hit[pid] = clamp(Math.round(num(m.ms)), this.jam[pid] ? 590 : 90, 14000); this.part[pid] = PARTS.includes(m.p) ? m.p : 'chest'; this.at[pid] = at; if (this.hit[this.other(pid)] != null) this.settle(); else { const n = this.n; this.room.after(350, () => { if (this.n === n) this.settle(); }); } }
  }
  settle() { if (this.res || this.over) return; const x = this.hit[this.a] ?? 1e9, y = this.hit[this.b] ?? 1e9; if (x === y) return this.ready(); this.shot(x < y ? this.a : this.b, 'shot'); }
  shot(w, kind) { this.w[w]++; this.res = { w, kind, ms: { ...this.hit }, part: { ...this.part }, sh: { ...this.sh }, at: this.at[w] || null }; this.go('shot', kind === 'none' ? 3000 : 5600, () => this.w[w] >= this.need ? this.finish(w, kind === 'none' ? 'Both froze, so the coin picked' : `${this.w[w]} to ${this.w[this.other(w)]}`) : this.ready()); }
  view() { return { ...this.base(), n: this.n, wins: this.w, res: this.res, jam: this.jam, off: this.off, need: this.need }; }
}

/* ---------- Blackjack ---------- */
class Blackjack extends Mini {
  static id = 'blackjack'; static title = 'Blackjack'; static bets = true;
  static rules = 'One hand each. Closest to 21 without going over wins. You both choose at the same time and only see each other’s first card. Once per fight you can down a mystery drink: it adds 10 to 15 to your total, and nobody finds out how much until the end.';
  static total(h, add = 0) { let t = add, ace = 0; for (const c of h) { t += Math.min(10, c.r); if (c.r === 1) ace++; } return ace && t + 10 <= 21 ? t + 10 : t; }
  start() { const d = []; for (const s of 'SHDC') for (let r = 1; r <= 13; r++) d.push({ r, s }); this.deck = shuffle(d); const z = v => ({ [this.a]: v(), [this.b]: v() }); this.h = z(() => [this.deck.pop(), this.deck.pop()]); this.add = z(() => 0); this.done = {}; this.want = {}; for (const p of [this.a, this.b]) if (this.seen(p) === 21) this.done[p] = true; this.step(); }
  seen(p) { return Blackjack.total(this.h[p]); } // what the player can add up themselves
  T(p) { return Blackjack.total(this.h[p], this.add[p]); } // the truth, drink included
  live2() { return [this.a, this.b].filter(p => !this.done[p]); }
  // everyone still in picks at once; nothing happens until both have, or time runs out (no answer means stand)
  step() { this.want = {}; if (!this.live2().length) return this.show(); this.go('play', 8000, () => { for (const p of this.live2()) if (!this.want[p]) this.want[p] = 'stand'; this.act(); }); }
  act() { for (const p of this.live2()) { const w = this.want[p]; if (w === 'hit') this.h[p].push(this.deck.pop()); else if (w === 'drink') this.add[p] = 10 + rnd(6); else this.done[p] = true; if (this.seen(p) >= 21) this.done[p] = true; } this.step(); }
  msg(pid, m) { if (!this.isF(pid) || this.stage !== 'play' || this.done[pid] || this.want[pid] || !['hit', 'stand', 'drink'].includes(m.a) || (m.a === 'drink' && this.add[pid])) return; this.want[pid] = m.a; if (this.live2().every(p => this.want[p])) this.room.fire(); else this.room.push(); }
  show() { const s = p => (this.T(p) > 21 ? 0 : this.T(p)), x = s(this.a), y = s(this.b); this.go('show', 7000, () => { if (x === y) return this.tie(x ? `Both on ${x}` : 'Both bust'); const w = x > y ? this.a : this.b, l = this.T(this.other(w)); this.finish(w, `${this.T(w)} beats ${l > 21 ? 'a bust' : l}`); }); }
  view(pid) { const end = this.stage === 'show', hands = {}; for (const p of [this.a, this.b]) { const open = end || p === pid; hands[p] = { cards: open ? this.h[p] : this.h[p].map((c, i) => i ? { back: 1 } : c), total: end ? this.T(p) : p === pid ? this.seen(p) : null, drank: !!this.add[p], add: end ? this.add[p] : 0, done: !!this.done[p], ready: !!this.want[p] }; } return { ...this.base(), hands }; }
}

/* ---------- Voting games ---------- */
class Cringe extends Mini {
  static id = 'cringe'; static title = 'Cringe-Off'; static sab = ['horn', 'ink']; static rules = 'You both get the same cringe prompt. Each of you performs it out loud on voice, 20 seconds each, one at a time. Then the crowd votes for whoever made them suffer most. Can’t talk? You lose.';
  start() { this.prompt = pick(C.CRINGE); this.first = pick([this.a, this.b]); this.go('prep', 3000, () => { this.who = this.first; this.go('perform', 20000, () => { this.who = this.other(this.first); this.go('perform', 20000, () => this.startVote([{ by: this.a }, { by: this.b }], false, 'Who was more cringe?', null, 10000)); }); }); }
  msg(pid, m) { if (m.a === 'vote') this.vote(pid, m.i); else if (m.a === 'done' && this.stage === 'perform' && pid === this.who) this.room.fire(); }
  view(pid) { return { ...this.base(), prompt: this.prompt, who: this.stage === 'prep' ? this.first : this.who, ...this.voteView(pid) }; }
}
class Quip extends Mini {
  static id = 'quip'; static title = 'Last Laugh'; static rules = 'The crowd writes the prompt and throws things while you answer it. Funniest wins.';
  start() { this.pr = {}; this.thr = {}; if (!this.voters().length) return this.ans(); this.go('prompt', 30000, () => this.ans()); }
  ans() { const l = Object.values(this.pr); this.prompt = l.length ? pick(l) : pick(C.QUIP); this.an = {}; this.go('answer', 50000, () => this.v()); }
  v() { this.startVote([this.a, this.b].map(p => ({ by: p, text: this.an[p] || '(blank stare)' })), true, 'Which is funnier?', open => { this.i = 0; this.go('show', 4000, () => { this.i = 1; this.go('show', 4000, open); }); }); }
  msg(pid, m) {
    if (m.a === 'vote') return this.vote(pid, m.i);
    if (m.a === 'throw') { if (this.stage !== 'answer' || this.isF(pid) || !this.isF(m.id) || (this.thr[pid] || 0) >= 3 || this.an[m.id]) return; this.thr[pid] = (this.thr[pid] || 0) + 1; this.cast({ e: 'splat', by: pid, who: m.id, k: rnd(4) }); return this.room.push(); }
    const t = clean(m.text, 120); if (!t) return;
    if (this.stage === 'prompt' && !this.isF(pid)) { this.pr[pid] = t; if (this.voters().every(v => this.pr[v.id])) this.ans(); else this.room.push(); } else if (this.stage === 'answer' && this.isF(pid)) { this.an[pid] = t; if (this.an[this.a] && this.an[this.b]) this.v(); else this.room.push(); }
  }
  view(pid) { const v = this.voteView(pid); if (this.stage === 'show') v.entries = v.entries.map((e, i) => i === this.i ? e : { by: null, text: '' }); return { ...this.base(), i: this.i, prompt: this.stage === 'prompt' ? null : this.prompt, throws: 3 - (this.thr[pid] || 0), sent: !!(this.stage === 'prompt' ? this.pr[pid] : this.an && this.an[pid]), idea: this.stage === 'prompt' ? (this.idea = this.idea || {})[pid] || (this.idea[pid] = pick(C.QUIP)) : null, ...v }; }
}
const circ = (x, y, r, n = 14) => { const o = []; for (let i = 0; i <= n; i++) o.push(Math.round(x + Math.cos(i / n * 6.3) * r + rnd(9)), Math.round(y + Math.sin(i / n * 6.3) * r + rnd(9))); return o; };
const stick = () => [[0, 8, ...circ(500, 300, 110 + rnd(40))], [0, 8, ...circ(455, 280, 10, 6)], [0, 8, ...circ(548, 285, 14, 6)], [0, 8, 440, 350, 500, 340 + rnd(30), 560, 352], [0, 8, 500, 430, 495 + rnd(20), 700], [0, 8, 360 + rnd(40), 520, 500, 500, 650, 450 + rnd(120)], [0, 8, 400, 900, 500, 700, 590 + rnd(50), 905]];
class Draw extends Mini {
  static id = 'draw'; static title = 'Wanted Poster'; static rules = 'You both draw a WANTED poster of the same person in the room, from memory, in 30 seconds. Then the crowd sees both posters side by side and votes. The best poster hangs on the wall.';
  start() { this.subject = pick(this.room.players.filter(p => p.on)).id; this.dr = {}; this.go('draw', 30000, () => this.go('collect', 1500, () => this.v())); }
  v() { if (this.over || this.stage === 'vote') return; this.startVote([this.a, this.b].map(p => ({ by: p, art: this.dr[p] && this.dr[p].length ? this.dr[p] : stick() })), true, 'Whose poster is better?'); }
  won(w) { if (!this.room.turn.practice) this.room.hang(this.entries.find(e => e.by === w).art, this.subject, w); }
  msg(pid, m) { if (m.a === 'vote') return this.vote(pid, m.i); if (m.a === 'art' && this.isF(pid) && !this.dr[pid] && (this.stage === 'draw' || this.stage === 'collect') && Array.isArray(m.art)) { let left = 9000; this.dr[pid] = m.art.slice(0, 500).map(s => { if (!Array.isArray(s)) return []; const q = s.slice(0, Math.min(s.length, left)).map(v => Math.round(num(v))); left -= q.length; return q; }).filter(s => s.length >= 4); if (this.dr[this.a] && this.dr[this.b]) this.v(); else this.room.push(); } }
  view(pid) { return { ...this.base(), subject: this.subject, sent: !!this.dr[pid], ...this.voteView(pid) }; }
}
const CLOSET = [26, 24, 28, 26, 22, 24], UGLY = [[0, 25], [1, 23], [4, 21], [5, 23], [0, 24], [2, 27]]; // must match the wardrobe in closet.js
class Fit extends Mini {
  static id = 'fit'; static title = 'Fit Check'; static sab = ['force', 'ink', 'shake']; static rules = 'Thirty seconds, one closet, no theme. Then each fit walks the runway while the crowd throws things at it. The crowd votes. The winner keeps the fit.';
  start() { this.tallyMs = 8000; this.rack = CLOSET.map(n => [0, ...shuffle([...Array(n - 1).keys()].map(i => i + 1)).slice(0, 6)]); this.o = {}; this.lock = {}; this.force = {}; this.go('dress', 30000, () => this.v()); }
  base0() { return [0, 0, 0, 0, 0, 0, 1, 0, 1, 7, 1, 0]; }
  fin(p) { const f = (this.o[p] || this.base0()).slice(); if (this.force[p]) f[this.force[p][0]] = this.force[p][1]; return f; }
  v() { this.entries = shuffle([this.a, this.b].map(p => ({ by: p, fit: this.fin(p) }))); this.anon = true; this.ask = 'Whose fit is better?'; this.votes = {}; this.walkI = 0; this.walker = this.entries[0].by; this.go('walk', 9000, () => { this.walkI = 1; this.walker = this.entries[1].by; this.go('walk', 9000, () => { this.walker = null; if (!this.voters().length) return this.tie('Nobody around to vote'); this.go('show', 3600, () => this.go('vote', 25000, () => this.endVote())); }); }); }
  won(w) { if (!this.room.turn.practice) { const p = this.room.get(w); if (p) p.fit = this.entries.find(e => e.by === w).fit; } }
  sabotage(k, id) { if (k === 'force') { if (this.stage !== 'dress' || this.lock[id]) return false; this.force[id] = pick(UGLY); this.room.push(); } return true; }
  msg(pid, m) { if (m.a === 'vote') return this.vote(pid, m.i); if ((m.a === 'fit' || m.a === 'lock') && this.isF(pid) && this.stage === 'dress' && !this.lock[pid] && Array.isArray(m.fit)) { this.o[pid] = this.base0().map((_, i) => { const v = Math.round(num(m.fit[i])); return i < 6 ? (this.rack[i].includes(v) ? v : 0) : clamp(v, 0, 15); }); if (m.a === 'lock') { this.lock[pid] = true; if (this.lock[this.a] && this.lock[this.b]) this.v(); else this.room.push(); } else if (this.now - (this.sh || 0) > 250) { this.sh = this.now; this.room.cast({ t: 'ev', e: 'shade', who: pid, fit: this.fin(pid) }, pid); } } }
  view(pid) { return { ...this.base(), rack: this.rack, force: this.isF(pid) ? this.force[pid] || null : null, sent: !!this.lock[pid], walk: this.stage === 'walk' ? { i: this.walkI, fits: this.entries.map(e => e.fit), mine: this.entries[this.walkI].by === pid } : null, ...this.voteView(pid) }; }
}

/* ---------- The quiet one ---------- */
class Knife extends Mini {
  static id = 'knife'; static title = ''; static rules = ''; static sab = ['lights']; static secret = true;
  static SPOTS = [[0, -3.8], [0, 3.8], [-10, -7.5], [10, 7.5], [-3, 7.6], [3, -7.6], [-10.5, 3], [10.5, -3]];
  static GLASS = [[-4, -1], [4, 1], [-11, -5], [11, 5], [-7, 1], [7, -1], [-2, -8], [5, 7.8], [-5, 7.8], [2, -6.2], [-11.5, 8], [11.5, -8], [0, -2.4], [0, 2.4], [-1, 5.5], [1, -5.2]];
  start() { const ft = this.room.turn && this.room.turn.fakeId && GAMES_REF[this.room.turn.fakeId]; this.fake = ft ? ft.title : pick(['Blackjack', 'Getaway', 'Pistol Duel', 'Last Night', '1v1 Gunfight']); this.spot = pick(Knife.SPOTS); this.holder = null; this.pos = {}; this.side = rnd(2); this.shv = {}; this.swing = null; this.gid = 0; this.glass = shuffle(Knife.GLASS.slice()).slice(0, 9).map(([x, z]) => ({ id: this.gid++, x, z })); this.carry = {}; this.hits = {}; this.go('fake', 3400, () => this.load(() => this.go('count', 2600, () => this.go('play', 90000, () => this.go('lit', 90000, () => this.holder ? this.finish(this.holder, 'Held the knife to the end') : this.tie('Nobody finished it')))))); }
  live() { return this.stage === 'play' || this.stage === 'lit'; }
  rt(pid, d) { if (d[0] === 'p') this.pos[pid] = [clamp(num(d[1]), -12.8, 12.8), clamp(num(d[2]), -8.8, 8.8)]; }
  respawn() { const P = Object.values(this.pos), free = Knife.GLASS.filter(([x, z]) => !this.glass.some(g => Math.hypot(g.x - x, g.z - z) < 1) && P.every(p => Math.hypot(p[0] - x, p[1] - z) > 3)); if (!free.length || !this.live()) return; const [x, z] = pick(free); this.glass.push({ id: this.gid++, x, z }); this.room.push(); }
  msg(pid, m) {
    if (!this.isF(pid) || !this.live()) return; const foe = this.other(pid), p = this.pos[pid], q = this.pos[foe], D = p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 99; if (!p) return;
    if (m.a === 'grab' && !this.holder && this.now > (this.lock || 0) && Math.hypot(p[0] - this.spot[0], p[1] - this.spot[1]) < 1.9) { this.holder = pid; this.carry[pid] = 0; this.room.push(); }
    else if (m.a === 'pick' && this.holder !== pid && (this.carry[pid] || 0) < 2) { const g = this.glass.find(g => g.id === m.id); if (g && Math.hypot(p[0] - g.x, p[1] - g.z) < 1.8) { this.glass = this.glass.filter(x => x !== g); this.carry[pid] = (this.carry[pid] || 0) + 1; this.room.push(); } }
    else if (m.a === 'toss' && this.holder !== pid && this.carry[pid] > 0) { this.carry[pid]--; this.later(9000, () => this.respawn()); let dx = num(m.dx), dz = num(m.dz); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let hit = false, end = [r2(clamp(p[0] + dx * 9, -12.8, 12.8)), r2(clamp(p[1] + dz * 9, -8.8, 8.8))]; if (q) { const rx = q[0] - p[0], rz = q[1] - p[1], along = rx * dx + rz * dz, perp = Math.abs(rx * dz - rz * dx); if (along > 0 && along < 11 && perp < .8 + along * .03 && m.clear) { hit = true; end = [r2(q[0]), r2(q[1])]; } else if (m.stop > 0) end = [r2(p[0] + dx * clamp(num(m.stop), .5, 9)), r2(p[1] + dz * clamp(num(m.stop), .5, 9))]; } const on = hit && this.holder === foe; if (on) { this.hits[pid] = (this.hits[pid] || 0) + 1; if (this.swing) this.swing.broke = true; } this.cast({ e: 'glass', by: pid, who: foe, hit, on, n: this.hits[pid] || 0, from: [r2(p[0]), r2(p[1])], to: end }); this.room.push(); if (on && this.hits[pid] >= 3) { this.stage = 'end'; this.cast({ e: 'cut', by: pid, who: foe }); this.room.after(2800, () => this.finish(pid, 'Three shards of glass. They dropped it.')); } }
    else if (m.a === 'stab' && this.holder === pid && !this.swing) { const s = this.swing = { by: pid }; this.cast({ e: 'swing', who: pid }); this.later(480, () => { this.swing = null; if (s.broke || this.holder !== pid || !this.live()) return; const a = this.pos[pid], b = this.pos[foe]; if (a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.1) { this.stage = 'end'; this.cast({ e: 'stab', by: pid, who: foe }); this.room.after(2800, () => this.finish(pid, 'Found them in the dark')); } }); }
    else if (m.a === 'shove' && this.holder !== pid && this.now > (this.shv[pid] || 0)) { this.shv[pid] = this.now + 1800; const ok = D < 2.2, drop = ok && this.swing && this.holder === foe; this.cast({ e: 'shove', by: pid, who: foe, ok, drop: !!drop }); if (drop) { this.swing.broke = true; this.holder = null; this.spot = Knife.SPOTS.slice().sort((u, v) => Math.hypot(u[0] - q[0], u[1] - q[1]) - Math.hypot(v[0] - q[0], v[1] - q[1]))[rnd(2)]; this.lock = this.now + 700; this.room.push(); } }
  }
  view(pid) { return { ...this.base(), fake: this.fake, side: this.side, spot: this.spot, held: !!this.holder && !this.isF(pid), holder: this.isF(pid) && this.holder !== pid ? null : this.holder, gone: !!this.holder && this.isF(pid) && this.holder !== pid, glass: this.glass, carry: this.carry[pid] || 0, hits: this.hits }; }
}

// Rift Duel: an original arena mode. Pick a drink for your opponent at the table, then fight with swords, rift portals and jetpacks.
const DRINKS = ['salts', 'booze', 'poison', 'pills'];
class Rift extends Mini {
  static id = 'rift'; static title = 'Rift Duel'; static bets = true; static sab = ['flip', 'shake', 'ink'];
  static rules = 'Race to the table and grab the worst drink for the other player. Then the bridges drop. Tap a gate far away, run into any gate, and you come out there. Swords only, best of 3.';
  static SP = [[-22, 0], [22, 0]]; static GATES = 12; static ROUND = 45000;
  start() { const z = v => ({ [this.a]: v, [this.b]: v }); this.k = z(0); this.need = this.room.turn.single ? 1 : 2; this.n = 0; this.drink = {}; this.fresh(); this.load(() => this.go('table', 15000, () => this.poured())); }
  fresh() { const z = v => ({ [this.a]: v, [this.b]: v }); this.max = z(100); for (const p of [this.a, this.b]) if (this.drink[p] === 'pills') this.max[p] = 125; this.hp = { ...this.max }; this.dmg = z(0); this.cd = z(0); this.safe = z(0); this.wp = z(0); this.out = z(0); this.pos = {}; this.won = null; this.exit = { [this.a]: 4, [this.b]: 5 }; }
  // whoever never grabbed one hands over a random drink from what is left
  poured() { for (const p of [this.a, this.b]) if (!this.drink[p]) { const t = this.drink[this.other(p)]; this.drink[p] = pick(DRINKS.filter(d => d !== t)); } this.count(); }
  count() { this.n++; this.fresh(); this.go('count', this.n > 1 ? 3000 : 4600, () => { this.go('play', Rift.ROUND, () => this.time()); this.tick(this.n); }); }
  tick(n) { if (this.over || this.stage !== 'play' || n !== this.n) return; for (const p of [this.a, this.b]) if (this.drink[p] === 'poison') { this.hp[p] -= 1; if (this.hp[p] <= 0) return this.round(this.other(p), 'poison'); if (Math.round(this.hp[p]) % 5 === 0) this.cast({ e: 'hp', who: p, hp: Math.ceil(this.hp[p]) }); } this.later(1000, () => this.tick(n)); }
  // out of time: whoever did more damage takes it, then whoever has more health left
  time() { const x = this.dmg[this.a], y = this.dmg[this.b], h = this.hp[this.a] / this.max[this.a], q = this.hp[this.b] / this.max[this.b]; this.round(x !== y ? (x > y ? this.a : this.b) : h !== q ? (h > q ? this.a : this.b) : null, 'time'); }
  round(w, how) {
    if (this.stage !== 'play') return; if (w) this.k[w]++; this.won = { w, how }; const l = w && this.other(w); this.cast({ e: 'round', w, l, how, k: this.k });
    this.go('over', 3200, () => { const x = this.k[this.a], y = this.k[this.b]; if (w && this.k[w] >= this.need) return this.finish(w, `${this.k[w]} to ${this.k[l]}`); if (!this.dmg[this.a] && !this.dmg[this.b]) this.dry = (this.dry || 0) + 1; if (this.n >= 5 || this.dry > 1) return x === y ? this.tie('Dead even') : this.finish(x > y ? this.a : this.b, `${Math.max(x, y)} to ${Math.min(x, y)}`); this.count(); });
  }
  rt(pid, d) { if (d[0] === 'p') this.pos[pid] = { x: clamp(num(d[1]), -30, 30), y: clamp(num(d[2]), -12, 30), z: clamp(num(d[3]), -30, 30) }; }
  msg(pid, m) {
    if (!this.isF(pid)) return; const foe = this.other(pid), now = this.now;
    if (m.a === 'pick' && this.stage === 'table' && DRINKS.includes(m.k) && !this.drink[foe] && this.drink[pid] !== m.k) { this.drink[foe] = m.k; this.cast({ e: 'took', who: pid, k: m.k }); if (this.drink[pid]) this.room.after(900, () => { if (this.stage === 'table') this.count(); }); this.room.push(); return; }
    if (this.stage !== 'play' || m.n !== this.n) return;
    if (m.a === 'hit') {
      const a = this.pos[pid], b = this.pos[foe]; if (!a || !b || now < this.cd[pid] || now < this.out[pid] || now < this.safe[foe]) return; if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 3.8) return; this.cd[pid] = now + 380;
      const rift = now - this.wp[pid] < 2300, big = rift || !!m.plunge, dmg = big ? 50 : 34; if (rift) this.wp[pid] = 0; this.hp[foe] -= dmg; this.dmg[pid] += dmg; this.cast({ e: 'hp', who: foe, by: pid, hp: Math.max(0, Math.ceil(this.hp[foe])), rift, plunge: !!m.plunge }); if (this.hp[foe] <= 0) this.round(pid, rift ? 'rift' : m.plunge ? 'plunge' : 'sword');
    }
    if (m.a === 'exit' && Number.isInteger(m.pn) && m.pn >= 0 && m.pn < Rift.GATES && this.exit[pid] !== m.pn) { this.exit[pid] = m.pn; this.cast({ e: 'exit', who: pid, pn: m.pn }); }
    if (m.a === 'warp' && now - this.wp[pid] > 350) { this.wp[pid] = now; this.cast({ e: 'warp', who: pid, pn: this.exit[pid] }); }
    // a fall hurts, and puts you back on your own island
    if (m.a === 'fall' && now > this.out[pid]) { this.out[pid] = now + 1100; this.safe[pid] = now + 2300; this.hp[pid] -= 34; this.cast({ e: 'fell', who: pid, hp: Math.max(0, Math.ceil(this.hp[pid])) }); if (this.hp[pid] <= 0) this.round(foe, 'void'); }
    if (m.a === 'trip') this.cast({ e: 'trip', who: pid }, pid);
  }
  view(pid) { const show = this.stage !== 'load' && this.stage !== 'table'; return { ...this.base(), n: this.n, k: this.k, need: this.need, won: this.won, exit: this.exit, hp: Object.fromEntries([this.a, this.b].map(p => [p, Math.max(0, Math.ceil(this.hp[p]))])), max: this.max, took: { [this.a]: this.drink[this.b] || null, [this.b]: this.drink[this.a] || null }, drink: show ? this.drink : {} }; }
}
const GAMES_REF = { duel: Duel, blackjack: Blackjack, race: Getaway, zombies: Zombies, fps: Gunfight, rift: Rift };
/* ---------- Dead Weight: one giant revolver, six chambers, alternate pulls ---------- */
class DeadWeight extends Mini {
  static id = 'roulette'; static title = 'Dead Weight'; static bets = true; static sab = [];
  static rules = 'One giant revolver, six chambers, one bullet. Take turns: lift it, pull the trigger once, pass it across. The crowd can pay $150 to slip in another bullet (3 at most). Everyone sees how many are loaded, nobody sees where. Last one in their chair wins.';
  static PRICE = 150; static MAX = 3;
  start() { this.ch = [0, 0, 0, 0, 0, 0]; this.ch[rnd(6)] = 1; this.pos = 0; this.fired = []; this.extra = 0; this.buys = {}; this.pulls = { [this.a]: 0, [this.b]: 0 }; this.res = null; this.who = pick([this.a, this.b]); this.t = 0; this.load(() => this.go('intro', 5200, () => this.turn())); }
  left() { let n = 0; for (let i = this.pos; i < 6; i++) n += this.ch[i]; return n; }
  turn() { this.t++; this.aimAt = this.now; const t = this.t; this.go('aim', 11000, () => { if (this.t === t && this.stage === 'aim') { this.cast({ e: 'slow', who: this.who }); this.pull(); } }); }
  pull() { if (this.stage !== 'aim') return; this.go('hammer', 2300, () => this.reveal()); }
  reveal() { const live = !!this.ch[this.pos], who = this.who; this.fired.push(this.pos); this.pos++; this.pulls[who]++; this.res = { live, who, n: this.fired.length };
    if (live) this.go('bang', 5600, () => this.finish(this.other(who), `${this.room.players.find(p => p.id === who)?.name || 'They'} lost on pull ${this.fired.length}`));
    else this.go('click', 2600, () => { this.who = this.other(who); this.res = null; this.turn(); }); }
  msg(pid, m) {
    if (m.a === 'pull') { if (pid === this.who && this.stage === 'aim' && this.now - this.aimAt > 1400) this.pull(); return; }
    if (m.a === 'load') { const T = this.room.turn, p = this.room.players.find(q => q.id === pid); if (!p || this.isF(pid) || !['intro', 'aim', 'click'].includes(this.stage) || this.extra >= DeadWeight.MAX) return; if (this.now - (this.buys[pid] || 0) < 700) return;
      const free = []; for (let i = this.pos; i < 6; i++) if (!this.ch[i]) free.push(i); if (free.length < 2) return; // always leave at least one empty chamber
      if (!T.practice) { if (p.score < DeadWeight.PRICE) return; this.room.pay(pid, -DeadWeight.PRICE); const st = this.room.st && this.room.st(pid); if (st) st.spent += DeadWeight.PRICE; }
      this.buys[pid] = this.now; this.ch[pick(free)] = 1; this.extra++; this.cast({ e: 'load', by: pid, n: this.left(), extra: this.extra }); this.room.push(); }
  }
  view() { const free = []; for (let i = this.pos; i < 6; i++) if (!this.ch[i]) free.push(i); return { ...this.base(), who: this.who, pos: this.pos, fired: this.fired, n: this.left(), extra: this.extra, max: DeadWeight.MAX, price: DeadWeight.PRICE, canLoad: this.extra < DeadWeight.MAX && free.length >= 2, res: this.res, pulls: this.pulls, t: this.t }; }
}

/* ---------- Bitter Pill (secret): abducted onto a neon game show, two pills, one poisoned ---------- */
class Pill extends Mini {
  static id = 'pill'; static title = ''; static rules = ''; static sab = []; static secret = true;
  start() { const ft = this.room.turn && this.room.turn.fakeId && GAMES_REF[this.room.turn.fakeId]; this.fake = ft ? ft.title : pick(['Blackjack', 'Getaway', 'Pistol Duel', 'Last Night', '1v1 Gunfight']);
    this.dealer = pick([this.a, this.b]); this.taker = this.other(this.dealer); this.poison = rnd(2); this.offer = null; this.swap = null; this.loser = null;
    this.go('fake', 3400, () => this.load(() => this.go('grab', 7200, () => this.go('wake', 6000, () => this.offerStage())))); }
  offerStage() { this.go('offer', 60000, () => { if (this.offer == null) { this.offer = rnd(2); this.cast({ e: 'auto', who: this.dealer }); } this.decide(); }); }
  decide() { this.go('decide', 90000, () => { if (this.swap == null) { this.swap = false; this.cast({ e: 'auto', who: this.taker }); } this.gulp(); }); }
  gulp() { this.go('swallow', 5200, () => { const tp = this.swap ? 1 - this.offer : this.offer; this.loser = tp === this.poison ? this.taker : this.dealer; this.go('reveal', 8000, () => { const w = this.other(this.loser), nm = id => (this.room.players.find(p => p.id === id) || {}).name || '?'; this.finish(w, this.loser === this.taker ? (this.swap ? `${nm(this.loser)} swapped into the poison` : `${nm(this.loser)} trusted ${nm(w)}`) : (this.swap ? `${nm(w)} swapped and lived` : `${nm(this.loser)}’s bluff backfired`)); }); }); }
  msg(pid, m) { if (m.a === 'offer' && pid === this.dealer && this.stage === 'offer' && (m.i === 0 || m.i === 1)) { this.offer = m.i; this.cast({ e: 'offer', i: m.i }); this.decide(); }
    else if ((m.a === 'keep' || m.a === 'swap') && pid === this.taker && this.stage === 'decide') { this.swap = m.a === 'swap'; this.cast({ e: m.a }); this.gulp(); } }
  view(pid) { const rev = this.stage === 'reveal'; return { ...this.base(), fake: this.fake, dealer: this.dealer, taker: this.taker, offer: this.offer, swap: this.swap, poison: pid === this.dealer || rev ? this.poison : null, loser: rev ? this.loser : null }; }
}

module.exports = { stick, GAMES: { duel: Duel, blackjack: Blackjack, cringe: Cringe, quip: Quip, draw: Draw, fit: Fit, fps: Gunfight, zombies: Zombies, race: Getaway, knife: Knife, rift: Rift, roulette: DeadWeight, pill: Pill }, Nav, CARS, rnd, pick, shuffle, clean, num, clamp };
