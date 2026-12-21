// Dead Weight: a smoky back room, one card table, one revolver far too big for anyone to hold.
// Take turns lifting it and pulling once. The crowd can pay to slip in more bullets.
import { T, Q, cine, envMap, skin, cloth, poly, gunmetal, glow, rbox, uvBox, Batch, paint } from './gfx.js';
import { view } from './world.js';
import { fighter, FX, snd } from './actors.js';
import { say } from './announcer.js';
const hud = document.getElementById('hud'), V = (...a) => new T.Vector3(...a), sm = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, cl = (v, a, b) => Math.max(a, Math.min(b, v)), pk = a => a[Math.floor(Math.random() * a.length)];
const SEAT = 1.75, CLICK = ['Click. Breathe.', 'Empty. For now.', 'The chamber was kind.', 'Pass it across.', 'Nothing. Lucky you.'], BANG = ['And that is that.', 'Somebody pick up that chair.', 'Well. The odds were posted.'], LOAD = ['Somebody paid for that.', 'One more in the drum.', 'The crowd wants a show.'];

// The revolver: an oversized long-barrel six-shooter of my own design. Built along +z, grip at the origin, muzzle at +z.
function revolver() {
  const g = new T.Group(), blue = gunmetal('#2c3136', .32), brass = skin('#b48a3c', .35, .8), wood = skin('#5a2f1c', .6), dark = poly('#0c0c0d', .5);
  const b2 = new Batch(); b2.add(wood, rbox(.13, .34, .17, .05), 0, -.12, -.05); b2.add(brass, rbox(.14, .05, .18, .02), 0, -.3, -.07); b2.add(blue, rbox(.12, .16, .36, .03), 0, .1, .12); b2.add(blue, rbox(.05, .07, .06, .01), 0, .2, -.06); b2.add(blue, rbox(.04, .03, .07, .01), 0, .25, -.1); b2.add(blue, rbox(.02, .08, .02, .005), 0, .0, .1); b2.add(blue, rbox(.03, .025, .9, .005), 0, .2, .72); b2.add(brass, rbox(.012, .05, .03, .004), 0, .23, 1.14); b2.build(g);
  const tube = (r, y, len, z, m) => { const c = new T.Mesh(new T.CylinderGeometry(r, r, len, 10), m); c.rotation.x = Math.PI / 2; c.position.set(0, y, z); g.add(c); return c; };
  tube(.06, .15, .9, .72, blue); tube(.025, .06, .7, .62, blue); tube(.075, .15, .06, 1.14, brass); const bore = tube(.032, .15, .02, 1.175, dark);
  const tg = new T.Mesh(new T.TorusGeometry(.07, .014, 6, 14), brass); tg.rotation.y = Math.PI / 2; tg.position.set(0, -.02, .1); g.add(tg);
  // the drum: six chambers you can see from the front
  const drum = new T.Group(); drum.position.set(0, .11, .2); g.add(drum); const dm = new T.Mesh(new T.CylinderGeometry(.15, .15, .22, 6), blue); dm.rotation.x = Math.PI / 2; dm.rotation.y = Math.PI / 6; drum.add(dm);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, h = new T.Mesh(new T.CylinderGeometry(.035, .035, .225, 8), dark); h.rotation.x = Math.PI / 2; h.position.set(Math.cos(a) * .085, Math.sin(a) * .085, 0); drum.add(h); const fl = new T.Mesh(new T.BoxGeometry(.02, .02, .2), brass); fl.position.set(Math.cos(a + .52) * .145, Math.sin(a + .52) * .145, 0); drum.add(fl); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.drum = drum; g.hammer = null; g.muzzle = V(0, .15, 1.2); return g;
}

export class Roulette {
  constructor(ctx, G) {
    this.ctx = ctx; this.f = ctx.me === ctx.a || ctx.me === ctx.b; this.t = 0; this.els = []; this.k = ''; this.shake = 0; this.drumA = 0; this.drumT = 0;
    const s = this.s = new T.Scene(); s.background = new T.Color('#0d0b0a'); s.fog = new T.FogExp2('#1a1512', .06); s.environment = envMap(); s.environmentIntensity = .18;
    s.add(new T.HemisphereLight('#8a7660', '#1a1410', .75));
    const lamp = this.lamp = new T.SpotLight('#ffcf8a', 95, 10, .75, .5, 1.4); lamp.position.set(0, 2.9, 0); lamp.target.position.set(0, 0, 0); s.add(lamp, lamp.target);
    if (Q.shadow) { lamp.castShadow = true; lamp.shadow.mapSize.setScalar(Math.min(2048, Q.shadow)); lamp.shadow.bias = -.002; lamp.shadow.normalBias = .03; }
    this.fill = new T.PointLight('#c4462a', 3, 9, 2); this.fill.position.set(-3.6, 1.6, 2.4); s.add(this.fill); // the red exit sign glow
    this.flashL = new T.PointLight('#ffd08a', 0, 7, 2); s.add(this.flashL); for (const z of [-1.2, 1.2]) { const f = new T.PointLight('#ffb870', 7, 4.5, 2); f.position.set(0, 2.1, z); s.add(f); }
    // the room: plank floor, brick walls, a bar shelf, a door with a red exit sign, crates, a coat rack
    const floor = paint((x, w, h) => { for (let i = 0; i < 8; i++) { const v = 38 + Math.random() * 14 | 0; x.fillStyle = `rgb(${v + 18},${v + 8},${v})`; x.fillRect(0, i * h / 8, w, h / 8 - 2); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, i * h / 8 - 2, w, 2); } for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .25})`; x.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 30, 1); } }, Q.tex, Q.tex, { roughness: .8 }); floor.map.wrapS = floor.map.wrapT = T.RepeatWrapping; floor.map.repeat.set(3, 3);
    const fl = new T.Mesh(new T.PlaneGeometry(12, 12), floor); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
    const b = new Batch(), brick = skin('#3c2219', .9), felt = cloth('#1f4a32'), rim = skin('#3a2214', .5), brass = skin('#b48a3c', .35, .8), wood = skin('#4a2a18', .65), dark = poly('#141110', .8), glass = skin('#3b5a3a', .15, .1);
    b.add(brick, uvBox(9, 3.4, .3, 1.4), 0, 1.7, -4.2); b.add(brick, uvBox(9, 3.4, .3, 1.4), 0, 1.7, 4.2); b.add(brick, uvBox(.3, 3.4, 8.4, 1.4), -4.4, 1.7, 0); b.add(brick, uvBox(.3, 3.4, 8.4, 1.4), 4.4, 1.7, 0);
    // round card table on a pedestal
    const top = new T.Mesh(new T.CylinderGeometry(1.15, 1.15, .06, 40), felt); top.position.y = .76; top.receiveShadow = true; s.add(top); const ring = new T.Mesh(new T.TorusGeometry(1.16, .05, 8, 40), rim); ring.rotation.x = Math.PI / 2; ring.position.y = .79; s.add(ring);
    b.add(rim, new T.CylinderGeometry(.12, .16, .72, 10), 0, .38, 0); b.add(rim, new T.CylinderGeometry(.5, .55, .05, 16), 0, .03, 0);
    // stuff on the table: chips, scattered cards, an ashtray, a bottle and two glasses
    const chipC = ['#c9332b', '#e8e1cf', '#2b5aa8', '#1a1a1a'];
    for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, r = .5 + Math.random() * .4, n = 1 + Math.random() * 6 | 0; for (let k = 0; k < n; k++) b.add(skin(chipC[i % 4], .5), new T.CylinderGeometry(.045, .045, .014, 12), Math.cos(a) * r, .8 + k * .015, Math.sin(a) * r); }
    for (let i = 0; i < 6; i++) { const m = new T.Mesh(new T.BoxGeometry(.11, .004, .16), skin('#efe9da', .6)); m.position.set((Math.random() - .5) * 1.2, .795, (Math.random() - .5) * .9); m.rotation.y = Math.random() * 3; s.add(m); }
    b.add(dark, new T.CylinderGeometry(.11, .09, .04, 14), .62, .81, -.35); b.add(glass, new T.CylinderGeometry(.06, .07, .3, 12), -.7, .94, .25); b.add(glass, new T.CylinderGeometry(.025, .03, .12, 8), -.7, 1.14, .25);
    for (const [x, z] of [[-.45, .55], [.45, -.6]]) b.add(skin('#d8c7a0', .1, .1), new T.CylinderGeometry(.04, .035, .09, 10), x, .84, z);
    // chairs for the two players
    for (const z of [-SEAT, SEAT]) { const sg = Math.sign(z); b.add(wood, rbox(.55, .06, .5, .02), 0, .52, z); for (const [x, q] of [[-.23, -.2], [.23, -.2], [-.23, .2], [.23, .2]]) b.add(wood, rbox(.05, .52, .05, .01), x, .26, z + q); b.add(wood, rbox(.55, .6, .05, .02), 0, .85, z + sg * .25); }
    // back bar along the far wall, bottles, a door, an exit sign, crates and a coat rack
    b.add(wood, rbox(3.4, 1.05, .5, .04), 1.6, .52, -3.85); b.add(wood, rbox(3.4, .06, .3, .01), 1.6, 1.7, -4.0); for (let i = 0; i < 11; i++) b.add(skin(pk(['#3b5a3a', '#5a3a1a', '#2a3a55', '#6b5b2b']), .15, .1), new T.CylinderGeometry(.04, .05, .28, 8), .1 + i * .29, 1.87, -4.0);
    b.add(wood, rbox(1.1, 2.2, .08, .02), -2.6, 1.1, 4.05); b.add(brass, rbox(.06, .06, .08, .01), -2.2, 1.05, 4.0); b.add(glow('#ff3a22', 2.4), rbox(.5, .16, .04, .01), -2.6, 2.45, 4.02);
    for (const [x, z, sc] of [[3.4, 3.2, 1], [3.6, 2.4, .8], [3.3, 2.8, .7]]) b.add(wood, rbox(.7 * sc, .55 * sc, .6 * sc, .03), x, .275 * sc + (sc === .7 ? .55 : 0), z);
    b.add(dark, new T.CylinderGeometry(.03, .03, 1.8, 6), -3.6, .9, -3.2); b.add(dark, new T.CylinderGeometry(.25, .3, .04, 10), -3.6, .02, -3.2); b.add(cloth('#3a3530'), rbox(.4, .8, .15, .05), -3.6, 1.35, -3.05);
    // the lamp: a green shade on a chain
    b.add(dark, new T.CylinderGeometry(.008, .008, 1, 4), 0, 3.4, 0);
    b.build(s); s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const shade = this.shade = new T.Mesh(new T.ConeGeometry(.38, .26, 18, 1, true), skin('#1f4a32', .5)); shade.material.side = T.DoubleSide; shade.position.set(0, 2.98, 0); s.add(shade); const bulb = new T.Mesh(new T.SphereGeometry(.06, 10, 8), glow('#ffe2a8', 5)); bulb.position.y = -.08; shade.add(bulb);
    // a haze layer you can see under the lamp
    const haze = paint((x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,220,170,.22)'); g.addColorStop(1, 'rgba(255,220,170,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, 128, 128);
    const cone = new T.Mesh(new T.ConeGeometry(1.3, 2.4, 24, 1, true), new T.MeshBasicMaterial({ map: haze.map, transparent: true, opacity: .55, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false })); cone.position.y = 1.75; this.cone = cone; s.add(cone);
    this.fx = new FX(s); this.m = {};
    [ctx.a, ctx.b].forEach((id, i) => { const p = ctx.player(id), c = fighter(p.char, ['#c8641e', '#2b7fa8'][i]); const z = i ? SEAT : -SEAT; c.z = z; c.yaw = i ? Math.PI : 0; c.sit(); c.root.position.set(0, -.04, z); c.root.rotation.y = c.yaw; c.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); s.add(c.root); this.m[id] = c; c.lift = 0; c.dead = 0; c.relief = 0; c.sweat = 0; });
    // whoever else is in the room stands around in the dark
    (ctx.all ? ctx.all() : []).filter(id => id !== ctx.a && id !== ctx.b).slice(0, 6).forEach((id, i, A) => { const p = ctx.player(id); if (!p) return; const c = fighter(p.char, '#555'), a = (i + .5) / A.length * Math.PI * .8 + Math.PI * .6, r = 3.5; c.root.position.set(Math.cos(a) * r, 0, Math.sin(a) * r * .8); c.root.lookAt(0, 0, 0); s.add(c.root); });
    this.gun = revolver(); this.gun.scale.setScalar(1); s.add(this.gun); this.gunP = V(0, .86, 0); this.gunSpin = 0;
    this.cam = new T.PerspectiveCamera(48, 1, .05, 40);
    // HUD: the drum readout, the big word, a note, and one button
    this.top = this.el('dw-top'); this.word = this.el('hbig dw-word'); this.sub = this.el('hnote dw-sub');
    this.btn = document.createElement('button'); this.btn.type = 'button'; this.btn.className = 'dw-btn'; this.btn.onclick = () => this.act(); hud.append(this.btn); this.els.push(this.btn); this.btn.style.display = 'none';
    this.key = e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && this.btn.style.display !== 'none' && !this.btn.disabled) { e.preventDefault(); this.act(); } }; addEventListener('keydown', this.key);
    this.g = G;
  }
  el(c, t = '') { const d = document.createElement('div'); d.className = c; d.textContent = t; hud.append(d); this.els.push(d); return d; }
  name(i) { const p = this.ctx.player(i); return p ? p.name : '?'; }
  stage() {}
  act() { const g = this.g; if (!g) return; if (this.f && g.who === this.ctx.me && g.stage === 'aim') { if (this.t - (this.aimT || 0) < 1.4) return; this.ctx.g({ a: 'pull' }); snd.clack(.6, 700); this.btn.disabled = true; } else if (!this.f && g.canLoad) { this.ctx.g({ a: 'load' }); snd.clack(.5, 1100); } }
  drumUI(g) { const d = document.createElement('div'); d.className = 'dw-drum'; for (let i = 0; i < 6; i++) { const c = document.createElement('i'), a = i / 6 * Math.PI * 2 - Math.PI / 2; c.style.left = `${50 + Math.cos(a) * 34}%`; c.style.top = `${50 + Math.sin(a) * 34}%`; if (g.fired.includes(i)) c.className = 'spent'; else if (i === g.pos) c.className = 'next'; c.textContent = g.fired.includes(i) ? '' : '?'; d.append(c); }
    const left = 6 - g.pos, odds = left ? Math.round(g.n / left * 100) : 100, info = document.createElement('div'); info.className = 'dw-info'; info.innerHTML = `<b>${g.n}</b> bullet${g.n === 1 ? '' : 's'} in <b>${left}</b> chamber${left === 1 ? '' : 's'}<span>Next pull: ${odds}% chance</span>${g.extra ? `<small>Crowd added ${g.extra} of ${g.max}</small>` : ''}`;
    const nm = document.createElement('div'); nm.className = 'dw-names'; nm.innerHTML = [g.a, g.b].map(id => `<span class="${id === g.who && ['aim', 'hammer'].includes(g.stage) ? 'on' : ''}">${this.name(id).replace(/[<&]/g, '')} · ${g.pulls[id]} pull${g.pulls[id] === 1 ? '' : 's'}</span>`).join('');
    this.top.replaceChildren(nm, d, info); }
  state(g) { this.g = g; this.drumUI(g); const me = this.ctx.me, mine = g.who === me, W = this.name(g.who);
    // the button: the holder pulls, the crowd buys bullets, the other fighter waits
    if (this.f) { const show = mine && g.stage === 'aim'; this.btn.style.display = show ? '' : 'none'; this.btn.className = 'dw-btn pull'; this.btn.textContent = 'PULL THE TRIGGER'; if (show && this.k !== g.t + 'aim') this.btn.disabled = false; }
    else { const open = ['intro', 'aim', 'click'].includes(g.stage); this.btn.style.display = open ? '' : 'none'; this.btn.className = 'dw-btn load'; this.btn.disabled = !g.canLoad; this.btn.textContent = g.extra >= g.max ? 'Drum is full of extras' : !g.canLoad ? 'No room left' : `Load a bullet · ${this.ctx.practice ? 'free' : '$' + g.price}`; }
    const k = g.t + g.stage; if (k === this.k) return; this.k = k;
    if (g.stage === 'intro') { this.word.textContent = 'Dead Weight'; this.word.className = 'hbig dw-word'; this.sub.textContent = this.f ? 'One bullet. Six chambers. You take turns. Last one in their chair wins.' : 'Pay to load more bullets. Nobody sees where they go.'; snd.tick(); }
    if (g.stage === 'aim') { this.aimT = this.t; this.word.className = 'hbig dw-word'; this.word.textContent = mine ? 'Your turn' : `${W}’s turn`; this.sub.textContent = mine ? 'Lift it. Pull when you’re ready.' : this.f ? 'They’re lifting it.' : `${W} has it.`; this.slide = g.who; this.slideT = this.t; snd.tick(); clearTimeout(this.wt); this.wt = setTimeout(() => { if (this.g && this.g.stage === 'aim') this.word.classList.add('fade'); }, 1700); }
    if (g.stage === 'hammer') { this.word.textContent = '…'; this.word.className = 'hbig dw-word hold'; this.sub.textContent = ''; this.hamT = this.t; snd.coin && snd.coin(); }
    if (g.stage === 'click' && g.res) { this.word.textContent = 'click'; this.word.className = 'hbig dw-word click'; this.sub.textContent = `${this.name(g.res.who)} lives. Gun goes across.`; snd.clack(1, 1800); const c = this.m[g.res.who]; c.relief = 1; this.drumA += Math.PI / 3; }
    if (g.stage === 'bang' && g.res) { this.word.textContent = 'BANG'; this.word.className = 'hbig dw-word bang'; this.sub.textContent = `${this.name(g.res.who)} is out. ${this.name(g.res.who === g.a ? g.b : g.a)} wins.`; this.boom(g.res.who); clearTimeout(this.wt); this.wt = setTimeout(() => this.word.classList.add('up'), 1300); setTimeout(() => say(pk(BANG), { force: true }), 1600); }
  }
  onRt() {}
  onEv(e) { if (e.e === 'load') { const me = e.by === this.ctx.me; this.sub.textContent = me ? 'You slipped in another bullet.' : this.f ? 'Someone slipped in another bullet.' : `${this.name(e.by)} loaded another bullet.`; snd.clack(.8, 1400); setTimeout(() => snd.clack(.6, 900), 140); this.drumSpin = 1; this.pop(this.top); }
    if (e.e === 'slow') this.sub.textContent = `${this.name(e.who)} took too long. The gun decided.`; }
  pop(el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  boom(id) { const c = this.m[id]; c.dead = .001; c.vx = 0; this.shake = 1; this.flashT = 1; snd.shot('sniper', 1.2); snd.boom && snd.boom(.8); snd.hurt && setTimeout(() => snd.hurt(), 90); const m = this.gun.localToWorld(this.gun.muzzle.clone()); this.fx.puff(m.x, m.y, m.z, .1, .8, .12, '#ffd08a', 1, 'flash', 8); for (let i = 0; i < 4; i++) this.fx.puff(m.x, m.y, m.z, .1, 1.2, 1.6, '#9a948a', .5); const hd = V(0, 1.5, 0); c.root.localToWorld(hd); this.fx.gore(hd.x, hd.y, hd.z, '#5d0f0c', 18); this.fx.bits && this.fx.bits(hd.x, hd.y, hd.z, 14, '#6a1410', 2.2, .8, 0, .4, c.z > 0 ? 1 : -1); this.gunFly = { t: 0, v: V((Math.random() - .5) * 2, 3.2, -Math.sign(c.z) * 1.2), p: this.gun.position.clone(), r: V(4 + Math.random() * 4, 2, 3) }; this.lampSwing = 1; }
  update(dt) {
    this.t += dt; const g = this.g; if (!g) return; const T0 = this.t;
    // hands and the gun
    for (const id in this.m) { const c = this.m[id], hold = g.who === id && ['aim', 'hammer', 'click', 'bang'].includes(g.stage) && !(g.stage === 'click' && T0 - this.slideT > 99); const want = hold && !(g.stage === 'click') ? 1 : 0;
      c.lift += (want - c.lift) * Math.min(1, dt * (want ? 1.3 : 3)); c.relief = Math.max(0, c.relief - dt * .6);
      if (c.dead > 0) { c.dead += dt; const k = c.dead, f1 = Math.min(1, k * k * 2.2), b = k > .7 ? Math.abs(Math.sin((k - .7) * 9)) * Math.exp(-(k - .7) * 5) * .12 : 0; c.root.rotation.set(0, c.yaw, 0); c.root.rotateX(-(f1 * 1.5 - b)); c.root.rotateZ(Math.sin(k * 3) * .1 * (1 - f1)); c.root.position.y = -.04 - f1 * .32; c.root.position.z = c.z + Math.sign(c.z) * f1 * .6; c.head.rotation.x = -.6 * Math.min(1, k * 8) + Math.sin(k * 6) * .1 * Math.exp(-k * 2); c.armL.rotation.set(-2.6 * Math.min(1, k * 4) + Math.sin(k * 7) * .3 * Math.exp(-k), 0, .9 * Math.min(1, k * 3)); c.armR.rotation.set(-2.2 * Math.min(1, k * 4), 0, -1.1 * Math.min(1, k * 3)); c.legL.rotation.x = -1.45 - f1 * .7 + Math.sin(k * 8) * .2 * Math.exp(-k * 2); c.legR.rotation.x = -1.45 - f1 * .4; continue; }
      // a heavy, shaky lift: the arms rise slowly, droop, and get heaved back up
      const L = sm(c.lift), droop = Math.max(0, Math.sin(T0 * .9 + (c.z > 0 ? 2 : 0))) ** 6 * .35 * L, tremble = (Math.sin(T0 * 31) * .5 + Math.sin(T0 * 47) * .5) * .025 * L * (1 + (g.stage === 'hammer' ? 2 : 0));
      const breathe = Math.sin(T0 * 1.6 + c.z) * .03; c.armR.rotation.set(-.25 - L * (1.85 - droop) + tremble, 0, L * .28 - .05); c.armL.rotation.set(-.25 - L * (1.85 - droop) - tremble, 0, -L * .28 + .05); c.torso.rotation.x = breathe + L * .08 - c.relief * .15; c.head.rotation.x = -L * .15 + c.relief * .3 + (g.stage === 'hammer' && g.who === id ? .12 : 0); c.head.rotation.y = !hold ? Math.sin(T0 * .6 + c.z) * .15 : Math.sin(T0 * 2.2) * .04;
      c.L = L; c.droop = droop; c.tremble = tremble; }
    // where the gun is: lying on the table, sliding across, or in the holder's hands pointed back at their face
    if (this.gunFly) { const F = this.gunFly; F.t += dt; F.v.y -= 9.8 * dt; F.p.addScaledVector(F.v, dt); if (F.p.y < .1) { F.p.y = .1; if (F.v.y < -1) snd.clack(.7, 500); F.v.y *= -.3; F.v.x *= .6; F.v.z *= .6; F.r.multiplyScalar(.5); } this.gun.position.copy(F.p); this.gun.rotation.x += F.r.x * dt; this.gun.rotation.y += F.r.y * dt; this.gun.rotation.z += F.r.z * dt; }
    else { const h = this.m[g.who]; if (h) { const L = h.L || 0, sg = h.z > 0 ? -1 : 1, rest = V(0, .86, -sg * .25 + sg * .0), held = V(Math.sin(T0 * 1.3) * .04, 1.02 + h.droop * -.25 * 0 - (h.droop || 0) * .3 + (h.tremble || 0) * 2, h.z + sg * .78), aimAt = V((h.tremble || 0) * 1.5, 1.48, h.z + sg * .12);
        const p = rest.clone().lerp(held, L); this.gun.position.copy(p); if (L > .02) { const look = V(0, .86, -sg * 3).lerp(aimAt, sm(L * 1.15)); this.gun.lookAt(look); } else { this.gun.rotation.set(0, sg > 0 ? Math.PI : 0, Math.PI / 2); this.gun.position.y = .88; } } }
    this.drumT += (this.drumA - this.drumT) * Math.min(1, dt * 8); if (this.drumSpin) { this.drumSpin = Math.max(0, this.drumSpin - dt * .8); } this.gun.drum.rotation.z = this.drumT + (this.drumSpin || 0) * 14;
    // the lamp sways; after the shot it swings hard
    this.lampSwing = Math.max(0, (this.lampSwing || 0) - dt * .25); const sw = Math.sin(T0 * .8) * .05 + Math.sin(T0 * 2.4) * .25 * this.lampSwing; this.shade.position.x = Math.sin(sw) * .5; this.shade.rotation.z = -sw; this.lamp.position.x = this.shade.position.x; this.cone.position.x = this.shade.position.x * .6; this.cone.rotation.z = -sw * .5;
    this.lamp.intensity = 95 * (.93 + Math.sin(T0 * 23) * .03 + (Math.random() < .006 ? -.45 : 0)); this.flashT = Math.max(0, (this.flashT || 0) - dt * 5); this.flashL.intensity = this.flashT * 60; this.flashL.position.copy(this.gun.position);
    if (Math.random() < dt * 3) this.fx.puff((Math.random() - .5) * 3, .8 + Math.random() * 1.6, (Math.random() - .5) * 3, .6, 1.6, 5, '#8a8077', .07);
    // camera: wide on the table, then tighter on whoever holds the gun, and right in on the hammer
    const tall = view.w < view.h, h = this.m[g.who], hz = h ? h.z : 0; this.shake = Math.max(0, this.shake - dt * 1.6);
    let pos, look, fov; const st = g.stage;
    const sg = hz > 0 ? 1 : -1;
    if (st === 'intro' || st === 'load' || !h) { const a = T0 * .15; pos = V(Math.sin(a) * 2.5, 2.1, Math.cos(a) * 1.2 + .6); look = V(0, .9, 0); fov = tall ? 74 : 56; }
    else if (st === 'bang') { const k = Math.min(1, (T0 - (this.bT || (this.bT = T0))) * .35); pos = V(2.6 + k * .2, 1.3 + k * .5, hz * .95); look = V(0, .4, hz * 1.5); fov = tall ? 74 : 54; }
    else { const k = st === 'hammer' ? sm((T0 - this.hamT) / 1.4) : sm((T0 - (this.aimT || 0)) / 3) * .3;
      // over the other player's shoulder at whoever holds the gun, then pushing in on their face for the hammer
      pos = V(.75, 2.0, -hz * 1.38).lerp(V(.3, 1.62, hz - sg * .95), k); look = V(0, 1.2, hz * .8).lerp(V(0, 1.45, hz), k); fov = (tall ? 70 : 50) - k * (tall ? 16 : 12); }
    if (st !== 'bang') this.bT = 0;
    this.cam.position.lerp(pos, Math.min(1, dt * 3)); this.lk = this.lk ? this.lk.lerp(look, Math.min(1, dt * 4)) : look.clone(); const sh = this.shake * this.shake * .12; this.cam.position.x += (Math.random() - .5) * sh; this.cam.position.y += (Math.random() - .5) * sh; this.cam.lookAt(this.lk); this.cam.fov = fov; this.cam.aspect = view.w / view.h; this.cam.updateProjectionMatrix();
    // controller: A or RT pulls / loads
    try { const P = navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) : null; if (P) { const d = (P.buttons[0] && P.buttons[0].pressed) || (P.buttons[7] && P.buttons[7].value > .5); if (d && !this.pd && this.btn.style.display !== 'none' && !this.btn.disabled) this.act(); this.pd = d; } } catch {}
    this.fx.update(dt);
  }
  render() { cine(this.s, this.cam, 0, 0, view.w, view.h, { time: this.t, expo: 1.45 }); }
  dispose() { this.gone = 1; removeEventListener('keydown', this.key); clearTimeout(this.wt); this.els.forEach(e => e.remove()); this.s.traverse(o => { if (o.isLight && o.shadow && o.shadow.map) o.shadow.dispose(); }); }
}
