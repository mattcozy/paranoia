'use strict';
// Bots with bodies: Gunfight, Rift Duel, Getaway and the knife game.
// Each one is a little simulated player. It moves about 15 times a second and acts only by sending the same
// messages a real screen sends, so the server checks every shot, swing and ram exactly like a person's.
const D = require('./botdata.json');
const { Nav, pick, rnd, clamp } = require('./games');
const r2 = v => Math.round(v * 100) / 100, R = Math.random, between = (a, b) => a + R() * (b - a), TAU = Math.PI * 2;
const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }, turn = (a, b, k) => a + clamp(wrap(b - a), -k, k);
// The shared walk grid can plan a drop onto ground that is still covered by the ledge above it. Take those out.
function tidy(n) { if (n.M.flat) return n; n.back.forEach(b => { b.length = 0; }); n.out.forEach((o, a) => { n.out[a] = o.filter(([m, dg]) => { if (n.h[a] - n.h[m] > 1 && n.floor(n.x[m], n.z[m], n.h[a]) > n.h[m] + .5) return false; if (!dg) n.back[m].push(a); return true; }); }); return n; }
const NAVS = {}, nav = k => NAVS[k] || (NAVS[k] = tidy(new Nav(k === 'knife' ? D.knife : { flat: false, ...D.maps[k] })));

// Walks the grid toward a spot, re-planning now and then
class Walker {
  constructor(n, x, z, y = 0) { this.n = n; this.x = x; this.z = z; this.y = y; this.yaw = 0; this.mv = 0; this.stuck = 0; }
  to(t, now) { const k = this.n.node(t.x, t.z, t.y || 0); if (k !== this.k || now > (this.kT || 0)) { this.k = k; this.kT = now + 900; this.f = this.n.flow(t.x, t.z, t.y || 0); } const g = this.n.next(this.f, this.x, this.z, this.y); return g ? [g.x - this.x, g.z - this.z] : [t.x - this.x, t.z - this.z]; }
  // can it get there on foot at all?
  reach(t) { const c = this.n.node(this.x, this.z, this.y); return c >= 0 && this.n.flow(t.x, t.z, t.y || 0)[c] >= 0; }
  step(mx, mz, v, dt, rad) {
    const l = Math.hypot(mx, mz), N = this.n; this.mv = 0; if (l > .02 && v > 0) { const d = Math.min(v * dt, l > .3 ? 9 : l), sx = mx / l * d, sz = mz / l * d, ox = this.x, oz = this.z, r = this.stuck > .4 ? .06 : rad; if (!N.hit(this.x + sx, this.z, r, this.y)) this.x += sx; if (!N.hit(this.x, this.z + sz, r, this.y)) this.z += sz; const M = N.M; this.x = clamp(this.x, -M.hx + .35, M.hx - .35); this.z = clamp(this.z, -M.hz + .35, M.hz - .35); const went = Math.hypot(this.x - ox, this.z - oz); this.mv = Math.min(1, went / (v * dt)); this.stuck = went < v * dt * .25 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2); }
    if (!N.M.flat) { const f = N.floor(this.x, this.z, this.y); this.y = f > this.y ? Math.min(f, this.y + 4.2 * dt) : Math.max(f, this.y - 7 * dt); }
  }
}

/* ---------- 1v1 Gunfight ---------- */
// chance each shot lands at close, middle and long range, magazine, reload, and how long between trigger pulls
const AIM = [{ c: [.34, .24, .15], mag: 30, rel: 2100, gap: 1.15 }, { c: [.32, .18, .08], mag: 32, rel: 1800, gap: 1.2 }, { c: [.72, .5, .2], mag: 6, rel: 2400, gap: 4.2 }, { c: [.34, .46, .46], mag: 5, rel: 2600, gap: 1.45 }], GAP = [88, 54, 180, 1100];
class FpsBot {
  constructor(g, me, send, emit) { Object.assign(this, { g, me, send, emit }); this.foe = g.other(me); this.N = nav(g.map); this.S = D.maps[g.map].spawns; this.spawn(me === g.a ? 0 : 1); this.hp = 100; }
  spawn(i) { const s = this.S[i]; this.w = new Walker(this.N, s[0], s[1], s[2] || 0); this.w.yaw = s[3] ?? (s[0] < 0 ? -Math.PI / 2 : Math.PI / 2); this.ammo = null; this.see = 0; this.next = 0; this.seen = null; this.goal = null; this.rel = 0; }
  tick(dt, now) {
    const g = this.g, w = this.w; if (g.stage !== 'play') return; const F = (g.pos || {})[this.foe];
    if (now < g.dead[this.me]) { if (!this.down) { this.down = 1; this.swapAt = now + between(1200, 3000); } if (this.swapAt && now > this.swapAt) { this.swapAt = 0; if (R() < .5) this.send({ a: 'class', c: rnd(4) }); } return; }
    if (this.down) { this.down = 0; const f = F || { x: 0, z: 0 }; let b = 0, bd = -1; this.S.forEach((s, i) => { const d = Math.hypot(s[0] - f.x, s[1] - f.z); if (d > bd) { bd = d; b = i; } }); this.spawn(b); }
    const c = AIM[g.cls[this.me]] ? g.cls[this.me] : 0, A = AIM[c]; if (this.ammo == null) this.ammo = A.mag; if (this.rel && now > this.rel) { this.rel = 0; this.ammo = A.mag; }
    const up = F && now >= g.dead[this.foe], D3 = up ? Math.hypot(F.x - w.x, F.z - w.z) : 99, los = up && Math.abs((F.y || 0) - w.y) < 6 && this.N.sees(w, F), hurt = g.cur(this.me) < this.hp - 1; this.hp = g.cur(this.me);
    // it only notices you if you're roughly in front of it, very close, or shooting it
    const face = up ? Math.atan2(-(F.x - w.x), -(F.z - w.z)) : 0, front = Math.abs(wrap(face - w.yaw)) < 1.15; if (los && (front || D3 < 3.5 || hurt || this.see)) { if (!this.see) this.see = now + between(330, 620) + (front ? 0 : 200); this.seen = { x: F.x, z: F.z, y: F.y || 0, t: now }; this.lost = 0; } else if (this.see) { this.lost = (this.lost || 0) + dt; if (this.lost > .5) this.see = 0; } else if (hurt && up) this.seen = { x: F.x, z: F.z, y: F.y || 0, t: now };
    let mx = 0, mz = 0, v = 0, run = 0; const shoot = this.see && los && now > this.see && !this.rel, best = [9, 5, 3.5, 15][c];
    if (this.see && los) { // fight: strafe, and drift toward the range its gun likes
      if (now > (this.stT || 0)) { this.stT = now + between(350, 1000); this.st = pick([-1, 1, 1, -1, 0]); } const ux = (F.x - w.x) / (D3 || 1), uz = (F.z - w.z) / (D3 || 1), k = D3 > best + 2 ? .8 : D3 < best * .45 ? -.6 : 0; mx = -uz * this.st + ux * k; mz = ux * this.st + uz * k; v = c === 3 ? 1.8 : 3.1; if (Math.hypot(mx, mz) < .05) v = 0;
    } else { // hunt: last place it saw you, otherwise a rough guess at where you might be
      if (!this.goal || now > this.gT || Math.hypot(this.goal.x - w.x, this.goal.z - w.z) < 1.2 || w.stuck > 1.2) { const fresh = this.seen && now - this.seen.t < 6000 && !(Math.hypot(this.seen.x - w.x, this.seen.z - w.z) < 1.5); let q = fresh && w.reach(this.seen) ? this.seen : null; for (let i = 0; !q && i < 14; i++) { const n = rnd(this.N.x.length), t = { x: this.N.x[n], z: this.N.z[n], y: this.N.h[n] }; if ((!F || Math.hypot(t.x - F.x, t.z - F.z) < 9 || i > 10) && w.reach(t)) q = t; } this.goal = q || { x: this.S[0][0], z: this.S[0][1], y: this.S[0][2] || 0 }; this.gT = now + between(3500, 6000); w.stuck = 0; if (!fresh) this.seen = null; }
      [mx, mz] = w.to(this.goal, now); run = !this.rel; v = run ? 5.2 : 3.6;
    }
    w.step(mx, mz, v, dt, .3); if (g.map === 'showers' && w.y < .1) w.y = Math.abs(w.x) < 2.95 && Math.abs(w.z + .2) < 2.95 ? -.44 : 0;
    w.yaw = turn(w.yaw, this.see && los ? face : w.mv > .1 ? Math.atan2(-mx, -mz) : w.yaw, dt * (this.see ? 9 : 6));
    if (shoot && now > this.next && Math.abs(wrap(face - w.yaw)) < .25 && now > g.safe[this.foe] - 700) {
      this.next = now + GAP[c] * A.gap + (c < 2 && R() < .12 ? between(180, 420) : 0); this.ammo--; const moving = Math.hypot(F.x - (this.fx ?? F.x), F.z - (this.fz ?? F.z)) / dt > 3 ? .8 : 1, hit = R() < A.c[D3 < 7 ? 0 : D3 < 15 ? 1 : 2] * moving, head = hit && R() < .13, sp = hit ? 0 : .5 + D3 * .05, ex = F.x + (R() - .5) * 2 * sp, ez = F.z + (R() - .5) * 2 * sp, ey = (F.y || 0) + (head ? 1.62 : 1.1) + (hit ? 0 : (R() - .3) * sp);
      this.emit(['s', c, r2(ex), r2(ey), r2(ez)]); if (hit) this.send({ a: 'hit', w: c, h: head, n: c === 2 ? clamp(Math.round(10 - D3 * .8 - R() * 3), 1, 8) : 1, d: r2(D3) }); if (this.ammo <= 0) this.rel = now + A.rel;
    }
    if (F) { this.fx = F.x; this.fz = F.z; } if (!this.see && !this.rel && this.ammo < A.mag * .4) this.rel = now + A.rel;
    this.emit(['p', r2(w.x), r2(w.y), r2(w.z), r2(wrap(w.yaw)), los && this.see ? r2(Math.atan2((F.y || 0) - w.y, D3 || 1)) : 0, r2(w.mv), c, (this.see && c === 3 ? 1 : 0) | (run && w.mv > .3 ? 2 : 0) | (this.rel ? 8 : 0)]);
  }
}

/* ---------- Rift Duel ---------- */
const { ISL, GATE, L: LEDGE } = D.rift, isle = p => ISL.findIndex(q => Math.abs(p.x - q.x) < q.w / 2 + .6 && Math.abs(p.z - q.z) < q.d / 2 + .6 && (p.y ?? 0) > q.y - 1.5);
class RiftBot {
  constructor(g, me, send, emit) { Object.assign(this, { g, me, send, emit }); this.foe = g.other(me); this.sx = me === g.a ? -22 : 22; this.home(); }
  home() { Object.assign(this, { x: this.sx, y: 0, z: 0, yaw: this.sx < 0 ? -Math.PI / 2 : Math.PI / 2, mv: 0, next: 0, plan: 0, sw: 0, trip: 0, strafe: 0, tT: 0, kx: 0, kz: 0 }); }
  tick(dt, now) {
    const g = this.g, st = g.stage; if (st + g.n !== this.k) { this.k = st + g.n; this.home(); this.t0 = now; this.thinkAt = 0; this.hp = g.hp[this.me]; }
    if (st === 'table') { const e = Math.sign(this.sx) * 2.1; if (now - this.t0 > 450 && Math.abs(this.x) > 2.1) this.x = Math.sign(this.sx) * Math.max(2.1, Math.abs(this.x) - 7.6 * dt); if (Math.abs(this.x - e) < .1) { if (!this.thinkAt) this.thinkAt = now + between(900, 2300); if (now > this.thinkAt && !g.drink[this.foe]) { const left = ['salts', 'booze', 'poison', 'pills'].filter(k => k !== g.drink[this.me]); this.send({ a: 'pick', k: pick(left) }); } } return this.pos(0); }
    if (st !== 'play') return this.pos(0);
    const drink = g.drink[this.me], F = g.pos[this.foe]; if (!F) return this.pos(0); let sp = 7.4 * (drink === 'booze' ? .75 : drink === 'pills' ? .7 : drink === 'salts' ? 1.25 : 1);
    if (g.hp[this.me] < this.hp - 5) { const d = Math.hypot(this.x - F.x, this.z - F.z) || 1; this.kx = (this.x - F.x) / d * 5; this.kz = (this.z - F.z) / d * 5; this.next = Math.max(this.next, now + 200); } this.hp = g.hp[this.me];
    if ((drink === 'booze' || drink === 'pills') && now > (this.tT || (this.tT = now + between(5000, 9000)))) { this.tT = now + between(7000, 12000); this.trip = now + 1050; this.send({ a: 'trip', n: g.n }); }
    const mine = isle(this), his = isle({ x: F.x, z: F.z, y: F.y }), dx = F.x - this.x, dz = F.z - this.z, d = Math.hypot(dx, dz) || 1; let mx = 0, mz = 0, aim = this.yaw;
    if (his >= 0) this.last = his; const where = his >= 0 ? his : this.last ?? 2;
    if (now < this.trip) sp = 0;
    else if (where === mine) { // same island: close in, circle a little, swing
      aim = Math.atan2(-dx, -dz); if (now > this.plan) { this.plan = now + between(500, 1300); this.strafe = pick([-1, -1, 0, 1, 1]); this.back = R() < .22; } const near = this.back ? 4 : 1.9; if (d > near + .2) { mx = dx / d; mz = dz / d; } else if (this.back) { mx = -dx / d * .7; mz = -dz / d * .7; } mx += -dz / d * this.strafe * .55; mz += dx / d * this.strafe * .55;
      if (d < 2.9 && Math.abs((F.y || 0) - this.y) < 1.8 && now > this.next && Math.abs(wrap(aim - this.yaw)) < .7) { this.next = now + between(450, 900); this.sw = now + 300; if (R() < .7) this.send({ a: 'hit', n: g.n }); }
    } else { // different island: open an exit near them, then run through the closest gate
      const ex = g.exit[this.me], on = GATE[ex].i === where; if (!on) { if (!this.setAt) this.setAt = now + between(450, 1300); if (now > this.setAt) { this.setAt = 0; const o = GATE.map((G, i) => [i, G]).filter(([, G]) => G.i === where && G.i !== mine); if (o.length) this.send({ a: 'exit', pn: pick(o)[0], n: g.n }); } } else this.setAt = 0;
      const o = GATE.map((G, i) => [i, G]).filter(([i, G]) => G.i === mine && i !== g.exit[this.me]).sort((u, v) => Math.hypot(u[1].c[0] - this.x, u[1].c[2] - this.z) - Math.hypot(v[1].c[0] - this.x, v[1].c[2] - this.z))[0];
      if (o) { const G = o[1], gx = G.c[0] - this.x, gz = G.c[2] - this.z, q = Math.hypot(gx, gz) || 1, wait = !on && q < 1.6; if (!wait) { mx = gx / q; mz = gz / q; } aim = Math.atan2(-gx, -gz); if (on && q < .75 && now > (this.wpT || 0)) { this.wpT = now + 700; const E = GATE[g.exit[this.me]]; this.pos(1); this.send({ a: 'warp', n: g.n }); this.x = E.c[0] + E.n[0] * 1.4; this.z = E.c[2] + E.n[1] * 1.4; this.y = E.c[1]; this.yaw = Math.atan2(-E.n[0], -E.n[1]); this.next = now + between(380, 850); this.plan = 0; this.back = false; return this.pos(1); } }
    }
    const l = Math.hypot(mx, mz), Q = ISL[Math.max(0, mine)]; if (l > .05) { const k = Math.min(1, l) * sp * dt / l; this.x += mx * k; this.z += mz * k; } this.x += this.kx * dt; this.z += this.kz * dt; this.kx *= Math.exp(-dt * 7); this.kz *= Math.exp(-dt * 7);
    this.x = clamp(this.x, Q.x - Q.w / 2 + .35, Q.x + Q.w / 2 - .35); this.z = clamp(this.z, Q.z - Q.d / 2 + .35, Q.z + Q.d / 2 - .35); const b = LEDGE.find(b => Math.abs(this.x - b.x) < b.w / 2 + .3 && Math.abs(this.z - b.z) < b.d / 2 + .3), fl = b ? b.y0 + b.h : Q.y; this.y = fl > this.y ? Math.min(fl, this.y + 6 * dt) : Math.max(fl, this.y - 8 * dt);
    this.yaw = turn(this.yaw, aim, dt * 7); this.pos(l > .05 && sp ? 1 : 0);
  }
  pos(mv) { this.emit(['p', r2(this.x), r2(this.y), r2(this.z), r2(wrap(this.yaw)), 0, Date.now() < this.sw ? 4 : 0]); }
}

/* ---------- Getaway ---------- */
const C = D.city, CX = 136, CZ = 73, CW = CX * 2 + 1, CH = CZ * 2 + 1, TX = 42, TLEN = 46; let ROADS = null;
const trainZ = t => { const k = (t % 20) / 6.5; return k > 1 ? null : -CZ - TLEN + k * (CZ * 2 + TLEN * 2); };
// one square per metre: true where a car fits. Ramps, roofs and the rail line (except at crossings) are out.
function roads() { if (ROADS) return ROADS; const g = new Uint8Array(CW * CH).fill(1), block = (x0, x1, z0, z1) => { for (let j = Math.max(0, Math.ceil(z0 + CZ)); j <= Math.min(CH - 1, z1 + CZ); j++) for (let i = Math.max(0, Math.ceil(x0 + CX)); i <= Math.min(CW - 1, x1 + CX); i++) g[j * CW + i] = 0; }, r = 1.3; for (const b of C.B.concat(C.S)) block(b.x - b.w / 2 - r, b.x + b.w / 2 + r, b.z - b.d / 2 - r, b.z + b.d / 2 + r); block(-CX, -CX + 1.5, -CZ, CZ); block(CX - 1.5, CX, -CZ, CZ); block(-CX, CX, -CZ, -CZ + 1.5); block(-CX, CX, CZ - 1.5, CZ); return ROADS = g; }
const cell = (x, z) => clamp(Math.round(z + CZ), 0, CH - 1) * CW + clamp(Math.round(x + CX), 0, CW - 1), open = (x, z) => Math.abs(x) < CX && Math.abs(z) < CZ && roads()[cell(x, z)] === 1;
const nearest = (x, z) => { for (let r = 0; r < 14; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r && open(x + i, z + j)) return cell(x + i, z + j); return -1; };
const clearRoad = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / .8); for (let i = 1; i <= n; i++) if (!open(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; };
function routes(x, z) { const G = roads(), d = new Int16Array(CW * CH).fill(-1), s = nearest(x, z); if (s < 0) return d; const q = new Int32Array(CW * CH); let h = 0, t = 1; q[0] = s; d[s] = 0; while (h < t) { const c = q[h++], v = d[c] + 1, i = c % CW; for (const n of [i > 0 ? c - 1 : -1, i < CW - 1 ? c + 1 : -1, c - CW, c + CW]) if (n >= 0 && n < G.length && G[n] && d[n] < 0) { d[n] = v; q[t++] = n; } } return d; }
class RaceBot {
  constructor(g, me, send, emit, cars) { Object.assign(this, { g, me, send, emit }); this.foe = g.other(me); this.role = me === g.run; this.x = g.side * (126 - (this.role ? 0 : 11)); this.z = -21; this.yaw = -g.side * Math.PI / 2; this.sp = 0; const v = cars[g.car[me]].v; this.top = (25 + (v - 25) * .35) * (this.role ? .77 : .97); this.hp = g.hp; this.rkT = 0;
    // a runner doesn't know the perfect way home: it heads through a couple of other corners first
    this.via = []; if (this.role) { const A = C.XS.filter(x => Math.abs(x) < 120), n = 1 + rnd(2); for (let i = 0; i < n; i++) this.via.push({ x: pick(A), z: pick(C.ZS) }); this.via.sort((u, v) => Math.abs(u.x - this.x) - Math.abs(v.x - this.x)); } }
  tick(dt, now) {
    const g = this.g; if (g.stage !== 'play') return this.pos(); if (!this.t0) { this.t0 = now; this.rkT = now + g.head + between(5000, 9000); } const T = (now - this.t0) / 1000; if (!this.role && T * 1000 < g.head) return this.pos();
    const q = g.pos[this.foe], F = q && { x: q[0], y: q[1], z: q[2] }; if (F && this.fl) { this.fvx = (F.x - this.fl.x) / dt; this.fvz = (F.z - this.fl.z) / dt; } this.fl = F;
    const goal = this.role ? this.via[0] || { x: g.home[0], z: g.home[1] } : F ? this.cut(F) : { x: 0, z: 0 }; if (this.via[0] && Math.hypot(this.via[0].x - this.x, this.via[0].z - this.z) < 9) { this.via.shift(); this.rT = 0; } if (now > (this.rT || 0)) { this.rT = now + (this.role ? 4000 : 550); this.f = routes(goal.x, goal.z); }
    // follow the route, but cut corners the way a driver would: aim at the furthest bit of road it can see
    const dg = Math.hypot(goal.x - this.x, goal.z - this.z); let tx = goal.x, tz = goal.z; if (dg > 24 || !clearRoad(this.x, this.z, goal.x, goal.z)) { let c = open(this.x, this.z) ? cell(this.x, this.z) : nearest(this.x, this.z), bx = c % CW - CX, bz = Math.floor(c / CW) - CZ; for (let i = 0; i < 26 && c >= 0; i++) { let b = c; for (const n of [c - 1, c + 1, c - CW, c + CW, c - CW - 1, c - CW + 1, c + CW - 1, c + CW + 1]) if (this.f[n] >= 0 && this.f[n] < this.f[b]) b = n; if (b === c) break; c = b; const X = c % CW - CX, Z = Math.floor(c / CW) - CZ; if (i < 2 || clearRoad(this.x, this.z, X, Z)) { bx = X; bz = Z; } else break; } tx = bx; tz = bz; } else if (!this.role && this.fvx != null) { tx += clamp(this.fvx, -30, 30) * .18; tz += clamp(this.fvz, -30, 30) * .18; }
    const want = Math.atan2(tx - this.x, tz - this.z), off = wrap(want - this.yaw), ahead = Math.hypot(tx - this.x, tz - this.z); let top = this.top * clamp(1.15 - Math.abs(off) * .75, .3, 1) * (ahead < 7 && dg > 12 ? .62 : 1);
    // wait at the crossing if the train is about to come through
    const tr = trainZ(T), toX = Math.abs(this.x - TX); if (tr != null && toX > 2.6 && toX < 15 && (tx - TX) * (this.x - TX) <= 0 && Math.abs(this.z - tr) < TLEN / 2 + 26) top = toX < 7 ? 0 : 5; if (this.role && tr != null && toX < 2.6 && Math.abs(this.z - tr) < TLEN / 2 + 1.5) { this.send({ a: 'train' }); this.sp *= .3; this.x += Math.sign(this.x - TX || 1) * 3; }
    if (this.role && g.hp < this.hp - 3) { this.sp *= .55; this.spin = (R() < .5 ? -1 : 1) * between(1.5, 3.5); } this.hp = g.hp; if (this.spin) { this.yaw += this.spin * dt; this.spin *= Math.exp(-dt * 3); if (Math.abs(this.spin) < .2) this.spin = 0; }
    // leaning on someone who isn't going anywhere: back up, then charge again
    if (!this.role && F && dg < 5.5 && this.sp < 5) this.lean = (this.lean || 0) + dt; else this.lean = Math.max(0, (this.lean || 0) - dt); if (this.lean > .35) { this.lean = 0; this.back = now + between(1000, 1600); } if (now < (this.back || 0)) { this.sp += (-13 - Math.max(-13, this.sp)) * Math.min(1, dt * 3); const bx = this.x + Math.sin(this.yaw) * this.sp * dt, bz = this.z + Math.cos(this.yaw) * this.sp * dt; if (open(bx, bz)) { this.x = bx; this.z = bz; } else { this.sp = 0; this.back = 0; this.lean = -1.5; } return this.pos(); }
    this.sp += (top - this.sp) * Math.min(1, dt * (top < this.sp ? 3 : .95)); this.yaw = turn(this.yaw, want, dt * (this.sp < 6 ? 4 : 2.9)); const s = this.sp * dt; let nx = this.x + Math.sin(this.yaw) * s, nz = this.z + Math.cos(this.yaw) * s;
    if (!open(nx, nz) && open(this.x, this.z)) { if (open(nx, this.z)) nz = this.z; else if (open(this.x, nz)) nx = this.x; else { nx = this.x; nz = this.z; } this.sp *= 1 - Math.min(.9, dt * 2.5); this.jam = (this.jam || 0) + dt; if (this.jam > .35) { const l = ahead || 1, st = Math.min(ahead, 5 * dt); nx = this.x + (tx - this.x) / l * st; nz = this.z + (tz - this.z) / l * st; this.yaw = turn(this.yaw, want, dt * 5); } } else this.jam = Math.max(0, (this.jam || 0) - dt); this.x = nx; this.z = nz;
    if (F) { const dx = this.x - F.x, dz = this.z - F.z, d = Math.hypot(dx, dz) || .01; if (d < 3.1 && Math.abs(F.y) < 1.6) { const vn = -(((Math.sin(this.yaw) * this.sp - (this.fvx || 0)) * dx + (Math.cos(this.yaw) * this.sp - (this.fvz || 0)) * dz) / d); if (!this.role && vn > 3) { this.pos(); this.send({ a: 'ram', v: r2(Math.min(vn, 30)) }); this.sp *= .7; } const px = this.x + dx / d * (3.1 - d), pz = this.z + dz / d * (3.1 - d); if (open(px, pz)) { this.x = px; this.z = pz; } }
      if (!this.role) { const lead = Math.atan2(F.x - this.x, F.z - this.z); if (now > this.rkT && d > 13 && d < 48 && Math.abs(wrap(lead - this.yaw)) < .1 && clearRoad(this.x, this.z, F.x, F.z)) { this.rkT = now + between(5500, 9500); const a = lead + (R() - .5) * .14, o = { x: this.x + Math.sin(a) * 2.6, z: this.z + Math.cos(a) * 2.6, yaw: a, t: 0 }; this.send({ a: 'rocket', x: r2(o.x), y: 1.1, z: r2(o.z), yaw: r2(a) }); o.id = g.rk; this.rock = o; } } }
    // its own rocket: straight line, stops at the first wall
    const o = this.rock; if (o) for (let i = 0; i < 6 && this.rock; i++) { o.t += dt / 6; o.x += Math.sin(o.yaw) * 62 * dt / 6; o.z += Math.cos(o.yaw) * 62 * dt / 6; if (F && Math.hypot(F.x - o.x, F.z - o.z) < 3.4 && F.y < 2.5) { this.send({ a: 'rhit', id: o.id, x: r2(o.x), y: 1.1, z: r2(o.z) }); this.rock = null; } else if (o.t > 2.4 || C.B.some(b => b.h > 1.1 && Math.abs(o.x - b.x) < b.w / 2 && Math.abs(o.z - b.z) < b.d / 2)) this.rock = null; }
    this.pos(); if (this.role && Math.hypot(this.x - g.home[0], this.z - g.home[1]) < 9) this.send({ a: 'home' });
  }
  // when it's well behind, aim for a spot on the road ahead of you, toward where you seem to be going
  cut(F) { const d = Math.hypot(F.x - this.x, F.z - this.z); if (d < 26 || this.fvx == null) return F; this.lvx = (this.lvx || 0) * .9 + clamp(this.fvx, -30, 30) * .1; this.lvz = (this.lvz || 0) * .9 + clamp(this.fvz, -30, 30) * .1; const k = Math.min(1.6, d / 40), c = nearest(clamp(F.x + this.lvx * k, -132, 132), clamp(F.z + this.lvz * k, -69, 69)); return c < 0 ? F : { x: c % CW - CX, z: Math.floor(c / CW) - CZ }; }
  pos() { this.emit(['r', r2(this.x), 0, r2(this.z), r2(wrap(this.yaw)), r2(this.sp), 0, 0, 0]); }
}

/* ---------- the knife game ---------- */
class KnifeBot {
  constructor(g, me, send, emit) { Object.assign(this, { g, me, send, emit }); this.foe = g.other(me); const s = (me === g.a) === !!g.side ? -11.6 : 11.6; this.w = new Walker(nav('knife'), s, 0); this.w.yaw = s < 0 ? -Math.PI / 2 : Math.PI / 2; this.SP = g.constructor.SPOTS; this.has = false; }
  // it can't see in the dark either: it hears roughly where you are, and only spots things up close
  tick(dt, now) {
    const g = this.g, w = this.w; if (!g.live()) return this.pos(); if (!this.t0) { this.t0 = now; this.spotAt = now + between(7000, 16000); this.tossAt = now; } const q = g.pos[this.foe], F = q && { x: q[0], z: q[1] }, d = F ? Math.hypot(F.x - w.x, F.z - w.z) : 99, lit = g.stage === 'lit', los = F && d < (lit ? 26 : 4.6) && this.w.n.sees({ x: w.x, z: w.z }, F), has = g.holder === this.me, theirs = g.holder === this.foe, ears = lit ? .5 : 3.2;
    if (g.spot !== this.sp0) { if (this.sp0) this.spotAt = now + between(4000, 9000); this.sp0 = g.spot; } if (F && now > (this.hT || 0)) { this.hT = now + between(1500, 2800); this.heard = { x: clamp(F.x + (R() - .5) * 2 * ears, -12.5, 12.5), z: clamp(F.z + (R() - .5) * 2 * ears, -8.5, 8.5) }; }
    if (has && !this.has) this.stabAt = now + 600; this.has = has; let goal = null, v = 2.45, aim = null; const carry = g.carry[this.me] || 0, near = g.glass.map(s => ({ s, d: Math.hypot(s.x - w.x, s.z - w.z) })).sort((a, b) => a.d - b.d)[0];
    if (has) { v = 2.6; goal = los ? F : this.heard; if (los && d < 1.75 && now > this.stabAt) { if (!this.lunge) this.lunge = now + between(180, 520); if (now > this.lunge) { this.lunge = 0; this.stabAt = now + between(1100, 1900); this.send({ a: 'stab' }); } } else this.lunge = 0; }
    else {
      if (near && near.d < 1.3 && carry < 2) this.send({ a: 'pick', id: near.s.id });
      if (theirs) { // no knife: break their swing, throw glass, or keep moving
        if (g.swing && g.swing !== this.sw0) { this.sw0 = g.swing; if (d < 2.4 && R() < .42) this.shAt = now + between(180, 400); } if (this.shAt && now > this.shAt) { this.shAt = 0; this.send({ a: 'shove' }); }
        if (carry > 0 && los && d < 9 && now > this.tossAt) { this.tossAt = now + between(1500, 2700); const a = Math.atan2(F.x - w.x, F.z - w.z) + (R() - .5) * (R() < .55 ? .1 : .7); this.w.yaw = Math.atan2(-(F.x - w.x), -(F.z - w.z)); this.pos(); this.send({ a: 'toss', dx: r2(Math.sin(a)), dz: r2(Math.cos(a)), clear: true, stop: 0 }); }
        if (carry < 2 && near) { const s = g.glass.map(s => ({ s, k: Math.hypot(s.x - w.x, s.z - w.z) - (this.heard ? Math.hypot(s.x - this.heard.x, s.z - this.heard.z) * .6 : 0) })).sort((a, b) => a.k - b.k)[0].s; goal = s; }
        if (los && d < 3.2) { let b = null, bs = -1; for (const [x, z] of this.SP) { const k = Math.hypot(x - F.x, z - F.z) - Math.hypot(x - w.x, z - w.z) * .6; if (k > bs) { bs = k; b = { x, z }; } } goal = b; v = 2.6; aim = Math.atan2(-(F.x - w.x), -(F.z - w.z)); }
      } else { const s = { x: g.spot[0], z: g.spot[1] }, D0 = Math.hypot(s.x - w.x, s.z - w.z); if (now > this.spotAt || D0 < 3) goal = s; if (D0 < 1.5 && now > (this.grT || 0)) { this.grT = now + 300; this.pos(); this.send({ a: 'grab' }); } if (!goal && near && carry < 2 && near.d < 4) goal = near.s; }
      if (!goal) { if (!this.wd || now > this.wT || Math.hypot(this.wd.x - w.x, this.wd.z - w.z) < 1) { const s = pick(this.SP); this.wd = { x: s[0], z: s[1] }; this.wT = now + between(3500, 7000); } goal = this.wd; }
    }
    if (goal) { let [mx, mz] = w.to(goal, now); if (has && los) { mx = F.x - w.x; mz = F.z - w.z; if (d < 1.1) v = 0; } const oz = w.mv; w.step(mx, mz, v, dt, .28); if (w.stuck > 1) { this.wd = null; w.stuck = 0; this.hT = 0; } w.yaw = turn(w.yaw, aim ?? (los ? Math.atan2(-(F.x - w.x), -(F.z - w.z)) : Math.atan2(-mx, -mz)), dt * 5); }
    this.pos();
  }
  pos() { const w = this.w; this.emit(['p', r2(w.x), r2(w.z), r2(wrap(w.yaw)), r2(w.mv), this.g.holder === this.me ? 1 : 0]); }
}

const KIND = { fps: FpsBot, rift: RiftBot, race: RaceBot, knife: KnifeBot }, FROM = { fps: ['play'], rift: ['table', 'count', 'play', 'over'], race: ['play'], knife: ['play', 'lit'] };
// Start a bot moving the first time its game gets going. The game's own timers stop it when the match ends.
function drive(room, p, g, cars) {
  const id = g.constructor.id, K = KIND[id]; if (!K || !FROM[id].includes(g.stage)) return; const B = g.bodies || (g.bodies = {}); if (B[p.id]) return;
  const send = m => { const t0 = room.touched; if (id === 'fps' || id === 'rift') m.n = m.n ?? g.n; g.msg(p.id, m); room.touched = t0; }, emit = d => { g.rt(p.id, d); room.cast({ t: 'rt', f: p.id, d }, p.id); }, b = B[p.id] = new K(g, p.id, send, emit, cars); let last = Date.now();
  g.every(66, () => { const now = Date.now(), dt = Math.min(.15, (now - last) / 1000); last = now; if (dt <= 0) return; try { b.tick(dt, now); } catch (e) { if (!b.err) { b.err = 1; console.error('bot', id, e); } } });
}
module.exports = { drive, KIND };
