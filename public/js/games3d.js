import { release } from './gfx.js';
import { T, box, cyl, ball, mat, makeChar, gun, knifeMesh, lights, draw, view, label, wipe } from './world.js';
import { Controls, TOUCH } from './controls.js';
import { snd } from './audio.js';
const hud = document.getElementById('hud');
const lerpA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const r2 = v => Math.round(v * 100) / 100;
/* ---- tiny physics: circles against boxes ---- */
const hitBox = (b, x, z, r, y) => y < b.h - STEP && x > b.x - b.w / 2 - r && x < b.x + b.w / 2 + r && z > b.z - b.d / 2 - r && z < b.z + b.d / 2 + r;
function slide(p, dx, dz, r, boxes) { const y = p.y || 0; if (!boxes.some(b => hitBox(b, p.x + dx, p.z, r, y))) p.x += dx; if (!boxes.some(b => hitBox(b, p.x, p.z + dz, r, y))) p.z += dz; }
// Steps up to 45 cm are walked up; anything taller blocks you.
const STEP = .45;
function floorAt(p, r, boxes) { let y = 0; for (const b of boxes) if (b.h <= (p.y || 0) + STEP && b.h > y && p.x > b.x - b.w / 2 - r && p.x < b.x + b.w / 2 + r && p.z > b.z - b.d / 2 - r && p.z < b.z + b.d / 2 + r) y = b.h; return y; }
function ray(o, d, x0, x1, y0, y1, z0, z1) { let a = 0, b = 1e9; for (const [p, q, l, h] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) { if (Math.abs(q) < 1e-7) { if (p < l || p > h) return 1e9; continue; } let s = (l - p) / q, t = (h - p) / q; if (s > t) [s, t] = [t, s]; a = Math.max(a, s); b = Math.min(b, t); if (a > b) return 1e9; } return a; }
const rayWorld = (o, d, boxes) => { let m = 60; for (const b of boxes) m = Math.min(m, ray(o, d, b.x - b.w / 2, b.x + b.w / 2, 0, b.h, b.z - b.d / 2, b.z + b.d / 2)); if (d.y < 0) m = Math.min(m, -o.y / d.y); return m; };
const addBoxes = (s, bs) => bs.forEach(b => b.c && box(s, b.c, b.w, b.h, b.d, b.x, b.h / 2, b.z));

export class Base {
  constructor(ctx, mode, o) { this.ctx = ctx; this.els = []; this.t = 0; this.sent = 0; this.s = new T.Scene();  this.cam = new T.PerspectiveCamera(72, 1, .05, 120); this.cam.rotation.order = 'YXZ'; this.s.add(this.cam); this.f = ctx.me === ctx.a || ctx.me === ctx.b; this.foe = ctx.me === ctx.a ? ctx.b : ctx.a; if (this.f) this.c = new Controls(mode, o); this.playing = false; this.net = {}; this.yaw = 0; this.pitch = 0; }
  el(c, t = '') { const d = document.createElement('div'); d.className = c; d.textContent = t; hud.append(d); this.els.push(d); return d; }
  stage(st) { this.st = st; if (st === 'play' && !this.playing) { this.playing = true; this.t0 = performance.now(); this.onPlay && this.onPlay(); } }
  rt(dt, f) { this.sent += dt; if (this.sent > .05) { this.sent = 0; this.ctx.rt(f()); } }
  look(i) { this.yaw -= i.lx; this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - i.ly)); }
  onRt() {} onEv() {}
  names() { const tall = view.w < view.h; if (this.nl !== tall) { this.nl = tall; (this.ne || []).forEach(e => e.remove()); this.ne = [this.ctx.a, this.ctx.b].map((id, i) => { const e = this.el('split', this.ctx.player(id).name); e.style.cssText = tall ? `left:12px;top:calc(${i * 50 + 50}% - 44px)` : `left:calc(${i * 50}% + 14px);bottom:14px`; return e; }); } }
  hint(show) { if (!this.f || TOUCH) return; if (!this.hn) this.hn = this.el('hnote', 'Click the screen to aim with your mouse'); this.hn.style.display = show && !this.c.locked ? '' : 'none'; }
  dispose() { this.gone = true; this.c && this.c.dispose(); this.els.forEach(e => e.remove()); this.s.traverse(o => { if (o.isReflector) o.dispose(); if (o.isLight && o.shadow && o.shadow.map) o.shadow.dispose(); if (o.isInstancedMesh) o.dispose(); }); try { release(this.s); } catch (e) { console.error(e); } wipe(this.s); }
}
const dirOf = (yaw, pitch) => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

/* ============ ONE SHOT ============ */
const W = 11, D = 8;
const ARENA = [
  { x: 0, z: -D - .25, w: 23, d: .5, h: 4, c: '#8a6b4a' }, { x: 0, z: D + .25, w: 23, d: .5, h: 4, c: '#8a6b4a' }, { x: -W - .25, z: 0, w: .5, d: 17, h: 4, c: '#7a5d40' }, { x: W + .25, z: 0, w: .5, d: 17, h: 4, c: '#7a5d40' },
  { x: 0, z: 0, w: 3.4, d: 3.4, h: 2.8, c: '#c46a3a' }, { x: -4.6, z: -3.6, w: 3, d: 1.2, h: 2.2, c: '#3f7a78' }, { x: 4.6, z: 3.6, w: 3, d: 1.2, h: 2.2, c: '#3f7a78' }, { x: 4.8, z: -3.4, w: 1.2, d: 2.8, h: 2.2, c: '#a83e30' }, { x: -4.8, z: 3.4, w: 1.2, d: 2.8, h: 2.2, c: '#a83e30' },
  { x: -7.8, z: 0, w: 1.1, d: 1.1, h: 1.1, c: '#b98d4f' }, { x: 7.8, z: 0, w: 1.1, d: 1.1, h: 1.1, c: '#b98d4f' }, { x: 0, z: -5.2, w: 1.1, d: 1.1, h: 1.1, c: '#b98d4f' }, { x: 0, z: 5.2, w: 1.1, d: 1.1, h: 1.1, c: '#b98d4f' }, { x: -2.3, z: 1.15, w: 1.1, d: 1.1, h: 1.1, c: '#b98d4f' }, { x: 2.3, z: -1.15, w: 1.1, d: 1.1, h: 1.1, c: '#b98d4f' }, { x: -8.9, z: 6.4, w: 1.6, d: 1.6, h: 1.1, c: '#b98d4f' }, { x: 8.9, z: -6.4, w: 1.6, d: 1.6, h: 1.1, c: '#b98d4f' }];
const SPAWN = [[-9.8, -6.6], [9.8, 6.6], [-9.8, 4.4], [9.8, -4.4]];
export class Fps extends Base {
  constructor(ctx) {
    super(ctx, 'shoot', { jump: true }); const s = this.s; s.background = new T.Color('#9cc7d6'); s.fog = new T.Fog('#9cc7d6', 18, 60); lights(s, 1.5, 2.6); box(s, '#c9ab77', 60, .1, 60, 0, -.05, 0); addBoxes(s, ARENA); for (let i = 0; i < 9; i++) box(s, '#a98e63', 5, 5 + i % 3 * 2.5, 4, -20 + i * 5, 2, -14 - i % 2 * 3);
    this.m = {}; for (const id of [ctx.a, ctx.b]) { const p = ctx.player(id), c = makeChar(p.char); c.hold = true; c.armR.rotation.x = c.armL.rotation.x = -1.45; const g = gun(c.armR, 1.2); g.rotation.x = 1.5; g.position.set(0, -.6, .1); const l = label(p.name); l.position.y = 2.35; c.root.add(l); if (this.f) l.visible = false; else { l.scale.multiplyScalar(1.9); l.position.y = 2.7; c.root.scale.setScalar(1.3); } s.add(c.root); this.m[id] = c; }
    this.net[ctx.a] = { x: SPAWN[0][0], z: SPAWN[0][1], y: 0, yaw: -2.2, sp: 0 }; this.net[ctx.b] = { x: SPAWN[1][0], z: SPAWN[1][1], y: 0, yaw: .95, sp: 0 };
    for (const id in this.net) this.m[id].cur = { ...this.net[id] };
    this.k = { [ctx.a]: 0, [ctx.b]: 0 }; this.hs = this.el('hscore'); this.score(); this.tr = [];
    if (this.f) { const n = this.net[ctx.me]; this.p = { x: n.x, y: 0, z: n.z, vy: 0 }; this.yaw = n.yaw; this.m[ctx.me].root.visible = false; this.cross = this.el('cross'); this.vm = gun(this.cam, .9); this.vm.position.set(.22, -.2, -.42); this.cd = 0; this.kick = 0; this.dead = 0; this.big = this.el('hbig'); this.dwell = 0; }
  }
  score() { this.hs.innerHTML = ''; for (const id of [this.ctx.a, this.ctx.b]) { const d = document.createElement('span'); d.textContent = this.ctx.player(id).name; const b = document.createElement('b'); b.textContent = this.k[id]; d.append(b); this.hs.append(d); } }
  onRt(f, d) { if (d[0] === 'p') this.net[f] = { x: d[1], y: d[2], z: d[3], yaw: d[4], sp: d[5] }; else if (d[0] === 's') { this.trace({ x: d[1], y: d[2] - .1, z: d[3] }, { x: d[4], y: d[5], z: d[6] }); snd.gun(.6); } }
  trace(a, b) { const g = new T.BufferGeometry().setFromPoints([new T.Vector3(a.x, a.y, a.z), new T.Vector3(b.x, b.y, b.z)]), l = new T.Line(g, new T.LineBasicMaterial({ color: '#fff2b0', transparent: true })); this.s.add(l); this.tr.push([l, .25]); }
  onEv(e) {
    if (e.e !== 'kill') return; this.k = e.k; this.score(); const c = this.m[e.who]; c.fall = 1.5; const me = this.ctx.me;
    if (e.who === me) { snd.hurt(); this.dead = 1.5; this.big.textContent = 'You got dropped'; const foe = this.m[this.foe].cur; let best = SPAWN[0], bd = -1; for (const q of SPAWN) { const dd = Math.hypot(q[0] - foe.x, q[1] - foe.z); if (dd > bd) { bd = dd; best = q; } } this.re = best; }
    else if (e.by === me) { snd.ok(); this.big.textContent = 'Got ’em'; setTimeout(() => { if (!this.dead) this.big.textContent = ''; }, 900); }
  }
  update(dt) {
    this.t += dt; for (const x of this.tr) { x[1] -= dt; x[0].material.opacity = x[1] * 4; if (x[1] <= 0) { this.s.remove(x[0]); x[0].geometry.dispose(); x[0].material.dispose(); } } this.tr = this.tr.filter(x => x[1] > 0);
    for (const id in this.m) { if (id === this.ctx.me) continue; const c = this.m[id], n = this.net[id], u = c.cur, k = 1 - Math.exp(-dt * 16); if (Math.hypot(n.x - u.x, n.z - u.z) > 4) Object.assign(u, n); u.x += (n.x - u.x) * k; u.y += (n.y - u.y) * k; u.z += (n.z - u.z) * k; u.yaw = lerpA(u.yaw, n.yaw, k); c.fall = Math.max(0, (c.fall || 0) - dt); c.root.position.set(u.x, u.y, u.z); c.root.rotation.set(c.fall ? -1.5 : 0, u.yaw + Math.PI, 0, 'YXZ'); c.walk(this.t, n.sp); c.armL.rotation.x = -1.45; }
    if (!this.f) return;
    const i = this.c.poll(dt), p = this.p; this.hint(!this.dead); this.cd -= dt;
    if (this.dead) { this.dead -= dt; if (this.dead <= 0) { this.dead = 0; p.x = this.re[0]; p.z = this.re[1]; p.y = 0; this.yaw = Math.atan2(p.x, p.z); this.pitch = 0; this.big.textContent = ''; } }
    else {
      const foe = this.m[this.foe], u = foe.cur, alive = !foe.fall, eye = { x: p.x, y: p.y + 1.55, z: p.z }, tx = u.x - eye.x, ty = u.y + 1.15 - eye.y, tz = u.z - eye.z, L = Math.hypot(tx, ty, tz), dv = { x: tx / L, y: ty / L, z: tz / L }, see = alive && rayWorld(eye, dv, ARENA) > L;
      let ang = 9; const fw = dirOf(this.yaw, this.pitch); ang = Math.acos(Math.min(1, fw.x * dv.x + fw.y * dv.y + fw.z * dv.z));
      if (this.c.assist && see && ang < .42) { i.lx *= .6; i.ly *= .6; const pull = Math.min(1, dt * (ang < .16 ? 5.5 : 2.4)); this.yaw = lerpA(this.yaw, Math.atan2(-tx, -tz), pull); this.pitch += (Math.asin(dv.y) - this.pitch) * pull; }
      this.look(i);
      const sp = 5.2, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), dx = (this.c.mx * cs + this.c.my * sn) * sp * dt, dz = (-this.c.mx * sn + this.c.my * cs) * sp * dt; if (this.playing) slide(p, dx, dz, .34, ARENA);
      const fl = floorAt(p, .3, ARENA); if (this.c.alt && p.y <= fl + .01 && this.playing) p.vy = 6.2; p.vy -= 17 * dt; p.y += p.vy * dt; const f2 = floorAt(p, .3, ARENA); if (p.y < f2) { p.y = f2; p.vy = 0; }
      const on = see && ang < .07 + .35 / L; this.cross.classList.toggle('lock', this.c.assist && on); this.dwell = on ? this.dwell + dt : 0;
      const shoot = this.c.fire && (i.press || this.c.usingPad || TOUCH) || (TOUCH && this.dwell > .22);
      if (shoot && this.cd <= 0 && this.st === 'play') {
        this.cd = .62; this.kick = 1; snd.gun(); const o = { x: p.x, y: p.y + 1.55, z: p.z }, d = dirOf(this.yaw, this.pitch), w = rayWorld(o, d, ARENA), pad = this.c.assist ? .18 : .04, h = alive ? ray(o, d, u.x - .34 - pad, u.x + .34 + pad, u.y, u.y + 2, u.z - .34 - pad, u.z + .34 + pad) : 1e9, r = Math.min(w, h), e = { x: o.x + d.x * r, y: o.y + d.y * r, z: o.z + d.z * r };
        this.trace({ x: o.x + cs * .2, y: o.y - .16, z: o.z - sn * .2 }, e); this.ctx.rt(['s', r2(o.x), r2(o.y), r2(o.z), r2(e.x), r2(e.y), r2(e.z)]); if (h < w) this.ctx.g({ a: 'hit' });
      }
    }
    this.kick = Math.max(0, this.kick - dt * 5); const mv = Math.hypot(this.c.mx, this.c.my); this.vm.position.x = view.w < view.h ? .13 : .22; this.vm.position.y = -.2 + Math.sin(this.t * 11) * .012 * mv; this.vm.position.z = -.42 + this.kick * .12; this.vm.rotation.x = this.kick * .4; this.vm.visible = !this.dead;
    this.cam.position.set(p.x, p.y + (this.dead ? .5 : 1.55), p.z); this.cam.rotation.set(this.pitch + this.kick * .03, this.yaw, this.dead ? .7 : 0);
    this.rt(dt, () => ['p', r2(p.x), r2(p.y), r2(p.z), r2(this.yaw), r2(mv)]);
  }
  render() { if (!this.f) overhead(this.cam, 0, 0, 23, 18, this.t); else { this.cam.fov = view.w < view.h ? 85 : 72; } draw(this.s, this.cam, 0, 0, view.w, view.h); }
}
function overhead(cam, x, z, w, d, t, tilt = .55) { const as = view.w / view.h, tall = as < 1; cam.fov = 50; const need = tall ? Math.max(w / 2 / Math.tan(.436), d / 2 / Math.tan(.436) / as) : Math.max(d / 2 / Math.tan(.436), w / 2 / Math.tan(.436) / as), a = tall ? Math.PI / 2 : 0; cam.position.set(x + Math.sin(a) * need * tilt, need * 1.02, z + Math.cos(a) * need * tilt); cam.lookAt(x, 0, z); }

/* ============ LAST NIGHT (zombies) ============ */
const YARD = [{ x: 0, z: -10.25, w: 21, d: .5, h: 3, c: '#4b4038' }, { x: 0, z: 10.25, w: 21, d: .5, h: 3, c: '#4b4038' }, { x: -10.25, z: 0, w: .5, d: 21, h: 3, c: '#4b4038' }, { x: 10.25, z: 0, w: .5, d: 21, h: 3, c: '#4b4038' }, { x: -4, z: -3.6, w: 2.6, d: 1.4, h: 1.5, c: '#6f3a2e' }, { x: 4.4, z: 3, w: 1.4, d: 3, h: 1.5, c: '#37584f' }, { x: 3.6, z: -4.8, w: 1.4, d: 1.4, h: 1.3, c: '#7d6238' }, { x: -4.4, z: 4.6, w: 1.4, d: 1.4, h: 1.3, c: '#7d6238' }];
const ZN = 64, M4 = new T.Matrix4(), QQ = new T.Quaternion(), EU = new T.Euler(), V1 = new T.Vector3(), V2 = new T.Vector3();
class Yard {
  constructor(char, name) {
    const s = this.s = new T.Scene(); s.background = new T.Color('#1b2230'); s.fog = new T.Fog('#1b2230', 12, 34); s.add(new T.HemisphereLight('#a9bdea', '#4a4436', 2.7)); const d = new T.DirectionalLight('#cfdcff', 2); d.position.set(-4, 8, 3); s.add(d); box(s, '#3f4638', 44, .1, 44, 0, -.05, 0); addBoxes(s, YARD); for (const [x, z] of [[-9, -9], [9, 9], [9, -9], [-9, 9]]) { cyl(s, '#2a2a2a', .06, .06, 3.2, x, 1.6, z, 5); ball(s, '#ffb347', .18, x, 3.2, z, 1, 'glow'); const l = new T.PointLight('#ff9d3c', 14, 9, 1.6); l.position.set(x, 3, z); s.add(l); }
    const im = (c, w, h, dd) => { const g = new T.BoxGeometry(w, h, dd), m = new T.InstancedMesh(g, mat(c), ZN); m.frustumCulled = false; m.count = 0; s.add(m); return m; };
    this.parts = [im('#5b6b45', .5, .7, .28), im('#8fae62', .34, .34, .34), im('#8fae62', .13, .13, .62), im('#33363f', .4, .72, .24), im('#e8412a', .24, .05, .04)]; this.z = []; this.t = 0;
    this.c = makeChar(char); this.c.hold = true; this.c.armR.rotation.x = -1.45; const g = gun(this.c.armR, 1.2); g.rotation.x = 1.5; g.position.set(0, -.6, .1); s.add(this.c.root); this.p = { x: 0, z: 0, yaw: 0 }; this.hp = 100; this.k = 0;
  }
  paint(dt) {
    this.t += dt; const [b, h, a, l, e] = this.parts, n = Math.min(ZN, this.z.length);
    for (let i = 0; i < n; i++) { const z = this.z[i], yaw = z.yaw || 0, wob = Math.sin(this.t * 6 + i * 1.7) * .09; EU.set(.12, yaw, wob, 'YXZ'); QQ.setFromEuler(EU); const put = (m, x, y, zz) => { V1.set(x, y, zz).applyQuaternion(QQ); V1.x += z.x; V1.z += z.z; V2.setScalar(1); M4.compose(V1, QQ, V2); m.setMatrixAt(i, M4); }; put(b, 0, 1.08, 0); put(h, .03, 1.6, .02); put(a, i % 2 ? .24 : -.24, 1.22, .4); put(l, 0, .38, 0); put(e, .03, 1.64, .19); }
    for (const m of this.parts) { m.count = n; m.instanceMatrix.needsUpdate = true; }
  }
}
export class Zombies extends Base {
  constructor(ctx) {
    super(ctx, 'shoot', {}); this.y = {}; for (const id of this.f ? [ctx.me] : [ctx.a, ctx.b]) { const p = ctx.player(id), y = this.y[id] = new Yard(p.char, p.name); y.cam = new T.PerspectiveCamera(50, 1, .05, 60); if (!this.f) { y.s.fog = null; y.s.add(new T.HemisphereLight('#ffffff', '#8890a0', 1.6)); } }
    this.hs = this.el('hscore'); this.kl = { [ctx.a]: 0, [ctx.b]: 0 }; this.hpOf = { [ctx.a]: 100, [ctx.b]: 100 }; this.score();
    if (this.f) { const y = this.me = this.y[ctx.me]; y.c.root.visible = false; this.p = { x: 0, y: 0, z: 0 }; y.s.add(this.cam); this.vm = gun(this.cam, .9); this.vm.position.set(.22, -.2, -.42); this.cross = this.el('cross'); this.bar = this.el('hbar'); this.bar.innerHTML = '<i></i>'; this.big = this.el('hbig'); this.am = this.el('hnote'); this.am.style.bottom = '70px'; this.hp = 100; this.ammo = 30; this.rl = 0; this.cd = 0; this.kick = 0; this.sp = 0; this.hurt = 0; this.flash = new T.PointLight('#ffd27a', 0, 8); this.cam.add(this.flash); this.flash.position.z = -1; }
  }
  score() { this.hs.innerHTML = ''; for (const id of [this.ctx.a, this.ctx.b]) { const d = document.createElement('span'); d.textContent = `${this.ctx.player(id).name} ♥${Math.max(0, this.hpOf[id])}`; const b = document.createElement('b'); b.textContent = this.kl[id]; d.append(b); this.hs.append(d); } }
  onRt(f, d) { if (d[0] !== 'z') return; this.hpOf[f] = d[4]; this.kl[f] = d[5]; this.score(); const y = this.y[f]; if (!y || f === this.ctx.me) return; y.net = { x: d[1], z: d[2], yaw: d[3] }; const a = d.slice(6); while (y.z.length > a.length / 2) y.z.pop(); for (let i = 0; i < a.length / 2; i++) { const z = y.z[i] || (y.z[i] = { x: a[i * 2], z: a[i * 2 + 1] }); z.nx = a[i * 2]; z.nz = a[i * 2 + 1]; if (Math.hypot(z.nx - z.x, z.nz - z.z) > 2) { z.x = z.nx; z.z = z.nz; } } }
  onEv(e) { if (e.e === 'dead') { if (this.big) this.big.textContent = e.who === this.ctx.me ? 'They got you' : 'You outlived them'; this.over = true; e.who === this.ctx.me ? snd.bad() : snd.win(); } }
  update(dt) {
    this.t += dt;
    if (!this.f) { for (const id in this.y) { const y = this.y[id], k = 1 - Math.exp(-dt * 10); if (y.net) { y.p.x += (y.net.x - y.p.x) * k; y.p.z += (y.net.z - y.p.z) * k; y.p.yaw = lerpA(y.p.yaw, y.net.yaw, k); } for (const z of y.z) { z.x += (z.nx - z.x) * k; z.z += (z.nz - z.z) * k; z.yaw = Math.atan2(y.p.x - z.x, y.p.z - z.z); } y.c.root.position.set(y.p.x, 0, y.p.z); y.c.root.rotation.y = y.p.yaw + Math.PI; y.c.root.rotation.x = this.hpOf[id] <= 0 ? -1.5 : 0; y.c.walk(y.t, .6); y.paint(dt); } return; }
    const y = this.me, p = this.p, i = this.c.poll(dt), Z = y.z, el = this.playing ? (performance.now() - this.t0) / 1000 : 0; this.hint(true); this.cd -= dt; this.hurt -= dt;
    let tgt = null, ta = .34; const o = { x: p.x, y: 1.55, z: p.z }, fw = dirOf(this.yaw, this.pitch);
    for (const z of Z) { const tx = z.x - o.x, ty = -.1, tz = z.z - o.z, L = Math.hypot(tx, ty, tz), dv = { x: tx / L, y: ty / L, z: tz / L }, a = Math.acos(Math.min(1, fw.x * dv.x + fw.y * dv.y + fw.z * dv.z)), sc = a + L * .012; if (sc < ta && rayWorld(o, dv, YARD) > L - .4) { ta = sc; tgt = { z, a, L, dv, tx, tz }; } }
    if (this.c.assist && tgt) { i.lx *= .75; i.ly *= .6; const k = Math.min(1, dt * 6); this.yaw = lerpA(this.yaw, Math.atan2(-tgt.tx, -tgt.tz), k); this.pitch += (Math.asin(tgt.dv.y) - this.pitch) * k; }
    if (!this.over) this.look(i); const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), v = 4.3 * dt; if (this.playing && !this.over) slide(p, (this.c.mx * cs + this.c.my * sn) * v, (-this.c.mx * sn + this.c.my * cs) * v, .34, YARD);
    if (this.rl > 0) { this.rl -= dt; if (this.rl <= 0) this.ammo = 30; } this.flash.intensity = 0;
    const lock = tgt && tgt.a < .06 + .3 / tgt.L; this.cross.classList.toggle('lock', !!(this.c.assist && lock));
    if (this.playing && !this.over && this.rl <= 0 && this.cd <= 0 && (this.c.fire || (TOUCH && lock))) {
      this.cd = .105; this.ammo--; this.kick = 1; this.flash.intensity = 12; snd.rifle(); const d = dirOf(this.yaw + (Math.random() - .5) * .02, this.pitch + (Math.random() - .5) * .02), w = rayWorld(o, d, YARD); let best = null, bd = w; const pad = this.c.assist ? .14 : .05;
      for (const z of Z) { const h = ray(o, d, z.x - .28 - pad, z.x + .28 + pad, 0, 1.85, z.z - .28 - pad, z.z + .28 + pad); if (h < bd) { bd = h; best = z; } }
      if (best) { best.hp -= o.y + d.y * bd > 1.42 ? 2 : 1; best.x += d.x * .08; best.z += d.z * .08; if (best.hp <= 0) { Z.splice(Z.indexOf(best), 1); this.kl[this.ctx.me]++; } } if (this.ammo <= 0) this.rl = 1.5;
    }
    if ((this.c.keys.KeyR) && this.ammo < 30 && this.rl <= 0) this.rl = 1.5;
    if (this.playing && !this.over) {
      this.sp -= dt; const cap = Math.min(ZN - 4, 12 + el * .85); if (this.sp <= 0 && Z.length < cap) { this.sp = Math.max(.11, .85 - el * .0125); let x, zz, n = 0; do { const a = Math.random() * 4 | 0, q = Math.random() * 18 - 9; x = a < 2 ? (a ? 9.5 : -9.5) : q; zz = a < 2 ? q : a === 2 ? 9.5 : -9.5; } while (Math.hypot(x - p.x, zz - p.z) < 6 && ++n < 9); Z.push({ x, z: zz, hp: 3 + Math.floor(el / 22), v: 1.5 + el * .032 + Math.random() * .7, cd: 0 }); if (Math.random() < .25) snd.groan(); }
      for (let a = 0; a < Z.length; a++) { const z = Z[a], dx = p.x - z.x, dz = p.z - z.z, L = Math.hypot(dx, dz) || 1; z.yaw = Math.atan2(dx, dz); z.cd -= dt; if (L > .85) { let mx = dx / L, mz = dz / L; for (let b = Math.max(0, a - 8); b < a; b++) { const q = Z[b], ex = z.x - q.x, ez = z.z - q.z, e = Math.hypot(ex, ez); if (e < .6 && e > .001) { mx += ex / e * .8; mz += ez / e * .8; } } const bx = z.x, bz = z.z; slide(z, mx * z.v * dt, mz * z.v * dt, .26, YARD); if (Math.hypot(z.x - bx, z.z - bz) < z.v * dt * .3) { z.side = z.side || (Math.random() < .5 ? 1 : -1); slide(z, -dz / L * z.side * z.v * dt, dx / L * z.side * z.v * dt, .26, YARD); } } else if (z.cd <= 0) { z.cd = .8; this.hp -= 11 + Math.floor(el / 12); this.hurt = .35; snd.hurt(); } }
      if (this.hp < 100 && this.hurt < -3) this.hp = Math.min(100, this.hp + dt * 9);
      if (this.hp <= 0) { this.hp = 0; this.over = true; this.ctx.g({ a: 'dead' }); }
    }
    y.paint(dt); this.kick = Math.max(0, this.kick - dt * 9); this.vm.position.z = -.42 + this.kick * .05; this.vm.position.x = view.w < view.h ? .13 : .22; this.vm.position.y = -.2 - (this.rl > 0 ? Math.sin((1 - this.rl / 1.5) * Math.PI) * .35 : 0);
    this.cam.position.set(p.x, this.hp <= 0 ? .4 : 1.55, p.z); this.cam.rotation.set(this.pitch + (this.hurt > 0 ? Math.sin(this.t * 50) * .02 : 0), this.yaw, this.hp <= 0 ? .8 : 0);
    this.bar.firstChild.style.width = this.hp + '%'; this.bar.firstChild.style.background = this.hp < 35 ? '#e8412a' : '#5fc267'; this.am.textContent = this.rl > 0 ? 'Reloading' : `${this.ammo} / 30`; y.s.background.set(this.hurt > 0 ? '#5a1c16' : '#1b2230'); this.hpOf[this.ctx.me] = Math.ceil(this.hp);
    this.rt(dt * .55, () => { this.score(); return ['z', r2(p.x), r2(p.z), r2(this.yaw), Math.ceil(this.hp), this.kl[this.ctx.me], ...Z.flatMap(z => [r2(z.x), r2(z.z)])]; });
  }
  render() {
    if (this.f) { this.cam.fov = view.w < view.h ? 85 : 72; draw(this.me.s, this.cam, 0, 0, view.w, view.h); return; }
    this.names(); const tall = view.w < view.h, ids = [this.ctx.a, this.ctx.b]; ids.forEach((id, i) => { const y = this.y[id]; y.cam.position.set(y.p.x * .6, 12.5, y.p.z * .6 + 8); y.cam.lookAt(y.p.x * .6, 0, y.p.z * .6); tall ? draw(y.s, y.cam, 0, i * view.h / 2, view.w, view.h / 2 - 2) : draw(y.s, y.cam, i * view.w / 2, 0, view.w / 2 - 2, view.h); });
  }
  dispose() { super.dispose(); for (const id in this.y) { this.y[id].parts.forEach(m => { m.geometry.dispose(); m.dispose(); }); wipe(this.y[id].s); } }
}

/* ============ GETAWAY (race) ============ */
const PTS = [[-34, 18], [-10, 21], [14, 20], [33, 15], [36, 0], [22, -7], [8, -1], [-3, 4], [-13, -3], [-10, -16], [-25, -22], [-39, -12], [-41, 5]];
const CV = new T.CatmullRomCurve3(PTS.map(p => new T.Vector3(p[0] * 1.45, 0, p[1] * 1.45)), true, 'centripetal'), NS = 360, TP = CV.getSpacedPoints(NS).slice(0, NS), LAPS = 2, RW = 5;
window.__TP = TP; const TN = TP.map((p, i) => { const q = TP[(i + 1) % NS], o = TP[(i + NS - 1) % NS], d = q.clone().sub(o).normalize(); return d; });
const nearT = (x, z, from, span = 14) => { let b = from, bd = 1e9; for (let k = -span; k <= span; k++) { const i = (from + k + NS) % NS, d = (TP[i].x - x) ** 2 + (TP[i].z - z) ** 2; if (d < bd) { bd = d; b = i; } } return [b, Math.sqrt(bd)]; };
function city() {
  const s = new T.Scene(); s.background = new T.Color('#f3a06b'); s.fog = new T.Fog('#f3a06b', 45, 130); lights(s, 1.5, 2.4, '#ffd9a8'); box(s, '#7f9a5c', 320, .1, 320, 0, -.06, 0);
  const strip = (w, y, c, off = 0) => { const v = [], ix = []; TP.forEach((p, i) => { const t = TN[i], nx = -t.z, nz = t.x; v.push(p.x + nx * (off + w), y, p.z + nz * (off + w), p.x + nx * (off - w), y, p.z + nz * (off - w)); const a = i * 2, b = (i + 1) % NS * 2; ix.push(a, b, a + 1, b, b + 1, a + 1); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: c, side: T.DoubleSide })); m.userData.own = 1; s.add(m); };
  strip(RW + 1.1, .0, '#cfc3a6'); strip(RW, .03, '#4a4c52'); for (let i = 0; i < NS; i += 6) { const m = box(s, '#f2cf45', .22, .02, 1.7, TP[i].x, .05, TP[i].z); m.rotation.y = Math.atan2(TN[i].x, TN[i].z); }
  for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) { const nx = -TN[0].z, nz = TN[0].x, o = -RW + .5 + i, m = box(s, (i + j) % 2 ? '#15191a' : '#ffffff', 1, .02, 1, TP[0].x + nx * o + TN[0].x * j, .06, TP[0].z + nz * o + TN[0].z * j); m.rotation.y = Math.atan2(TN[0].x, TN[0].z); }
  let sd = 7; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647, cs = ['#d98f6a', '#8fa3b3', '#c2b18a', '#a86a5c', '#6f8f8a', '#d8c7a2']; let n = 0;
  for (let k = 0; k < 700 && n < 95; k++) { const x = rn() * 170 - 85, z = rn() * 110 - 55; let d = 1e9; for (let i = 0; i < NS; i += 3) d = Math.min(d, Math.hypot(TP[i].x - x, TP[i].z - z)); const w = 4 + rn() * 5; if (d < RW + 2.5 + w * .75) { if (d > RW + 2 && d < RW + 4 && n % 2) { cyl(s, '#7a5a3a', .14, .22, 4.4, x, 2.2, z, 5); for (let a = 0; a < 5; a++) { const l = box(s, '#4d8a45', .4, .06, 2.3, x + Math.sin(a * 1.257) * 1, 4.3, z + Math.cos(a * 1.257) * 1); l.rotation.set(.35, a * 1.257, 0, 'YXZ'); } n++; } continue; } const h = 4 + rn() * rn() * 22; box(s, cs[n % 6], w, h, w, x, h / 2, z); box(s, '#39434a', w + .05, .6, w + .05, x, h * .5, z); box(s, '#39434a', w + .05, .6, w + .05, x, h * .8, z); n++; }
  return s;
}
function car(c, char) { const g = new T.Group(), b = g.b = new T.Group(); g.add(b); box(b, c, 1.75, .5, 3.7, 0, .55, 0); box(b, c, 1.5, .5, 1.7, 0, 1, -.3); box(b, '#22303a', 1.54, .34, 1.5, 0, 1.04, -.3); box(b, '#f5f1e6', .3, .16, .06, -.6, .6, 1.86, 'glow'); box(b, '#f5f1e6', .3, .16, .06, .6, .6, 1.86, 'glow'); box(b, '#d8301f', .34, .14, .06, -.6, .64, -1.86, 'glow'); box(b, '#d8301f', .34, .14, .06, .6, .64, -1.86, 'glow'); box(b, '#15191a', 1.8, .12, .2, 0, .95, -1.8); g.w = []; for (const x of [-1, 1]) for (const z of [-1, 1]) { const w = cyl(g, '#15191a', .36, .36, .28, x * .85, .36, z * 1.15, 10); w.rotation.z = Math.PI / 2; g.w.push(w); } const h = makeChar(char).head; h.position.set(0, 1.2, -.2); h.scale.setScalar(1.25); b.add(h); return g; }
export class Race extends Base {
  constructor(ctx) {
    super(ctx, 'race'); wipe(this.s); this.s = city(); this.s.add(this.cam); this.v = {}; [ctx.a, ctx.b].forEach((id, i) => { const p = ctx.player(id), c = car(i ? '#2e7fc0' : '#d8301f', p.char), o = i ? 2 : -2, n = TN[0], x = TP[0].x - n.z * o - n.x * 3, z = TP[0].z + n.x * o - n.z * 3, yaw = Math.atan2(n.x, n.z); const l = label(p.name); l.position.y = 3.2; l.scale.multiplyScalar(1.7); c.add(l); c.lab = l; this.s.add(c); c.position.set(x, 0, z); c.rotation.y = yaw; this.v[id] = { c, x, z, yaw, sp: 0, pr: 0, net: null, cam: new T.PerspectiveCamera(62, 1, .1, 200) }; });
    this.hs = this.el('hscore'); this.big = this.el('hbig');
    if (this.f) { const v = this.v[ctx.me]; Object.assign(this, { at: 0, vx: 0, vz: 0, tot: 0, vy: v.yaw }); if (!TOUCH) this.el('hnote', 'Steer with A and D or the arrows. Space is the handbrake.'); }
  }
  onRt(f, d) { if (d[0] === 'r') { const v = this.v[f]; v.net = { x: d[1], z: d[2], yaw: d[3] }; v.pr = d[4]; } }
  onEv(e) { if (e.e === 'finish') { this.done = true; this.big.textContent = e.who === this.ctx.me ? 'You made it out' : `${this.ctx.player(e.who).name} got away`; e.who === this.ctx.me ? snd.win() : snd.bad(); } }
  update(dt) {
    this.t += dt; const me = this.v[this.ctx.me];
    for (const id in this.v) { const v = this.v[id]; if (id !== this.ctx.me && v.net) { const k = 1 - Math.exp(-dt * 12), ox = v.x, oz = v.z; v.x += (v.net.x - v.x) * k; v.z += (v.net.z - v.z) * k; v.yaw = lerpA(v.yaw, v.net.yaw, k); v.sp = Math.hypot(v.x - ox, v.z - oz) / Math.max(dt, .001); } }
    if (this.f) {
      this.c.poll(dt); const st = this.c.mx, br = this.c.alt; let [i, off] = nearT(me.x, me.z, this.at); const road = off < RW + .6;
      if (this.playing) {
        const fx = Math.sin(me.yaw), fz = Math.cos(me.yaw); let fs = this.vx * fx + this.vz * fz, ls = this.vx * fz - this.vz * fx; const top = road ? (br ? 13 : 27) : 10; fs += (top - fs) * Math.min(1, dt * (fs > top ? (br ? 1.5 : 2.6) : .75)); ls *= Math.exp(-dt * (br ? 1.6 : 6.5)); this.slip = ls;
        me.yaw -= st * dt * (br ? 2.75 : 1.75) * Math.min(1, fs / 9); const gx = Math.sin(me.yaw), gz = Math.cos(me.yaw); this.vx = gx * fs + gz * ls; this.vz = gz * fs - gx * ls;
        // keep the momentum when the nose turns
        const mom = br ? .9 : .55, ox = fx * fs + fz * ls, oz = fz * fs - fx * ls; this.vx += (ox - this.vx) * mom; this.vz += (oz - this.vz) * mom;
        me.x += this.vx * dt; me.z += this.vz * dt; me.sp = fs; if (br && Math.abs(ls) > 3 && Math.random() < dt * 18) snd.skid();
        let dl = i - this.at; if (dl > NS / 2) dl -= NS; if (dl < -NS / 2) dl += NS; this.tot += dl; this.at = i;
        if (off > RW + 9) { const q = TP[i]; me.x = q.x; me.z = q.z; me.yaw = Math.atan2(TN[i].x, TN[i].z); this.vx = this.vz = 0; }
        me.pr = Math.max(0, r2(this.tot / NS)); if (me.pr >= LAPS && !this.sentF) { this.sentF = true; this.ctx.g({ a: 'finish' }); }
        const wrong = Math.sin(me.yaw) * TN[i].x + Math.cos(me.yaw) * TN[i].z < -.5; if (!this.done) this.big.textContent = wrong ? 'Wrong way' : '';
      }
      this.rt(dt, () => ['r', r2(me.x), r2(me.z), r2(me.yaw), me.pr]);
    }
    for (const id in this.v) { const v = this.v[id], c = v.c; c.position.set(v.x, 0, v.z); const dy = Math.atan2(Math.sin(v.yaw - (v.ly ?? v.yaw)), Math.cos(v.yaw - (v.ly ?? v.yaw))) / Math.max(dt, .004); v.ly = v.yaw; c.rotation.y = v.yaw; c.b.rotation.z += (Math.max(-.12, Math.min(.12, dy * .05)) - c.b.rotation.z) * .15; }
    this.hs.innerHTML = ''; const o = [this.ctx.a, this.ctx.b].sort((x, y) => this.v[y].pr - this.v[x].pr); o.forEach((id, i) => { const d = document.createElement('span'); d.textContent = `${i + 1}. ${this.ctx.player(id).name}`; const b = document.createElement('b'); b.textContent = `${Math.min(LAPS, Math.floor(this.v[id].pr) + 1)}/${LAPS}`; d.append(b); this.hs.append(d); });
    const gap = Math.hypot(this.v[this.ctx.a].x - this.v[this.ctx.b].x, this.v[this.ctx.a].z - this.v[this.ctx.b].z); for (const id in this.v) this.v[id].c.lab.visible = this.f && id !== this.ctx.me && gap > 13;
    for (const id in this.v) { const v = this.v[id], k = v.cy == null ? 1 : 1 - Math.exp(-dt * 5); v.cy = v.cy == null ? v.yaw : lerpA(v.cy, v.yaw, k); v.cam.position.set(v.x - Math.sin(v.cy) * 7.6, 3.9, v.z - Math.cos(v.cy) * 7.6); v.cam.lookAt(v.x + Math.sin(v.cy) * 5, 1.2, v.z + Math.cos(v.cy) * 5); v.cam.fov = 60 + Math.min(16, v.sp * .55); }
  }
  render() { if (this.f) return draw(this.s, this.v[this.ctx.me].cam, 0, 0, view.w, view.h); this.names(); const tall = view.w < view.h; [this.ctx.a, this.ctx.b].forEach((id, i) => { const c = this.v[id].cam; tall ? draw(this.s, c, 0, i * view.h / 2, view.w, view.h / 2 - 2) : draw(this.s, c, i * view.w / 2, 0, view.w / 2 - 2, view.h); }); }
}

/* ============ the quiet one ============ */
const ROOM = [{ x: 0, z: -7.1, w: 14.6, d: .4, h: 3, c: '#4a3f3a' }, { x: 0, z: 7.1, w: 14.6, d: .4, h: 3, c: '#4a3f3a' }, { x: -7.1, z: 0, w: .4, d: 14.6, h: 3, c: '#453b36' }, { x: 7.1, z: 0, w: .4, d: 14.6, h: 3, c: '#453b36' }, { x: 0, z: 0, w: 2.6, d: 1.4, h: .9, c: '#6b4b34' }, { x: -4.4, z: -2.6, w: 1.2, d: 2.6, h: 2.2, c: '#5a4030' }, { x: 4.4, z: 2.6, w: 1.2, d: 2.6, h: 2.2, c: '#5a4030' }, { x: 3.4, z: -4.2, w: 2.6, d: 1.1, h: .8, c: '#6d3b34' }, { x: -3.4, z: 4.2, w: 2.6, d: 1.1, h: .8, c: '#6d3b34' }, { x: 5.6, z: -1.6, w: .9, d: .9, h: 1.2, c: '#54493c' }, { x: -5.6, z: 1.6, w: .9, d: .9, h: 1.2, c: '#54493c' }];
export class Knife extends Base {
  constructor(ctx, g) {
    super(ctx, 'knife'); const s = this.s; this.g0 = g; s.background = new T.Color(this.f ? '#000000' : '#04140a'); box(s, '#5a4a3e', 15, .1, 15, 0, -.05, 0); addBoxes(s, ROOM); this.hemi = new T.HemisphereLight(this.f ? '#8090b0' : '#6dff9a', this.f ? '#000000' : '#0c3a1c', this.f ? .07 : 5.5); s.add(this.hemi);
    const sp = g.side ? [[-6, 0], [6, 0]] : [[6, 0], [-6, 0]]; this.m = {}; [ctx.a, ctx.b].forEach((id, i) => { const p = ctx.player(id), c = makeChar(p.char); s.add(c.root); this.m[id] = c; c.cur = { x: sp[i][0], z: sp[i][1], yaw: i === g.side ? Math.PI / 2 : -Math.PI / 2, sp: 0 }; c.cur.yaw = sp[i][0] < 0 ? -Math.PI / 2 : Math.PI / 2; this.net[id] = { ...c.cur }; if (!this.f) { const l = label(p.name, '#8dffb4'); l.position.y = 2.6; l.scale.multiplyScalar(1.5); c.root.add(l); c.root.scale.setScalar(1.25); } });
    this.k = knifeMesh(s, 1.3); this.k.position.set(g.spot[0], .12, g.spot[1]); this.k.rotation.y = 1; this.kl = new T.PointLight('#cfe4ff', 0, 2.2); this.kl.position.set(g.spot[0], .5, g.spot[1]); s.add(this.kl);
    if (this.f) { const n = this.m[ctx.me].cur; this.p = { x: n.x, y: 0, z: n.z }; this.yaw = n.yaw; this.m[ctx.me].root.visible = false; this.lamp = new T.PointLight('#ffd9a0', 1.5, 5, 1.1); s.add(this.lamp); this.vm = knifeMesh(this.cam, .9); this.vm.position.set(.2, -.2, -.45); this.vm.visible = false; this.sw = 0; this.tryG = 0; this.hb = 0; if (this.c.fireBtn) this.c.fireBtn.style.display = 'none'; }
  }
  state(g) { if (g.holder) { this.k.visible = false; this.kl.visible = false; if (this.f && g.holder === this.ctx.me && !this.has) { this.has = true; this.vm.visible = true; snd.ok(); if (this.c.fireBtn) this.c.fireBtn.style.display = ''; } if (!this.f && this.holder !== g.holder) { this.holder = g.holder; const c = this.m[g.holder]; c.hold = true; c.armR.rotation.x = -1.4; const k = knifeMesh(c.armR, 1.2); k.position.y = -.6; k.rotation.x = 1.5; } } }
  onRt(f, d) { if (d[0] === 'p') this.net[f] = { x: d[1], z: d[2], yaw: d[3], sp: d[4], k: d[5] }; }
  flick() { this.lit = 1.6; snd.tick(); }
  onEv(e) { if (e.e === 'stab') { snd.stab(); this.m[e.who].down = true; this.end = true; this.lit = 3; if (e.who === this.ctx.me) this.dead = true; } }
  update(dt) {
    this.t += dt; const me = this.ctx.me; this.lit = Math.max(0, (this.lit || 0) - dt); const glow = (Math.sin(this.t * 1.5) > .93 ? 1 : 0); this.kl.intensity = glow * 1.2;
    const el = this.playing ? (performance.now() - this.t0) / 1000 : 0; if (this.f) this.hemi.intensity = this.lit ? 2.2 : .07 + Math.max(0, el - 45) * .012;
    for (const id in this.m) { if (id === me) continue; const c = this.m[id], n = this.net[id], u = c.cur, k = 1 - Math.exp(-dt * 12); u.x += (n.x - u.x) * k; u.z += (n.z - u.z) * k; u.yaw = lerpA(u.yaw, n.yaw, k); c.root.position.set(u.x, 0, u.z); c.root.rotation.set(c.down ? -1.5 : 0, u.yaw + Math.PI, 0, 'YXZ'); c.walk(this.t * .6, n.sp); if (n.k && !c.kn && this.f) { c.kn = knifeMesh(c.armR, 1.2); c.kn.position.y = -.6; c.kn.rotation.x = 1.5; c.hold = true; c.armR.rotation.x = -1.4; } }
    if (!this.f) return; const i = this.c.poll(dt), p = this.p; if (!this.dead) this.look(i); const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), v = (this.has ? 2.75 : 2.5) * dt, mv = Math.hypot(this.c.mx, this.c.my); if (this.playing && !this.end) slide(p, (this.c.mx * cs + this.c.my * sn) * v, (-this.c.mx * sn + this.c.my * cs) * v, .3, ROOM);
    const foe = this.m[this.foe].cur, dist = Math.hypot(foe.x - p.x, foe.z - p.z); this.stp = (this.stp || 0) - dt * mv; if (mv > .2 && this.stp <= 0 && this.playing) { this.stp = .5; snd.step(.12); } this.fst = (this.fst || 0) - dt * (this.net[this.foe].sp || 0); if (this.fst <= 0 && (this.net[this.foe].sp || 0) > .2) { this.fst = .5; snd.step(Math.max(0.005, .5 - dist * .05)); }
    this.hb -= dt; if (this.hb <= 0 && this.playing && !this.end) { this.hb = Math.max(.42, Math.min(1.6, dist * .19)); snd.beat(Math.max(.05, .5 - dist * .045)); }
    this.tryG -= dt; if (!this.has && this.k.visible && this.st === 'play' && this.tryG <= 0 && Math.hypot(p.x - this.g0.spot[0], p.z - this.g0.spot[1]) < 1.15) { this.tryG = .12; this.ctx.g({ a: 'grab' }); }
    this.sw = Math.max(0, this.sw - dt); if (this.has && (i.press || (TOUCH && dist < 1.4)) && this.sw <= 0 && !this.end) { this.sw = .7; snd.step(.4); if (dist < 1.75) { const dx = (foe.x - p.x) / dist, dz = (foe.z - p.z) / dist; if (-sn * dx - cs * dz > .35) this.ctx.g({ a: 'stab' }); } }
    this.vm.position.z = -.45 - Math.sin(Math.min(1, this.sw / .7) * Math.PI) * .3; this.cam.position.set(p.x, this.dead ? .25 : 1.5 + Math.sin(this.t * 7) * .02 * mv, p.z); this.cam.rotation.set(this.pitch, this.yaw, this.dead ? 1.2 : 0); this.lamp.position.set(p.x - sn * .5, 1.5, p.z - cs * .5); this.lamp.intensity = 1.5 + Math.sin(this.t * 9) * .12;
    this.rt(dt, () => ['p', r2(p.x), r2(p.z), r2(this.yaw), r2(mv), this.has ? 1 : 0]);
  }
  render() { if (!this.f) overhead(this.cam, 0, 0, 15.5, 15, this.t, .5); else this.cam.fov = view.w < view.h ? 80 : 68; draw(this.s, this.cam, 0, 0, view.w, view.h); }
}
// Puts a marker over a 3D spot, or pins it to the screen edge with an arrow when it's off screen or behind you.
const _v = new T.Vector3();
export function edgeMark(cam, x, y, z, el, pad = 46) { _v.set(x, y, z).project(cam); const back = _v.z > 1, W = view.w, H = view.h; let sx = (_v.x * .5 + .5) * W, sy = (-_v.y * .5 + .5) * H; if (back) { sx = W - sx; sy = H - sy; } const on = !back && sx > pad && sx < W - pad && sy > pad && sy < H - pad; if (!on) { const cx = W / 2, cy = H / 2, dx = sx - cx, dy = sy - cy, k = Math.min((W / 2 - pad) / Math.abs(dx || 1e-3), (H / 2 - pad) / Math.abs(dy || 1e-3)); sx = cx + dx * k; sy = cy + dy * k; el.style.setProperty('--a', Math.atan2(dy, dx) + 'rad'); } el.style.transform = `translate(${sx}px,${sy}px)`; el.classList.toggle('edge', !on); return on; }
export { slide, floorAt, ray, rayWorld, dirOf, overhead, lerpA, r2, hitBox };
export const GAMES3D = { race: Race, knife: Knife };
