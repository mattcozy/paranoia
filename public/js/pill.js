// Bitter Pill: a secret mode. The fake game card glitches, the lights cut, both players get bagged and dragged off,
// and they wake up on a neon game show stage. One holds two pills and knows which is poisoned, offers one,
// and the other can keep it or swap. Both swallow. Silent masked guards stand behind them. The crowd watches.
import { T, Q, cine, envMap, skin, cloth, poly, glow, rbox, Batch, paint } from './gfx.js';
import { view } from './world.js';
import { fighter, FX, snd, label } from './actors.js';
import { Ragdoll } from './ragdoll.js';
const hud = document.getElementById('hud'), V = (...a) => new T.Vector3(...a), sm = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const SEAT = 1.35, COLS = [['#ff4fa3', 'PINK'], ['#2de0d0', 'TEAL']], NEON = ['#ff2fd0', '#2de0ff', '#ffe23a', '#7a5cff'];

function screenTex() { const c = document.createElement('canvas'); c.width = 512; c.height = 288; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return { c, x: c.getContext('2d'), t }; }
function pillMesh(col) { const g = new T.Group(), a = skin(col, .25), w = skin('#f4f1ea', .3); const r = .05, L = .07;
  const c1 = new T.Mesh(new T.CylinderGeometry(r, r, L, 16), a); c1.position.y = L / 2; const s1 = new T.Mesh(new T.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), a); s1.position.y = L;
  const c2 = new T.Mesh(new T.CylinderGeometry(r, r, L, 16), w); c2.position.y = -L / 2; const s2 = new T.Mesh(new T.SphereGeometry(r, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), w); s2.position.y = -L;
  g.add(c1, s1, c2, s2); g.rotation.z = Math.PI / 2; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); const o = new T.Group(); o.add(g); return o; }
// A masked guard: black suit, gloves, a blank white mask with two eye slits. Arms folded.
function guard() { const g = new T.Group(), b = new Batch(), suit = cloth('#121216'), shirt = cloth('#1d1d24'), mask = skin('#efece6', .35), dark = poly('#050506', .6);
  for (const x of [-.12, .12]) { b.add(suit, rbox(.17, .86, .2, .04), x, .43, 0); b.add(dark, rbox(.18, .08, .28, .03), x, .04, .04); }
  b.add(suit, rbox(.56, .66, .3, .08), 0, 1.2, 0); b.add(shirt, rbox(.12, .5, .02, .01), 0, 1.25, .155);
  b.add(suit, rbox(.62, .14, .22, .05), 0, 1.22, .2); b.add(dark, rbox(.14, .14, .14, .04), -.22, 1.23, .3); b.add(dark, rbox(.14, .14, .14, .04), .22, 1.21, .3); // folded arms
  b.add(suit, rbox(.34, .38, .34, .1), 0, 1.78, 0); b.add(mask, rbox(.3, .34, .05, .08), 0, 1.78, .17); b.add(dark, rbox(.08, .022, .02, .006), -.065, 1.82, .2); b.add(dark, rbox(.08, .022, .02, .006), .065, 1.82, .2);
  b.build(g); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g; }

export class Pill {
  constructor(ctx, G, den) {
    this.ctx = ctx; this.den = den; this.timers = []; this.me = ctx.me; this.f = ctx.me === ctx.a || ctx.me === ctx.b; this.t = 0; this.els = []; this.k = ''; this.g = G; this.on = 0;
    const s = this.s = new T.Scene(); s.background = new T.Color('#05030a'); s.fog = new T.FogExp2('#0a0614', .045); s.environment = envMap(); s.environmentIntensity = .25;
    this.hemi = new T.HemisphereLight('#5a3cff', '#0a0418', 0); s.add(this.hemi);
    this.spots = [-SEAT, SEAT].map((z, i) => { const L = new T.SpotLight(i ? '#9fe8ff' : '#ffb2e2', 0, 12, .36, .45, 1.2); L.position.set(i ? 2 : -2, 6, z); L.target.position.set(0, .8, z); s.add(L, L.target); if (Q.shadow) { L.castShadow = true; L.shadow.mapSize.setScalar(Math.min(1024, Q.shadow)); L.shadow.bias = -.002; } return L; });
    this.key = new T.SpotLight('#ffffff', 0, 12, .5, .5, 1.3); this.key.position.set(0, 7, 0); this.key.target.position.set(0, 1, 0); s.add(this.key, this.key.target);
    this.rims = NEON.slice(0, 2).map((c, i) => { const L = new T.PointLight(c, 0, 10, 1.6); L.position.set(i ? 4 : -4, 2.2, -2.5); s.add(L); return L; });
    // LED floor: a disc of tiles we repaint as it boots and pulses
    this.ledC = document.createElement('canvas'); this.ledC.width = this.ledC.height = 256; this.ledX = this.ledC.getContext('2d'); this.ledT = new T.CanvasTexture(this.ledC); this.ledT.colorSpace = T.SRGBColorSpace;
    const fm = new T.MeshStandardMaterial({ color: '#0a0a12', roughness: .55, metalness: .3, emissive: '#ffffff', emissiveMap: this.ledT, emissiveIntensity: .9 });
    const floor = new T.Mesh(new T.CircleGeometry(6, 64), fm); floor.rotation.x = -Math.PI / 2; floor.position.y = .3; floor.receiveShadow = true; s.add(floor);
    const b = new Batch(), metal = poly('#16161e', .4), edge = poly('#0c0c12', .5);
    b.add(edge, new T.CylinderGeometry(6.05, 6.3, .3, 64), 0, .15, 0);
    const ground = new T.Mesh(new T.PlaneGeometry(60, 60), poly('#07060c', .9)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; s.add(ground);
    // neon rings around the stage
    this.rings = [[6.12, .31, NEON[0]], [6.4, .05, NEON[1]]].map(([r, y, c]) => { const m = new T.Mesh(new T.TorusGeometry(r, .035, 8, 96), glow(c, 0)); m.rotation.x = Math.PI / 2; m.position.y = y; s.add(m); return m; });
    // podium with a lit tray, two stools
    b.add(metal, new T.CylinderGeometry(.38, .5, 1.0, 24), 0, .8, 0); this.trayM = glow('#ffffff', 0); const tray = new T.Mesh(new T.CylinderGeometry(.5, .5, .05, 32), this.trayM); tray.position.y = 1.32; s.add(tray); b.add(metal, new T.CylinderGeometry(.55, .55, .04, 32), 0, 1.29, 0);
    for (const z of [-SEAT, SEAT]) { b.add(metal, new T.CylinderGeometry(.24, .24, .06, 20), 0, .92, z); b.add(metal, new T.CylinderGeometry(.04, .04, .6, 8), 0, .62, z); b.add(metal, new T.CylinderGeometry(.22, .26, .04, 16), 0, .33, z); }
    // truss arch, three giant screens, the bleachers in the dark
    for (const x of [-7.5, 7.5]) b.add(metal, rbox(.35, 8, .35, .03), x, 4, -5); b.add(metal, rbox(15.4, .35, .35, .03), 0, 8, -5); b.add(metal, rbox(15.4, .35, .35, .03), 0, 8, 4);
    for (const x of [-7.5, 7.5]) b.add(metal, rbox(.35, .35, 9, .03), x, 8, -.5);
    for (let r = 0; r < 6; r++) for (const sd of [-1, 1]) b.add(edge, rbox(4, .4, 1.1, .02), sd * (9 + r * .9), .2 + r * .55, 2 + r * .2);
    for (let r = 0; r < 6; r++) b.add(edge, rbox(10, .4, 1.1, .02), 0, .2 + r * .55, 9 + r * 1.1);
    b.build(s); s.traverse(o => { if (o.isMesh && !o.castShadow) { o.receiveShadow = true; } });
    this.scr = [[0, 4.4, -5.6, 7.2, 4], [-6.2, 4, -4.6, 3.6, 2.4], [6.2, 4, -4.6, 3.6, 2.4]].map(([x, y, z, w, h], i) => { const S = screenTex(), m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: S.t, toneMapped: false })); m.position.set(x, y, z); if (i) m.rotation.y = -Math.sign(x) * .35; s.add(m); const fr = new T.Mesh(rbox(w + .2, h + .2, .1, .02), poly('#0c0c12', .5)); fr.position.set(x, y, z - .06); fr.rotation.y = m.rotation.y; s.add(fr); return { S, m }; });
    // phone lights in the empty-looking crowd
    const pts = []; for (let i = 0; i < 260; i++) { const sd = Math.random(); if (sd < .5) { const r = Math.random() * 6 | 0; pts.push((Math.random() < .5 ? -1 : 1) * (9 + r * .9 + (Math.random() - .5) * 3.6) , .8 + r * .55, 2 + r * .2 + (Math.random() - .5)); } else { const r = Math.random() * 6 | 0; pts.push((Math.random() - .5) * 9.6, .8 + r * .55, 9 + r * 1.1); } }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); this.crowd = new T.Points(pg, new T.PointsMaterial({ color: '#fff6d8', size: .07, transparent: true, opacity: 0, depthWrite: false })); s.add(this.crowd);
    // lasers from the truss
    this.las = []; const lm = c => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (let i = 0; i < (Q.lite ? 4 : 8); i++) { const m = new T.Mesh(new T.CylinderGeometry(.012, .012, 14, 6), lm(NEON[i % 4])); m.geometry.translate(0, -7, 0); const x = -6 + i * (12 / ((Q.lite ? 4 : 8) - 1)); m.position.set(x, 8, -5); s.add(m); this.las.push({ m, ph: i * .8 }); }
    // the two players on stools, a guard behind each
    this.fx = new FX(s); this.m = {}; this.gu = [];
    [ctx.a, ctx.b].forEach((id, i) => { const p = ctx.player(id), c = fighter(p.char, ['#c8641e', '#2b7fa8'][i]); const z = i ? SEAT : -SEAT; c.z = z; c.yaw = i ? Math.PI : 0; c.sit(); c.root.position.set(0, .48, z); c.root.rotation.y = c.yaw; c.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); s.add(c.root); this.m[id] = c; c.lift = 0; c.shake = 0;
      const gd = guard(); gd.position.set(i ? .55 : -.55, .3, z + (i ? 1.4 : -1.4)); gd.rotation.y = i ? Math.PI : 0; s.add(gd); this.gu.push(gd); });
    this.pills = COLS.map(([c]) => { const p = pillMesh(c); p.scale.setScalar(1.8); s.add(p); return p; }); this.pp = [V(-.2, 1.42, 0), V(.2, 1.42, 0)]; this.pills.forEach((p, i) => p.position.copy(this.pp[i]));
    this.skull = label('POISONED', '#ff3a3a'); this.skull.visible = false; this.skull.scale.multiplyScalar(.5); s.add(this.skull);
    this.cam = new T.PerspectiveCamera(50, 1, .05, 80);
    // HUD
    this.word = this.el('hbig bp-word'); this.sub = this.el('hnote bp-sub'); this.bar = this.el('bp-btns'); this.over = this.el('bp-over');
    this.kd = e => { const b = [...this.bar.querySelectorAll('button')]; if (!b.length) return; if (e.code === 'Digit1' || e.code === 'ArrowLeft') { e.preventDefault(); b[0].click(); } if (e.code === 'Digit2' || e.code === 'ArrowRight') { e.preventDefault(); b[1] && b[1].click(); } }; addEventListener('keydown', this.kd);
    this.paintLed(0); this.paintScreens();
  }
  el(c) { const d = document.createElement('div'); d.className = c; hud.append(d); this.els.push(d); return d; }
  name(i) { const p = this.ctx.player(i); return p ? p.name : '?'; }
  btns(list) { this.bar.replaceChildren(...list.map(([txt, cls, fn]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bp-b ' + cls; b.innerHTML = txt; b.onclick = () => { if (b.disabled) return; [...this.bar.querySelectorAll('button')].forEach(x => x.disabled = true); fn(); }; return b; })); }
  paintLed(k) { const x = this.ledX, n = 16, w = 256 / n, t = this.t; x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); if (!k) { this.ledT.needsUpdate = true; return; } const st = this.g && this.g.stage;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const cx = i - n / 2 + .5, cy = j - n / 2 + .5, r = Math.hypot(cx, cy); if (r / (n / 2) > k) continue; const wave = Math.sin(r * .9 - t * (st === 'swallow' ? 7 : 2.2)) * .5 + .5, c = NEON[(Math.floor(r + t * .5)) % 4]; x.globalAlpha = .15 + wave * .55; x.fillStyle = st === 'reveal' && this.g.loser ? (this.flashRed ? '#ff2020' : c) : c; x.fillRect(i * w + 1, j * w + 1, w - 2, w - 2); } x.globalAlpha = 1; this.ledT.needsUpdate = true; }
  paintScreens() { const g = this.g || {}, st = g.stage, D = this.name(g.dealer), Tk = this.name(g.taker);
    const main = this.scr[0].S, x = main.x; x.fillStyle = '#07040f'; x.fillRect(0, 0, 512, 288); if (this.on > .1) { const gr = x.createLinearGradient(0, 0, 512, 288); gr.addColorStop(0, '#2a0b3d'); gr.addColorStop(1, '#061a2a'); x.fillStyle = gr; x.fillRect(0, 0, 512, 288);
      x.textAlign = 'center'; x.fillStyle = '#ff4fa3'; x.font = '900 64px Bowlby, Impact, sans-serif'; x.fillText('BITTER', 256, 92); x.fillStyle = '#2de0d0'; x.fillText('PILL', 256, 156);
      x.fillStyle = '#fff'; x.font = '700 22px sans-serif'; const line = st === 'wake' ? 'One is poisoned. Only the dealer knows which.' : st === 'offer' ? `${D} is choosing which pill to offer` : st === 'decide' ? `${Tk}: keep it, or swap?` : st === 'swallow' ? 'Swallow.' : st === 'reveal' && g.loser ? `${this.name(g.loser === g.a ? g.b : g.a).toUpperCase()} SURVIVES` : ''; x.fillText(line, 256, 214); if (st === 'reveal' && g.loser) { x.fillStyle = '#ff3a3a'; x.font = '900 30px Bowlby, Impact, sans-serif'; x.fillText(`${this.name(g.loser).toUpperCase()} TOOK THE POISON`, 256, 258); } }
    main.t.needsUpdate = true;
    this.scr.slice(1).forEach((sc, i) => { const x = sc.S.x; x.fillStyle = '#07040f'; x.fillRect(0, 0, 512, 288); if (this.on > .1) { x.fillStyle = COLS[i][0]; x.beginPath(); x.ellipse(256, 130, 150, 56, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#f4f1ea'; x.fillRect(256, 74, 150, 112); x.beginPath(); x.ellipse(406, 130, 0.1, 56, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.font = '900 40px Bowlby, Impact, sans-serif'; x.textAlign = 'center'; x.fillText(COLS[i][1], 256, 250); } sc.S.t.needsUpdate = true; });
  }
  state(g) { this.g = g; const me = this.me, D = this.name(g.dealer), Tk = this.name(g.taker), isD = me === g.dealer, isT = me === g.taker, k = g.stage + (g.offer ?? '') + (g.swap ?? '');
    if (k === this.k) return; this.k = k; this.st0 = this.t; const st = g.stage;
    if (st === 'fake') this.over.innerHTML = `<div class="black fakeout bp-fake"><h1>${g.fake}</h1><p>${this.name(g.a)} vs ${this.name(g.b)}</p><div class="load"><i></i></div></div>`;
    if (st === 'load') { this.over.innerHTML = `<div class="black fakeout bp-fake glitch"><h1>${g.fake}</h1><p>${this.name(g.a)} vs ${this.name(g.b)}</p><div class="load"><i></i></div></div>`; }
    if (st === 'grab') this.grab();
    if (st === 'wake') this.wake();
    this.paintScreens(); this.skull.visible = false; this.bar.replaceChildren();
    if (st === 'offer') { this.word.className = 'hbig bp-word'; this.word.textContent = isD ? 'You’re the dealer' : isT ? `${D} is the dealer` : `${D} deals`; this.sub.textContent = isD ? `You know which one is poisoned. Offer ${Tk} one pill. They can keep it or swap.` : isT ? `${D} knows which pill is poisoned. They’re picking one to offer you.` : `${D} knows which pill is poisoned. ${Tk} doesn’t.`;
      if (isD) { this.skull.visible = g.poison != null; this.btns(COLS.map(([c, n], i) => [`Offer the <b style="color:${c}">${n}</b> pill${g.poison === i ? ' <small>(poisoned)</small>' : ''}`, 'c' + i, () => { snd.clack(.6, 900); this.ctx.g({ a: 'offer', i }); }])); } setTimeout(() => this.word.classList.add('fade'), 2600); }
    if (st === 'decide') { const oc = COLS[g.offer]; this.word.className = 'hbig bp-word'; this.word.innerHTML = isT ? `${D} offers you <b style="color:${oc[0]}">${oc[1]}</b>` : `${Tk} is deciding`; this.sub.textContent = isT ? `${D} knows which one is poisoned. Keep the ${oc[1].toLowerCase()} pill, or swap for the other one?` : isD ? `You offered the ${oc[1].toLowerCase()} pill. Keep a straight face.` : `${D} offered the ${oc[1].toLowerCase()} pill. Keep it or swap?`;
      if (isT) this.btns([['KEEP IT', 'keep', () => { snd.clack(.6, 700); this.ctx.g({ a: 'keep' }); }], ['SWAP', 'swap', () => { snd.clack(.6, 1100); this.ctx.g({ a: 'swap' }); }]]); if (isD) this.skull.visible = g.poison != null; snd.heart(.25); }
    if (st === 'swallow') { this.word.className = 'hbig bp-word hold'; this.word.textContent = g.swap ? 'SWAPPED' : 'KEPT'; this.sub.textContent = 'Both of you. Swallow.'; snd.heart(.5); this.hb = this.t; setTimeout(() => { this.word.textContent = '…'; }, 1500); setTimeout(() => snd.gulp(), 2400); setTimeout(() => snd.gulp(), 2600); }
    if (st === 'reveal' && g.loser) { const L = this.name(g.loser), W = this.name(g.loser === g.a ? g.b : g.a); this.word.className = 'hbig bp-word dead'; this.word.textContent = ''; this.sub.textContent = ''; const c = this.m[g.loser]; c.shake = .001; this.poisonP = this.pillOf(g.loser); setTimeout(() => snd.cough(), 600); setTimeout(() => snd.cough(), 1700); setTimeout(() => { this.word.textContent = `${W} lives`; this.sub.textContent = `${L} took the poison.`; snd.reveal(true); }, 3300); }
  }
  stage() {}
  pillOf(id) { const g = this.g, tp = g.swap ? 1 - g.offer : g.offer; return id === g.taker ? tp : 1 - tp; }
  onEv(e) { if (e.e === 'auto') this.sub.textContent = `${this.name(e.who)} ran out of time. It was decided for them.`; if (e.e === 'swap') { snd.clack(1, 1300); this.swapT = this.t; } }
  onRt() {}
  // The grab happens in the room everyone's sitting in: the lights cut, a door opens, masked men run in,
  // bag the two players, and drag them out. The two players' screens go to the bag once it's on.
  grab() { this.over.innerHTML = ''; this.gT = this.t; const den = this.den; if (!den || !den.seats) { this.bagView(0); return; }
    const S = den.s, door = this.door = new T.Group(); door.position.set(0, 0, -6.95); const dm = new T.Mesh(new T.PlaneGeometry(1.4, 2.5), new T.MeshBasicMaterial({ color: '#fff1d0', transparent: true, opacity: 0, toneMapped: false })); dm.position.y = 1.25; door.add(dm); this.doorM = dm.material; S.add(door);
    this.doorL = new T.SpotLight('#ffe6b0', 0, 14, .5, .6, 1.2); this.doorL.position.set(0, 2.4, -6.6); this.doorL.target.position.set(0, 0, -1); S.add(this.doorL, this.doorL.target); this.alarm = new T.PointLight('#ff2a2a', 0, 16, 1.4); this.alarm.position.set(0, 3.4, 0); S.add(this.alarm);
    this.l0 = [den.l.intensity, den.spot.intensity]; this.raid = []; this.lit = []; S.traverse(o => { if (o.isLight && o !== this.doorL && o !== this.alarm) this.lit.push([o, o.intensity]); });
    [this.ctx.a, this.ctx.b].forEach((id, n) => { const seat = den.seats.get(id); if (!seat) return; const c = seat.c; seat.c.root.updateMatrixWorld(true); const home = { parent: c.root.parent, pos: c.root.position.clone(), q: c.root.quaternion.clone() };
      const bag = new T.Mesh(new T.BoxGeometry(.62, .66, .62), cloth('#8a6a3e')); bag.position.y = .2; bag.scale.setScalar(.001); c.head.add(bag); const tie = new T.Mesh(new T.TorusGeometry(.2, .03, 6, 16), poly('#3a2a18', .8)); tie.rotation.x = Math.PI / 2; tie.position.y = -.12; bag.add(tie);
      const W = new T.Vector3(); seat.g.getWorldPosition(W); const men = [-1, 1].map(sd => { const m = guard(); m.position.set(sd * .5 + (n ? .4 : -.4), 0, -6.7); S.add(m); return m; });
      this.raid.push({ id, seat, c, home, bag, men, at: W, n }); });
    snd.thump(.8); setTimeout(() => snd.thump(.6), 450); this.timers = (this.timers || []).concat([setTimeout(() => snd.drag(), 2900), setTimeout(() => snd.drag(), 3900), setTimeout(() => snd.thump(.7), 5100)]); }
  raidUpdate(dt) { const den = this.den, k = this.t - this.gT; if (!this.raid) return;
    // lights: flicker, cut to near dark with a red alarm, then the door spills light in
    const dim = k < .5 ? (Math.random() < .5 ? 1 : .1) : .08; for (const [o, i0] of this.lit) o.intensity = i0 * dim; this.dark = 1 - dim; this.alarm.intensity = k > .5 ? (Math.sin(k * 9) > 0 ? 18 : 2) : 0; const op = sm((k - .6) / .5) * (1 - sm((k - 5.4) / .6)); this.doorM.opacity = op; this.doorL.intensity = op * 160;
    for (const r of this.raid) { const { c, men, at, bag } = r, dir = Math.atan2(at.x, at.z), side = new T.Vector3(Math.cos(dir), 0, -Math.sin(dir));
      const run = sm((k - .8 - r.n * .25) / 1.2), grab = k > 2.1 + r.n * .2, drag = sm((k - 2.7 - r.n * .2) / 2.4), out = new T.Vector3(r.n ? .45 : -.45, 0, -7.6), tgt = at.clone().lerp(out, drag);
      if (grab && c.root.parent !== this.den.s) { this.den.s.attach(c.root); snd.thump(.5); }
      bag.scale.setScalar(sm((k - 2.0 - r.n * .2) / .35) || .001);
      if (c.root.parent === this.den.s) { const p = tgt.clone(); p.y = .55 - drag * .05; c.root.position.lerp(p, Math.min(1, dt * 8)); c.root.rotation.set(-.9 * sm((k - 2.3) / .5), Math.atan2(-(out.x - at.x), -(out.z - at.z)), 0, 'YXZ'); const fl = k < 3.4 ? 1 : .35; c.armL.rotation.set(-2.6 + Math.sin(k * 13) * .5 * fl, 0, .5); c.armR.rotation.set(-2.6 + Math.cos(k * 11) * .5 * fl, 0, -.5); c.legL.rotation.x = -.4 + Math.sin(k * 15) * .4 * fl; c.legR.rotation.x = -.4 + Math.cos(k * 14) * .4 * fl; }
      men.forEach((m, i) => { const sd = i ? 1 : -1, st = new T.Vector3(sd * .5 + (r.n ? .4 : -.4), 0, -6.7), beside = at.clone().addScaledVector(side, sd * .55).add(new T.Vector3(-Math.sin(dir) * .2, 0, -Math.cos(dir) * .2)), dst = drag > 0 ? tgt.clone().addScaledVector(side, sd * .55) : beside; const p = run < 1 ? st.clone().lerp(beside, run) : dst; const prev = m.position.clone(); m.position.lerp(p, Math.min(1, dt * 9)); const mv = m.position.clone().sub(prev); if (mv.lengthSq() > 1e-6) m.rotation.y = Math.atan2(mv.x, mv.z); else m.rotation.y = Math.atan2(at.x - m.position.x, at.z - m.position.z); m.position.y = mv.length() > .004 ? Math.abs(Math.sin(k * 14)) * .06 : 0; }); }
    // everyone left in the room turns to stare at the door
    for (const [id, s] of den.seats) if (!this.raid.some(r => r.id === id)) { s.c.head.rotation.y += ((k > 1 ? Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(Math.PI - s.a), Math.cos(Math.PI - s.a)))) : 0) - s.c.head.rotation.y) * Math.min(1, dt * 5); }
    // fighters: once your bag is on, your screen is the bag. The crowd keeps watching until the door shuts.
    if (this.f && k > 2.25 && !this.bagged) this.bagView(); if (!this.f && k > 5.4 && !this.told) { this.told = 1; this.word.className = 'hbig bp-word'; this.word.textContent = 'They took them'; this.sub.textContent = `${this.name(this.ctx.a)} and ${this.name(this.ctx.b)} were dragged out.`; } }
  bagView() { this.bagged = 1; this.over.innerHTML = `<div class="bp-black bp-bag"><p class="bp-t">hey—</p></div>`; snd.breathe(); this.timers.push(setTimeout(() => { const t = this.over.querySelector('.bp-t'); if (t) t.textContent = 'what is this'; }, 1100), setTimeout(() => { const t = this.over.querySelector('.bp-t'); if (t) t.textContent = '…'; }, 3000)); }
  unraid() { if (!this.raid) return; const den = this.den; for (const r of this.raid) { const { c, home, bag, men } = r; c.head.remove(bag); bag.geometry.dispose(); men.forEach(m => den.s.remove(m)); home.parent.attach ? home.parent.add(c.root) : 0; c.root.position.copy(home.pos); c.root.quaternion.copy(home.q); c.sit && c.sit(); c.armL.rotation.set(0, 0, 0); c.armR.rotation.set(0, 0, 0); c.root.position.copy(home.pos); }
    den.s.remove(this.door, this.doorL, this.doorL.target, this.alarm); for (const [o, i0] of this.lit || []) o.intensity = i0; den.l.intensity = this.l0[0]; den.spot.intensity = this.l0[1]; this.raid = null; this.dark = 0; }
  wake() { // the bag comes off, the stage boots up around you
    this.unraid(); this.word.textContent = ''; this.sub.textContent = ''; this.over.innerHTML = `<div class="bp-black bp-bag off"></div>`; this.bootT = this.t; snd.boot(); setTimeout(() => { this.over.innerHTML = ''; }, 1400); setTimeout(() => { this.word.className = 'hbig bp-word'; this.word.textContent = 'BITTER PILL'; this.sub.textContent = 'Two pills. One is poisoned. One of you knows which.'; }, 1600); }
  update(dt) {
    this.t += dt; const g = this.g; if (!g) return; const T0 = this.t, st = g.stage; if (st === 'grab' && this.raid) { this.raidUpdate(dt); const tall = view.w < view.h, k = this.t - this.gT; this.cam.position.lerp(tall ? V(4.6, 6.2, 6.4) : V(3.2, 4.4, 5.6), k < .1 ? 1 : Math.min(1, dt * 2)); this.cam.lookAt(0, .7, -2); this.cam.fov = tall ? 68 : 50; this.cam.aspect = view.w / view.h; this.cam.updateProjectionMatrix(); return; }
    // power: off until the wake-up, then boot with a few flickers
    const want = ['wake', 'offer', 'decide', 'swallow', 'reveal'].includes(st) ? 1 : 0; if (want && this.bootT != null) { const k = T0 - this.bootT; this.on = k < .35 ? (Math.random() < .5 ? 1 : 0) : k < .8 ? .4 + (Math.random() < .3 ? .6 : 0) : Math.min(1, this.on + dt); } else if (want) this.on = Math.min(1, this.on + dt); else this.on = 0;
    const on = this.on, pulse = st === 'swallow' ? (Math.sin(T0 * 7.5) * .5 + .5) : 1, red = st === 'reveal' && g.loser && T0 - this.st0 > 2.8;
    this.hemi.intensity = on * .4; this.spots.forEach((L, i) => L.intensity = on * (st === 'decide' && i === (g.taker === this.ctx.b ? 1 : 0) ? 190 : 120) * (.6 + .4 * pulse)); this.key.intensity = on * 60; this.rims.forEach(L => L.intensity = on * 14);
    this.rings.forEach((r, i) => { r.material.emissiveIntensity = on * (2 + Math.sin(T0 * 3 + i) * 1.2) * pulse; if (red) r.material.emissive.set('#ff2020'); }); this.trayM.emissiveIntensity = on * 1.2; this.crowd.material.opacity = on * (.55 + Math.sin(T0 * 9) * .05);
    this.las.forEach((L, i) => { L.m.material.opacity = on * .55 * (st === 'swallow' ? pulse : 1); L.m.rotation.z = Math.sin(T0 * .7 + L.ph) * .55; L.m.rotation.x = .35 + Math.sin(T0 * .5 + L.ph * 1.7) * .3; });
    this.flashRed = red && Math.sin(T0 * 10) > 0; this.ledA = (this.ledA || 0) + dt; if (this.ledA > .08) { this.ledA = 0; this.paintLed(on && this.bootT != null ? Math.min(1, (T0 - this.bootT) * .9) : on); if (st === 'reveal' && red) this.paintScreens(); }
    // pills: on the tray, slid toward whoever is offered, swapped in an arc, raised to mouths
    const D = this.m[g.dealer], Tk = this.m[g.taker]; if (D && Tk) { const tz = Tk.z * .32, dz = D.z * .32;
      for (let i = 0; i < 2; i++) { const p = this.pills[i]; let to = this.pp[i].clone();
        if (g.offer != null) { const mine = i === g.offer; to = V(0, 1.4, mine ? tz : dz); to.x = mine ? .05 : -.05; }
        if (g.swap && g.offer != null) { const mine = i !== g.offer; to = V(mine ? .05 : -.05, 1.4, mine ? tz : dz); }
        if (st === 'swallow' || st === 'reveal') { const who = this.pillOf(g.taker) === i ? Tk : D, k = sm((T0 - this.st0 - .4) / 1.6), mouth = V(0, 1.78, who.z * .82); if (st === 'reveal' || T0 - this.st0 > 2.4) { p.visible = false; continue; } to = to.clone().lerp(mouth, k); }
        p.visible = true; const arc = g.swap && this.swapT != null ? Math.sin(Math.min(1, (T0 - this.swapT) / .7) * Math.PI) * .35 * (i ? 1 : -1) : 0; p.position.lerp(V(to.x + arc * .5, to.y + Math.abs(arc), to.z), Math.min(1, dt * 5)); p.rotation.y += dt * (st === 'decide' ? .8 : .3); }
      if (this.skull.visible && g.poison != null) this.skull.position.copy(this.pills[g.poison].position).add(V(0, .22, 0));
      // bodies: breathing, the dealer's hand nudging the pill, both hands up to swallow, the poisoned one shaking then collapsing
      for (const id in this.m) { const c = this.m[id]; if (c.rag && c.rag.on) { c.rag.update(dt); continue; }
        const up = st === 'swallow' ? sm((T0 - this.st0 - .3) / 1.2) * (1 - sm((T0 - this.st0 - 2.8) / .6)) : 0, nudge = st === 'offer' && id === g.dealer ? .3 + Math.sin(T0 * 2) * .05 : 0;
        c.armR.rotation.set(-.25 - up * 2.2 - nudge, 0, -.05 - up * .25); c.armL.rotation.set(-.2, 0, .05); c.torso.rotation.x = Math.sin(T0 * 1.4 + c.z) * .025 + (st === 'decide' && id === g.taker ? .08 : 0); c.head.rotation.x = up * -.25; c.head.rotation.y = st === 'decide' && id === g.taker ? Math.sin(T0 * .9) * .2 : 0;
        if (c.shake > 0) { c.shake += dt; const k = c.shake, sh = Math.min(1, k / 1.2) * .12; c.root.position.x = (Math.random() - .5) * sh; c.torso.rotation.x = .3 * Math.min(1, k) + (Math.random() - .5) * sh * 2; c.armL.rotation.set(-2.5 + (Math.random() - .5) * .3, 0, .6); c.armR.rotation.set(-2.5 + (Math.random() - .5) * .3, 0, -.6); c.head.rotation.x = Math.sin(k * 14) * .15;
          if (k > 2.6) { c.rag = new Ragdoll(c, [], .3); c.rag.start({ x: 0, y: .48, z: c.z }, c.yaw, { x: (Math.random() - .5) * .6, z: Math.sign(c.z) }, 0, .3); c.rag.v.x *= .4; c.rag.v.z *= .4; c.rag.w.multiplyScalar(.45); c.shake = 0; snd.thump(.6); } } } }
    // guards: dead still, a slow head turn now and then
    this.gu.forEach((gd, i) => { gd.rotation.y = (i ? Math.PI : 0) + Math.sin(T0 * .3 + i * 2) * .06; });
    // camera
    const tall = view.w < view.h, k0 = T0 - (this.st0 || 0); let pos, look, fov;
    if (st === 'wake' || st === 'fake' || st === 'load' || st === 'grab') { const k = sm(k0 / 5); pos = V(Math.sin(k * 1.2 - .6) * 6.5, 2.2 + k * 1.2, 6.5 - k * 1.5); look = V(0, 1.3, 0); fov = tall ? 72 : 52; }
    else if (st === 'offer') { const d = this.m[g.dealer]; pos = V(1.7, 2.5, -d.z * 1.5); look = V(0, 1.3, d.z * .55); fov = tall ? 66 : 46; }
    else if (st === 'decide') { const t = this.m[g.taker], k = sm(k0 / 6); pos = V(1.6 - k * .4, 2.4 - k * .3, -t.z * 1.35).lerp(V(.7, 1.9, -t.z * .7), k * .6); look = V(0, 1.5, t.z); fov = (tall ? 64 : 44) - k * 8; }
    else if (st === 'swallow') { pos = tall ? V(5.6, 2.6, 0) : V(3.4, 2, 0); look = V(0, 1.5, 0); fov = tall ? 70 : 48; }
    else { const L = g.loser && this.m[g.loser]; pos = L ? (tall ? V(3.8, 2.2, L.z * 1.2) : V(2.6, 1.55, L.z * 1.15)) : V(3.4, 2, 0); look = L ? V(0, .75, L.z * 1.3) : V(0, 1.4, 0); fov = tall ? 70 : 50; }
    this.cam.position.lerp(pos, Math.min(1, dt * 2.2)); this.lk = this.lk ? this.lk.lerp(look, Math.min(1, dt * 3)) : look.clone(); this.cam.lookAt(this.lk); this.cam.fov = fov; this.cam.aspect = view.w / view.h; this.cam.updateProjectionMatrix();
    // controller: X/left takes the first button, B/right the second
    try { const P = navigator.getGamepads ? [...navigator.getGamepads()].find(p => p && p.connected) : null; if (P) { const b = [...this.bar.querySelectorAll('button:not(:disabled)')], d0 = P.buttons[2] && P.buttons[2].pressed, d1 = P.buttons[1] && P.buttons[1].pressed; if (d0 && !this.p0 && b[0]) b[0].click(); if (d1 && !this.p1 && b[1]) b[1].click(); this.p0 = d0; this.p1 = d1; } } catch {}
    this.fx.update(dt);
  }
  render() { if (this.raid && this.den) { this.den.shade && (this.den.shade.visible = true); cine(this.den.s, this.cam, 0, 0, view.w, view.h, { time: this.t, expo: 1.3 * (1 - (this.dark || 0) * .55) }); return; } cine(this.s, this.cam, 0, 0, view.w, view.h, { time: this.t, expo: 1.2, bloom: 1.2 }); }
  dispose() { try { this.unraid(); } catch {} removeEventListener('keydown', this.kd); (this.timers || []).forEach(clearTimeout); this.els.forEach(e => e.remove()); }
}
