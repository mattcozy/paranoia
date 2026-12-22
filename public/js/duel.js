// Pistol Duel: sundown on a dusty street. Ten paces, turn, wait for DRAW, then one good shot wins it. Best of 3.
import { T, Q, cine, envMap, gunmetal, puff } from './gfx.js';
import { view } from './world.js';
import { fighter, buildGun, Rig, FX, snd } from './actors.js';
import { Controls, TOUCH } from './controls.js';
import { pointer } from './input.js';
import { Ragdoll } from './ragdoll.js';
import { street } from './west.js';
const hud = document.getElementById('hud'), V = (...a) => new T.Vector3(...a), cl = (k, a = 0, b = 1) => Math.max(a, Math.min(b, k)), sm = k => { k = cl(k); return k * k * (3 - 2 * k); };
const X = 8.2, EYE = 1.62, GAP = .32, GRAB = 1.15, PACE = .335, TINT = ['#c8641e', '#2b7fa8'], SPOT = { head: 'Headshot', chest: 'Chest', gut: 'Gut', arm: 'Arm', leg: 'Leg' }, YS = { head: 1.64, chest: 1.2, gut: .88, arm: 1.1, leg: .45 };
const sec = ms => (ms / 1000).toFixed(2) + 's';
export class DuelGame {
  constructor(ctx) {
    this.ctx = ctx; this.f = ctx.me === ctx.a || ctx.me === ctx.b; this.foe = ctx.me === ctx.a ? ctx.b : ctx.a; this.t = 0; this.els = []; this.junk = [];
    const s = this.s = new T.Scene(); s.environment = envMap(); this.st = street(s); this.fx = new FX(s); this.m = {};
    [ctx.a, ctx.b].forEach((id, i) => { const p = ctx.player(id), c = fighter(p.char, TINT[i], p.fit), g = buildGun(6); g.scale.setScalar(1.9); g.position.set(0, -.6, .12); g.rotation.set(1.5, Math.PI, 0); c.armR.add(g); c.gun = g; c.x = i ? X : -X; c.yaw = i ? -Math.PI / 2 : Math.PI / 2; c.root.position.set(c.x, 0, 0); c.root.rotation.y = c.yaw; c.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); s.add(c.root); this.m[id] = c; this.fresh(c); });
    this.cam = new T.PerspectiveCamera(50, 1, .04, 160); s.add(this.cam); this.yaw = this.pit = this.rk = 0;
    this.hs = this.el('hscore duels'); this.word = this.el('hbig duelw'); this.sub = this.el('hnote dsub'); this.card = this.el('dcard'); this.spot = this.el('dspot');
    // the bullet you ride along with in the replay
    this.bul = new T.Group(); const bm = new T.Mesh(new T.CapsuleGeometry(.014, .034, 4, 10).rotateX(Math.PI / 2), gunmetal('#c98f4a', .22)); const wake = new T.Mesh(new T.CylinderGeometry(.002, .017, 1.1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, -.6), new T.MeshBasicMaterial({ color: new T.Color('#fff0d8').multiplyScalar(.9), transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide })); this.bul.add(bm, wake); this.bul.visible = false; s.add(this.bul);
    if (this.f) { this.rig = new Rig(this.cam, TINT[ctx.me === ctx.a ? 0 : 1]); this.rig.set(6); this.rise = 0; this.cross = this.el('xh dxh'); for (let i = 0; i < 5; i++) this.cross.append(document.createElement(i < 4 ? 'i' : 'b')); this.pips = this.el('dpips'); for (let i = 0; i < 6; i++) this.pips.append(document.createElement('i')); this.c = new Controls('shoot', { tip: 'duel', still: TOUCH || pointer() }); clearTimeout(this.c.tipT); this.c.tipEl.remove(); }
  }
  el(c, t = '') { const d = document.createElement('div'); d.className = c; d.textContent = t; hud.append(d); this.els.push(d); return d; }
  stage() {}
  since() { return (this.ctx.now() - this.sT) / 1000; } // real seconds in this stage, so a slow phone still keeps time with everyone else
  name(i) { return this.ctx.player(i).name; }
  say(t, c = '') { this.word.textContent = t; this.word.className = 'hbig duelw ' + c; }
  fresh(c) { c.fall = 0; c.up = 0; c.kick = 0; c.bend = 0; c.boom = 0; if (c.rag) c.rag.stop(); c.root.quaternion.identity(); c.root.position.set(c.x, 0, 0); c.root.rotation.set(0, c.yaw, 0); for (const k of ['head', 'torso', 'armL', 'armR', 'legL', 'legR']) c[k] && c[k].rotation.set(0, 0, 0); c.gun.visible = true; c.root.visible = true; }
  clean() { for (const j of this.junk) this.s.remove(j.m); this.junk = []; }
  state(g) {
    this.g = g; const need = g.need || 2; this.hs.replaceChildren(...[g.a, g.b].map(id => { const d = document.createElement('span'); d.append(this.name(id) + ' '); for (let k = 0; k < need; k++) { const i = document.createElement('i'); if (k < g.wins[id]) i.className = 'on'; d.append(i); } return d; }));
    const k = g.n + g.stage; if (k === this.k) return; this.k = k; this.sT = this.ctx.now(); const S = g.stage;
    if (S === 'load') { this.say(''); this.sub.textContent = ''; }
    if (S === 'walk') { this.pace = 0; this.clean(); for (const id in this.m) this.fresh(this.m[id]); this.ammo = 6; this.fired = 0; this.early = false; this.grabT = 0; this.rise = 0; this.rp = null; this.bul.visible = false; this.card.replaceChildren(); this.spot.textContent = ''; this.say(g.n > 1 ? `Round ${g.n}` : 'Back to back'); this.sub.textContent = 'Ten paces, then turn'; if (this.rig) this.rig.set(6); const q = g.off || 0; this.oy = (q % 2 ? 1 : -1) * (.068 + (q >> 1) % 50 / 1000); this.op = (q >> 3) % 90 / 1000 - .07; /* always a clear miss from where you start, the same distance for both of you */ }
    if (S === 'ready') { for (const id in this.m) { const c = this.m[id]; c.root.position.set(c.x, 0, 0); c.root.rotation.set(0, c.yaw, 0); } this.say('Wait'); this.sub.textContent = this.f ? 'Don’t touch the trigger' : 'Nobody breathe'; snd.tick(); this.hb = 0; }
    if (S === 'draw') { this.say('DRAW', 'go'); snd.bell(); this.t0 = this.ctx.now(); this.cd = 0; this.sub.textContent = ''; if (this.early) { this.rise = -1; this.sub.textContent = 'Grabbing your spare'; } }
    if (this.c && this.c.fireBtn) this.c.fireBtn.style.display = S === 'shot' ? 'none' : ''; if (S === 'shot') this.showShot(g.res);
    this.pip();
  }
  pip() { if (!this.pips) return; const S = this.g && this.g.stage; this.pips.style.display = S === 'draw' ? '' : 'none'; [...this.pips.children].forEach((e, i) => { e.className = i < this.ammo ? '' : 'off'; }); }
  onRt() {}
  onEv(e) { const mine = e.who === this.ctx.me, c = e.who && this.m[e.who];
    if (e.e === 'fake') { this.say(e.w, 'fake'); snd.clack(.4, 900); clearTimeout(this.ft); this.ft = setTimeout(() => { if (this.g && this.g.stage === 'ready') this.say('Wait'); }, 700); }
    if (e.e === 'early') { this.blow(e.who); this.say('TOO EARLY', 'early'); clearTimeout(this.ft); this.ft = setTimeout(() => { if (this.g && this.g.stage !== 'shot') this.say(this.g.stage === 'ready' ? 'Wait' : ''); }, this.g && this.g.stage === 'draw' ? 700 : 1500); this.sub.textContent = mine ? 'Your gun blew up. Half a second to grab another.' : `${this.name(e.who)}’s gun blew up`; if (mine) this.early = true; }
    if (e.e === 'miss' && !mine) { this.flash(e.who); const m = this.muz(e.who), a = e.at; if (a) { this.fx.trace(m, V(...a)); this.dust(a); } }
    if (e.e === 'grab' && !mine && c) { c.bend = GRAB; this.drop(c); } }
  dust(a) { this.fx.hit(a[0], a[1], a[2], 0, 1, 0); this.fx.puff(a[0], a[1] + .05, a[2], .08, .9, .8, '#c79a6c', .55, 'smoke', 0, .9); snd.clack(.18, 700); }
  muz(id) { const c = this.m[id], v = V(0, -.62, .52); c.root.updateMatrixWorld(true); return c.armR.localToWorld(v); }
  flash(id, vol) { const c = this.m[id], own = id === this.ctx.me; snd.shot('pistol', vol || (own ? 1 : .75)); c.kick = 1; const v = this.muz(id); this.fx.puff(v.x, v.y, v.z, .1, .6, .08, '#ffd08a', 1, 'flash', 6); this.fx.puff(v.x, v.y, v.z, .06, .6, 1.1, '#d9cdbb', .4); }
  // loose bits: gun parts, dropped guns and bullets that bounce on the dirt
  toss(m, p, v) { m.position.copy(p); this.s.add(m); this.junk.push({ m, v, w: V(Math.random() * 16 - 8, Math.random() * 16 - 8, Math.random() * 16 - 8), l: 0 }); }
  bullets(p, n = 6) { const g = this.bg || (this.bg = new T.CylinderGeometry(.022, .022, .075, 10)), m = gunmetal('#c9983f', .2); for (let i = 0; i < n; i++) { const b = new T.Mesh(g, m); b.castShadow = true; this.toss(b, p.clone(), V((Math.random() - .5) * 1.6, 1 + Math.random() * 1.6, (Math.random() - .5) * 1.6)); } }
  blow(id) { const c = this.m[id], own = id === this.ctx.me, p = own && this.f ? this.cam.localToWorld(V(.1, -.17, -.75)) : c.armR.localToWorld(V(0, -.68, .2)); snd.shot('shotgun', .7); snd.clack(.8, 1600); this.fx.puff(p.x, p.y, p.z, .1, .55, .12, '#ffb35a', 1, 'flash', 6); for (let i = 0; i < 5; i++) this.fx.puff(p.x, p.y, p.z, .08, .5 + Math.random() * .4, .9 + Math.random() * .6, i % 2 ? '#3a3430' : '#8a7c70', .55); this.fx.bits(p.x, p.y, p.z, 26, '#ffb454', 3.4, .6, 0, .8, 0); this.bullets(p); const st = gunmetal('#6d7377', .26), wd = gunmetal('#5b3a22', .8); for (const [w, h, d, m] of [[.03, .03, .2, st], [.05, .05, .06, st], [.035, .1, .05, wd], [.02, .05, .03, st]]) { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.castShadow = true; this.toss(q, p.clone(), V((Math.random() - .5) * 2.4, 1.8 + Math.random() * 1.6, (Math.random() - .5) * 2.4)); } c.gun.visible = false; c.boom = 1; this.shake = own ? 1 : .2; if (own) this.rise = -1; }
  drop(c) { const g = buildGun(6); g.scale.setScalar(1.7); g.rotation.set(0, Math.random() * 6, Math.PI / 2); this.toss(g, c.root.localToWorld(V(-.3, .9, .4)), V((Math.random() - .5), .6, (Math.random() - .5))); }
  dir() { return new T.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion); }
  aimRay() { const r = new T.Raycaster(); this.cam.updateMatrixWorld(true); r.setFromCamera(new T.Vector2(this.hx || 0, this.hy || 0), this.cam); return r.ray; }
  // Where a shot lands on the other person, or null. Same size target for everyone; thumbs get a hair of slack.
  hitTest(ray) { const F = this.m[this.foe], d = (F.x - ray.origin.x) / ray.direction.x; if (!(d > 0)) return null; const p = ray.origin.clone().addScaledVector(ray.direction, d), y = p.y, z = Math.abs(p.z), k = this.c.assist ? .05 : 0; let part = null; if (Math.hypot(y - 1.66, p.z) < .31 + k) part = 'head'; else if (z < .31 + k && y > .72 && y < 1.42) part = y > 1.04 ? 'chest' : 'gut'; else if (z < .46 + k && y > .72 && y < 1.36) part = 'arm'; else if (z < .27 + k && y > -.02 && y <= .72) part = 'leg'; return part && { part, at: [p.x, Math.max(.1, p.y), cl(p.z, -.42, .42)] }; }
  impact(ray) { let best = 38, pt = ray.origin.clone().addScaledVector(ray.direction, 38); for (const [n, c] of [[V(0, 1, 0), 0], [V(0, 0, 1), 7.1], [V(0, 0, -1), 7.1], [V(1, 0, 0), 36.5], [V(-1, 0, 0), 36.5]]) { const q = new T.Vector3(); if (ray.intersectPlane(new T.Plane(n, c), q)) { const d = q.distanceTo(ray.origin); if (d < best) { best = d; pt = q; } } } return [pt.x, pt.y, pt.z].map(v => Math.round(v * 100) / 100); }
  shoot() {
    const g = this.g, el = this.ctx.now() - this.t0, ray = this.aimRay(), h = this.hitTest(ray), mz = this.cam.localToWorld(V(.07, -.1, -.9)); this.ammo--; this.cd = GAP; this.rk = 1; this.rig.fire(.05); snd.shot('pistol', 1); this.fx.puff(mz.x, mz.y, mz.z, .05, .45, .9, '#d9cdbb', .3);
    if (h) { this.fired = 1; this.ctx.g({ a: 'hit', n: g.n, ms: el, p: h.part, at: h.at.map(v => Math.round(v * 100) / 100) }); this.fx.trace(mz, V(...h.at)); this.sub.textContent = ''; }
    else { const at = this.impact(ray); this.fx.trace(mz, V(...at)); this.dust(at); this.ctx.g({ a: 'miss', n: g.n, at }); if (!this.ammo) { this.grabT = GRAB; this.sub.textContent = 'Empty. Grabbing another'; } } this.pip();
  }
  /* ---------- the winning shot, slowed right down ---------- */
  showShot(r) { this.pip(); if (this.cross) this.cross.style.display = 'none'; clearTimeout(this.ft); this.sub.textContent = '';
    if (r.kind === 'none') { this.say('Both froze'); this.sub.textContent = `The coin picks ${this.name(r.w)}`; return; }
    this.say(''); const l = r.w === this.g.a ? this.g.b : this.g.a, S = this.m[r.w], L = this.m[l], part = r.part[r.w] || 'chest', d = Math.sign(L.x - S.x); for (const c of [S, L]) { c.bend = 0; c.fall = 0; if (c.rag) c.rag.stop(); c.root.quaternion.identity(); c.root.position.set(c.x, 0, 0); c.root.rotation.set(0, c.yaw, 0); c.root.visible = true; } S.gun.visible = true; S.up = 1;
    const P = r.at ? V(L.x - d * .16, cl(r.at[1], .1, 1.85), cl(r.at[2], -.4, .4)) : V(L.x - d * .16, YS[part], 0); this.rp = { t: 0, w: r.w, l, d, part, P, M: V(S.x + d * 1.02, 1.36, 0), shot: 0, hit: 0, r }; }
  replay(dt) { const R = this.rp, F = 1.75; R.t += dt; const t = R.t - .4; if (!R.shot && t >= 0) { R.shot = 1; R.M.copy(this.muz(R.w)); this.flash(R.w, .8); this.bul.visible = true; }
    const k = cl(t / F), u = k < .2 ? k * .55 : .11 + (1 - Math.pow(1 - (k - .2) / .8, 1.35)) * .89, B = R.M.clone().lerp(R.P, t < 0 ? 0 : u); this.bul.position.copy(B); this.bul.lookAt(R.P); this.bul.children[0].rotation.z = R.t * 30; this.bul.children[1].scale.z = Math.max(.01, Math.min(1, B.distanceTo(R.M) * .8));
    if (!R.hit && k >= 1) { R.hit = R.t; this.bul.visible = false; const L = this.m[R.l], p = R.P; L.fall = .001; L.how = R.part; this.fx.gore(p.x, p.y, p.z); this.fx.gore(p.x + R.d * .3, p.y + .05, p.z); snd.hurt(); snd.mark(R.part === 'head'); this.shake = .5; this.say(`${this.name(R.w)} wins the round`, 'won'); this.score(R.r); }
    // camera: beside the gun, then riding the bullet, then swinging round the hit
    const tall = view.w < view.h, side = 1, near = V(-R.d * 1.35, .3, .85 * side), ride = V(-R.d * 1, .16, .34 * side), end = V(-R.d * (tall ? 3.1 : 2.3), .35, (tall ? 2.2 : 2.5) * side), a = sm((t - .1) / .45), b = sm((k - .72) / .28), o = near.lerp(ride, a).lerp(end, b), C = B.clone().add(o); if (R.hit) { const q = R.t - R.hit, an = q * .13; C.x = R.P.x + o.x * Math.cos(an) - o.z * Math.sin(an) * R.d * -1; C.z = R.P.z + o.z * Math.cos(an) + Math.abs(o.x) * Math.sin(an); } C.y = Math.max(.3, C.y); const at = B.clone().add(V(R.d * (1.2 - 1.2 * b), 0, 0)); if (R.hit) { const q = sm((R.t - R.hit - .2) / 1.2), rg = this.m[R.l].rag; if (rg && rg.on) at.lerp(V(rg.p.x, Math.max(.4, rg.p.y), rg.p.z), q); } this.lookCam(C, at, tall ? 58 : 44);
    // mark the spot
    if (R.hit) { const v = R.P.clone().project(this.cam), q = R.t - R.hit; this.spot.textContent = SPOT[R.part]; this.spot.className = 'dspot on'; this.spot.style.left = `${cl(v.x * .5 + .5, .08, .8) * 100}%`; this.spot.style.top = `${cl(.5 - v.y * .5, .12, .8) * 100}%`; this.spot.style.opacity = q < 1.1 ? 1 : cl(1 - (q - 1.1) * 3); }
    return R.hit ? .32 + .68 * sm((R.t - R.hit - .7) / .8) : .3; }
  // Why they won, in numbers: who hit, how fast, where
  score(r) { const g = this.g, l = r.w === g.a ? g.b : g.a, line = i => { const d = document.createElement('div'), n = document.createElement('b'), v = document.createElement('strong'), q = document.createElement('small'), hit = r.ms[i] != null, sh = (r.sh || {})[i] || 0; n.textContent = this.name(i); v.textContent = hit ? sec(r.ms[i]) : '–'; q.textContent = (hit ? SPOT[r.part[i]] || 'Hit' : sh ? `${sh} shot${sh > 1 ? 's' : ''}, no hit` : 'Never fired') + (g.jam && g.jam[i] ? ', after a false start' : ''); d.append(n, v, q); if (i === r.w) d.className = 'w'; return d; }; const out = [line(r.w), line(l)]; if (r.ms[l] != null) { const p = document.createElement('p'); p.textContent = `Won by ${sec(Math.max(10, r.ms[l] - r.ms[r.w]))}`; out.push(p); } this.card.replaceChildren(...out); }
  lookCam(p, at, fov) { const c = this.cam; c.position.copy(p); c.up.set(0, 1, 0); c.lookAt(at); c.fov = fov; }
  body(id, c, dt) { const g = this.g, S = g.stage, i = id === g.a ? 0 : 1, st = this.since(); c.kick *= Math.exp(-dt * 10); c.boom = Math.max(0, c.boom - dt * 1.6); c.bend = Math.max(0, c.bend - dt);
    if (c.fall > 0) { if (!c.rag) c.rag = new Ragdoll(c); if (!c.rag.on) c.rag.start({ x: c.root.position.x, y: 0, z: 0 }, c.yaw, { x: Math.sign(c.x), z: (Math.random() - .5) * .35 }, c.how === 'head' ? 1.2 : .8, .7); c.fall += dt; c.rag.update(dt); return; }
    if (S === 'walk') { const k = cl(st / (PACE * 10)), sg = Math.sign(c.x), tn = sm((st - PACE * 10 - .1) / .6); c.root.position.set(sg * (.34 + (X - .34) * k), 0, 0); c.root.rotation.set(0, c.yaw + Math.PI * (1 - tn), 0); if (c.walk) c.walk(st * 1.1, k < 1 ? 1 : 0); c.armR.rotation.set(-.1, 0, -.1); return; }
    const jam = g.jam && g.jam[id], late = jam && S === 'draw' && st < .5; if (jam && S === 'draw' && st > .3) c.gun.visible = true; const want = (S === 'draw' || S === 'shot') && !c.bend && !late ? 1 : 0; c.up += (want - c.up) * (1 - Math.exp(-dt * (want ? 20 : 9))); const hover = S === 'ready' ? Math.sin(this.t * 3 + i * 2) * .04 : 0, bd = c.bend ? Math.sin(cl(1 - c.bend / GRAB) * Math.PI) : 0, br = Math.sin(this.t * 1.8 + i) * .012;
    c.root.position.set(c.x, -bd * .3, 0); c.root.rotation.set(0, c.yaw, 0); c.torso.rotation.set(br + bd * .75 - c.boom * .3, 0, 0); c.head.rotation.set(bd * .5 - c.boom * .4, S === 'ready' ? Math.sin(this.t * .7 + i * 3) * .05 : 0, 0); c.armR.rotation.set(-.12 - sm(c.up) * 1.42 - c.kick * .55 + hover - bd * .5, 0, (1 - c.up) * -.16 - c.boom * .8); c.armL.rotation.set(-.08 - c.up * .22 - bd * .8, 0, .12 + c.boom * .8); c.legL.rotation.x = .1 - bd * .9; c.legR.rotation.x = -.1 - bd * .5; }
  // Your eyes. Walk away from them, turn round, then aim like any shooter.
  eyes(dt, inp) { const g = this.g, S = g.stage, me = this.m[this.ctx.me], st = this.since(), tall = view.w < view.h, d = Math.sign(-me.x), base = d > 0 ? -Math.PI / 2 : Math.PI / 2, zoom = tall ? 40 : TOUCH ? 32 : 37; let x = me.x, yaw = base, pit = 0, fov = zoom, y = EYE;
    if (S === 'walk' || S === 'load') { const T1 = PACE * 10, k = cl(st / T1), tn = sm((st - T1 - .1) / .6), ph = st / PACE * Math.PI; x = -d * (.34 + (X - .34) * k); y += k < 1 ? -Math.abs(Math.sin(ph)) * .035 : 0; yaw = base + Math.PI * (1 - tn) + (k < 1 ? Math.sin(ph) * .008 : 0); pit = -.02; fov = (tall ? 66 : 58) + (zoom + 14 - (tall ? 66 : 58)) * sm((st - T1 - .4) / .7); }
    if (S === 'ready') { const k = sm(st / 1.1); yaw += this.oy * k; pit = this.op * k - .02 * (1 - k); fov = zoom + 14 * (1 - sm(st / 1.4)); this.yaw = this.pit = 0; pit += Math.sin(this.t * 1.5) * .0025; }
    if (S === 'draw') { const sens = .52; if (this.c.cur) { this.hx = cl(this.c.cx, -1, 1); this.hy = cl(-this.c.cy, -1, 1); this.oy = this.op = 0; } else if (inp && !this.fired) { this.yaw -= inp.lx * sens; this.pit -= inp.ly * sens; }
      // thumbs and sticks get a light pull once they are nearly on target; a mouse gets none
      if (this.c.assist && !this.c.cur && !this.fired) { const ty = -this.oy, tp = Math.atan2(1.15 - EYE, X * 2) - this.op, a = ty - this.yaw, b = tp - this.pit; if (Math.hypot(a, b) < .045) { const k = 1 - Math.exp(-dt * 4); this.yaw += a * k; this.pit += b * k; } }
      this.yaw = cl(this.yaw + this.oy, -.5, .5) - this.oy; this.pit = cl(this.pit + this.op, -.4, .35) - this.op; yaw += this.oy + this.yaw; pit = this.op + this.pit + this.rk * .022; if (this.grabT > 0) { const q = Math.sin(cl(1 - this.grabT / GRAB) * Math.PI); y -= q * .55; pit -= q * .75; x += d * q * .15; } }
    this.rk *= Math.exp(-dt * 11); this.shake = (this.shake || 0) * Math.exp(-dt * 5); if (this.shake > .02) { yaw += (Math.random() - .5) * .02 * this.shake; pit += (Math.random() - .5) * .02 * this.shake; }
    this.cam.position.set(x + d * .12, y, 0); this.cam.up.set(0, 1, 0); this.cam.rotation.set(pit, yaw, 0, 'YXZ'); this.cam.fov = fov;
    // the gun: at your side while you wait, up fast on DRAW
    const up = S === 'draw' && this.grabT <= 0 && !(this.early && st < .5) ? 1 : 0; this.rise += ((S === 'draw' || S === 'ready' ? up : 0) - Math.max(0, this.rise)) * (1 - Math.exp(-dt * (up ? 24 : 14))); const f = Math.tan(.55) / Math.tan(fov * Math.PI / 360); this.rig.g.position.set(tall ? .02 : 0, -(1 - Math.max(0, this.rise)) * .34, -.42 * (f - 1)); this.rig.update(dt, { lx: inp ? inp.lx * .25 : 0, ly: inp ? inp.ly * .25 : 0, tall, hide: S !== 'draw' || this.rise < .02 }); }
  watch() { const g = this.g, tall = view.w < view.h, st = this.since(), S = g.stage; if (tall) { this.lookCam(V(-X - 5.4, 2.5, 2.7), V(-3.6, 1.05, -.15), 58); return; } const z = S === 'walk' ? 6 + 6.6 * sm(st / 3.4) : 12.6 - Math.min(.8, st * .1); this.lookCam(V(Math.sin(this.t * .06) * .6, 1.5, z), V(0, 1.35, 0), 48); }
  update(dt) {
    this.t += dt; const g = this.g, nw = this.ctx.now(), real = cl((nw - (this.ln || nw)) / 1000, 0, .3); this.ln = nw; if (!g) return; const S = g.stage, st = this.since(); let k = 1; const inp = this.c ? this.c.poll(dt) : null;
    if (this.rp && S === 'shot') k = this.replay(real); const w = dt * k; for (const id in this.m) this.body(id, this.m[id], w);
    if (S === 'walk') { const n = Math.min(10, Math.floor(st / PACE) + 1); if (st < PACE * 10 && n !== this.pace && st > .02) { this.pace = n; if (n > 1 || g.n === 1 || st > .3) this.say(String(n), 'pace'); snd.step(.6); } else if (st >= PACE * 10 && this.pace !== 11) { this.pace = 11; this.say('Turn'); this.sub.textContent = ''; snd.clack(.4, 900); } }
    if (S === 'ready') { this.hb -= real; if (this.hb <= 0) { this.hb = Math.max(.55, 1.1 - st * .09); snd.heart && snd.heart(.35); } }
    if (this.f && S !== 'shot') this.eyes(dt, inp); else if (!this.rp || S !== 'shot') this.watch();
    const my = this.m[this.ctx.me]; if (my) my.root.visible = S === 'shot'; if (this.rig && S === 'shot') this.rig.g.visible = false;
    if (this.f) { this.cd = Math.max(0, (this.cd || 0) - real); if (this.grabT > 0) { const b4 = this.grabT; this.grabT -= real; if (b4 > GRAB * .6 && this.grabT <= GRAB * .6) { this.drop(my); snd.clack(.4, 500); } if (this.grabT <= 0) { this.ammo = 6; this.sub.textContent = ''; this.pip(); snd.clack(.5, 2200); } else if (b4 === GRAB) this.ctx.g({ a: 'grab', n: g.n }); }
      const lk = this.c.locked, open = S === 'draw' && !this.fired; this.cross.style.display = open && this.grabT <= 0 ? '' : 'none'; if (this.c.cur) { this.cross.style.left = `${(this.hx || 0) * 50 + 50}%`; this.cross.style.top = `${50 - (this.hy || 0) * 50}%`; } else { this.hx = this.hy = 0; this.cross.style.left = this.cross.style.top = '50%'; }
      if ((S === 'walk' || S === 'ready') && !lk !== !!this.need1) { this.need1 = !lk; if (!lk) this.sub.textContent = 'Click once to lock your mouse'; else if (/lock/.test(this.sub.textContent)) this.sub.textContent = S === 'ready' ? 'Don’t touch the trigger' : 'Ten paces, then turn'; }
      const kf = !!this.c.keys.KeyF, press = inp.press || (kf && !this.kf); this.kf = kf;
      // the click that locks the mouse is never counted as an early shot
      if (press && S === 'ready' && this.wasLk && !this.early && st > .15) { this.early = true; this.ctx.g({ a: 'early', n: g.n }); }
      else if (press && open && this.cd <= 0 && this.grabT <= 0) { if (this.early && this.ctx.now() - this.t0 < 500) snd.clack(.5, 2400); else { if (this.early && this.sub.textContent) this.sub.textContent = ''; this.shoot(); } }
      if (open && this.early && this.sub.textContent === 'Grabbing your spare' && st > .5) this.sub.textContent = ''; this.wasLk = lk; }
    for (const j of this.junk) { if (j.l > 4) continue; j.l += w; j.v.y -= 9.8 * w; j.m.position.addScaledVector(j.v, w); j.m.rotation.x += j.w.x * w; j.m.rotation.y += j.w.y * w; j.m.rotation.z += j.w.z * w; if (j.m.position.y < .03) { j.m.position.y = .03; if (j.v.y < -.6) snd.clack(.05, 3600); j.v.y *= -.35; j.v.x *= .55; j.v.z *= .55; j.w.multiplyScalar(.4); if (Math.abs(j.v.y) < .25) { j.l = 9; } } }
    this.st.tick(this.t, dt, S === 'draw'); this.fx.update(w); this.cam.aspect = view.w / view.h; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  render() { cine(this.s, this.cam, 0, 0, view.w, view.h, { time: this.t, expo: 1.12 }); }
  dispose() { this.gone = 1; this.c && this.c.dispose(); this.els.forEach(e => e.remove()); clearTimeout(this.ft); this.s.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) o.shadow.dispose(); }); }
}
