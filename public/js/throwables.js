// Things the crowd can buy and throw at fighters. Built from simple shapes; no outside art.
import { T, Q, skin, metal, poly, cloth, glow, rbox, uvBox, Batch } from './gfx.js';
import { FX } from './actors.js';
import { snd } from './audio.js';

export const ITEMS = {
  mayo: { n: 'Mayo', p: 25, stun: 0, slow: 0, look: 'Splat on their screen' },
  worms: { n: 'Bucket of worms', p: 50, stun: 0, slow: 3, look: 'Worms everywhere, slows them' },
  plank: { n: 'Wooden plank', p: 100, stun: .6, slow: 0, look: 'Knocks them silly' },
  chair: { n: 'Metal chair', p: 200, stun: .6, slow: 6, look: 'Knocks them down, then they limp' },
  acid: { n: 'Battery acid', p: 350, stun: .4, slow: 4, look: 'Burns, smokes, wrecks their vision' },
  piano: { n: 'Grand piano', p: 750, stun: 1.5, slow: 6, look: 'Falls from the sky and flattens them' },
};
export const ORDER = ['mayo', 'worms', 'plank', 'chair', 'acid', 'piano'];

// What a hit does to the person it hits: frozen controls, then slower legs. Controls read this.
export const AFF = { stun: 0, slow: 0, bruise: 0 };
export function aff() { const n = performance.now(); return { stun: n < AFF.stun, slow: n < AFF.slow ? .58 : 1 }; }
export function resetAff() { AFF.stun = AFF.slow = 0; AFF.bruise = 0; document.querySelectorAll('.pelt').forEach(e => e.remove()); }

function model(k) {
  const g = new T.Group(), b = new Batch();
  if (k === 'mayo') { b.add(skin('#f3ead0', .35), new T.CylinderGeometry(.11, .12, .34, 16), 0, 0, 0); b.add(poly('#e0c02a', .4), new T.CylinderGeometry(.06, .1, .1, 14), 0, .22, 0); b.add(poly('#2f6fb5', .5), new T.CylinderGeometry(.121, .121, .12, 16), 0, -.02, 0); }
  if (k === 'worms') { b.add(metal('#8c9192', .3), new T.CylinderGeometry(.2, .16, .32, 18, 1, true), 0, 0, 0); b.add(metal('#8c9192', .3), new T.CircleGeometry(.16, 18), 0, -.16, 0, Math.PI / 2); b.add(skin('#2d2016', .9), new T.CircleGeometry(.19, 18), 0, .12, 0, -Math.PI / 2); for (let i = 0; i < 7; i++) { const a = i * .9, pts = [0, 1, 2, 3].map(j => new T.Vector3(Math.cos(a) * .1 + Math.sin(j * 2 + i) * .05, .12 + j * .05, Math.sin(a) * .1 + Math.cos(j * 2 + i) * .05)); b.add(skin('#c47a7c', .35), new T.TubeGeometry(new T.CatmullRomCurve3(pts), 10, .018, 6), 0, 0, 0); } }
  if (k === 'plank') { b.add(skin('#9a6b3f', .8), rbox(1.3, .05, .16, .01), 0, 0, 0); b.add(skin('#7d5431', .8), uvBox(1.3, .052, .01), 0, 0, .03); b.add(metal('#a8aaa6', .4), new T.CylinderGeometry(.006, .006, .12, 6), .5, .05, 0); }
  if (k === 'chair') { const m = metal('#6f7478', .35); b.add(m, rbox(.42, .03, .4, .01), 0, 0, 0); b.add(m, rbox(.42, .32, .03, .01), 0, .3, -.2); for (const x of [-.19, .19]) for (const z of [-.18, .18]) b.add(m, new T.CylinderGeometry(.012, .012, .45, 6), x, -.22, z, z > 0 ? .25 : -.25); }
  if (k === 'acid') { b.add(poly('#1b1b1c', .5), rbox(.34, .22, .2, .02), 0, 0, 0); b.add(poly('#c0392b', .4), new T.CylinderGeometry(.025, .025, .05, 10), -.1, .13, 0); b.add(poly('#2a2a2a', .4), new T.CylinderGeometry(.025, .025, .05, 10), .1, .13, 0); b.add(glow('#7dff3a', 2.2), rbox(.3, .02, .17, .01), 0, .115, 0); b.add(poly('#e8d33a', .5), uvBox(.12, .08, .005), 0, 0, .101); }
  if (k === 'piano') { const sh = new T.Shape(); sh.moveTo(-.75, 0); sh.lineTo(.75, 0); sh.lineTo(.75, -.9); sh.bezierCurveTo(.75, -1.6, .2, -1.4, .1, -1.9); sh.bezierCurveTo(0, -2.2, -.75, -2.2, -.75, -1.6); sh.closePath(); const body = new T.ExtrudeGeometry(sh, { depth: .35, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 }); body.rotateX(Math.PI / 2); const blk = skin('#0b0b0c', .12, .1); b.add(blk, body, 0, .95, 0); const lid = new T.ShapeGeometry(sh); lid.rotateX(Math.PI / 2); b.add(blk, lid, 0, 1.0, 0, -.55, 0, 0); b.add(skin('#f2efe6', .3), uvBox(1.42, .04, .18), 0, .82, .12); for (let i = 0; i < 20; i++) if (i % 7 !== 2 && i % 7 !== 6) b.add(blk, uvBox(.035, .03, .1), -.66 + i * .07, .86, .09); for (const [x, z] of [[-.65, -.1], [.65, -.1], [-.1, -1.8]]) b.add(blk, new T.CylinderGeometry(.05, .04, .62, 10), x, .3, z); }
  b.build(g); return g;
}

// Flies items at fighters in a 3D scene. pos() returns the target's current spot; rig is their model if it has one.
export class Pelter {
  constructor(s) { this.s = s; this.fx = new FX(s); this.list = []; this.hit = []; this.t = 0; this.bits = []; }
  // Everything smashes on impact: chunks in the item's own materials fly out, bounce and fade.
  shatter(f, x, y, z) { const mats = []; f.m.traverse(o => { if (o.isMesh) mats.push(o.material); }); if (!mats.length) return; const big = f.k === 'piano', n = Q.lite ? (big ? 10 : 5) : big ? 34 : f.k === 'plank' || f.k === 'chair' ? 16 : 10, sz = big ? .35 : f.k === 'plank' ? .22 : .1;
    for (let i = 0; i < n; i++) { const w = sz * (.4 + Math.random()), m = new T.Mesh(new T.BoxGeometry(w * (f.k === 'plank' ? 2.2 : 1), w * (.3 + Math.random() * .6), w * (.5 + Math.random() * .5)), mats[i % mats.length]); m.castShadow = true; m.position.set(x + (Math.random() - .5) * (big ? 1.2 : .3), y + (big ? .5 : 1.3) + Math.random() * .3, z + (Math.random() - .5) * (big ? 1.2 : .3)); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); this.s.add(m); const a = Math.random() * 6.28, sp = (big ? 3 : 2) + Math.random() * (big ? 5 : 3); this.bits.push({ m, v: new T.Vector3(Math.cos(a) * sp, 2 + Math.random() * (big ? 5 : 3.5), Math.sin(a) * sp), w: new T.Vector3((Math.random() - .5) * 18, (Math.random() - .5) * 18, (Math.random() - .5) * 18), g: y, life: 2.2 + Math.random() * 1.2, n: 0 }); } }
  throw(k, pos, rig, side = 1) {
    const p = pos(), m = model(k), piano = k === 'piano'; this.s.add(m); const shadow = piano ? new T.Mesh(new T.CircleGeometry(1.3, 28), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0, depthWrite: false })) : null; if (shadow) { shadow.rotation.x = -Math.PI / 2; this.s.add(shadow); }
    const a = Math.random() * Math.PI * 2, from = piano ? new T.Vector3(p.x, p.y + 16, p.z) : new T.Vector3(p.x + Math.cos(a) * 9 * side, p.y + 4, p.z + Math.sin(a) * 9); m.position.copy(from);
    this.list.push({ k, m, pos, rig, from, t: 0, T: piano ? 1.25 : .75, shadow, spin: new T.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9) }); if (piano) snd.clack(.3, 900);
  }
  land(f) {
    const p = f.pos(), x = p.x, y = p.y, z = p.z, k = f.k, fx = this.fx;
    if (k === 'mayo') { fx.bits(x, y + 1.3, z, 26, '#f4ecd2', 4, .7); fx.puff(x, y + 1.3, z, .2, .7, .4, '#fff5d8', .8); snd.clack(.5, 300); }
    if (k === 'worms') { fx.bits(x, y + 1.4, z, 30, '#c47a7c', 3.5, 1.1); fx.bits(x, y + 1.4, z, 14, '#2d2016', 3, .8); snd.clack(.5, 520); }
    if (k === 'plank') { fx.bits(x, y + 1.5, z, 18, '#b07a46', 6, .6); snd.boom(.25); snd.clack(.8, 260); }
    if (k === 'chair') { fx.bits(x, y + 1.4, z, 12, '#c9ccce', 6, .5); snd.clack(1, 1500); setTimeout(() => snd.clack(.7, 1100), 90); setTimeout(() => snd.clack(.4, 1300), 260); }
    if (k === 'acid') { for (let i = 0; i < 6; i++) fx.puff(x + (Math.random() - .5), y + .6 + Math.random(), z + (Math.random() - .5), .3, 1.6, 1.6, '#a6ff6a', .45); fx.bits(x, y + 1.3, z, 22, '#8dff3c', 3, .8); snd.clack(.4, 7200); setTimeout(() => snd.clack(.3, 6000), 120); }
    if (k === 'piano') { fx.boom(x, y, z); fx.puff(x, y + .3, z, 1, 4, 1.2, '#8a8178', .6); fx.bits(x, y + .8, z, 40, '#111', 7, .9); fx.bits(x, y + .8, z, 20, '#f2efe6', 6, .9); snd.boom(1); for (let i = 0; i < 6; i++) setTimeout(() => snd.clack(.35, 300 + Math.random() * 1400), 60 + i * 70); }
    if (k !== 'mayo' && k !== 'worms') fx.gore(x, y + 1.2, z, '#6d0f0b', k === 'piano' ? 20 : 6);
    if (f.rig) this.hit.push({ k, rig: f.rig, t: 0, T: ITEMS[k].stun + (ITEMS[k].slow || 0) + .4, stun: ITEMS[k].stun, s0: f.rig.root.scale.y });
    this.shatter(f, x, y, z); this.s.remove(f.m); if (f.shadow) this.s.remove(f.shadow); f.done = 1;
  }
  // Run after the game's own update: it adds stumbles and falls on top of whatever pose the game set.
  update(dt) {
    this.t += dt; this.fx.update(dt);
    for (const f of this.list) { if (f.done) continue; if (f.stay != null) { f.stay -= dt; if (f.fall) { f.fall.v.y -= 14 * dt; f.m.position.addScaledVector(f.fall.v, dt); const g = f.pos().y; if (f.m.position.y < g + .05) { f.m.position.y = g + .05; f.fall.v.multiplyScalar(.3); f.fall.v.y = Math.abs(f.fall.v.y) * .4; } else { f.m.rotation.x += dt * 5; } } if (f.stay < .5) f.m.scale.setScalar(Math.max(.01, f.stay * 2)); if (f.stay <= 0) { this.s.remove(f.m); if (f.shadow) this.s.remove(f.shadow); f.done = 1; } continue; }
      f.t += dt; const u = Math.min(1, f.t / f.T), p = f.pos(), to = new T.Vector3(p.x, p.y + (f.k === 'piano' ? 0 : 1.3), p.z);
      if (f.k === 'piano') { f.m.position.set(p.x, f.from.y + (to.y - f.from.y) * u * u, p.z); f.m.rotation.y = .4; f.shadow.position.set(p.x, p.y + .02, p.z); f.shadow.material.opacity = .15 + u * .55; f.shadow.scale.setScalar(.4 + u * .8); }
      else { f.m.position.lerpVectors(f.from, to, u); f.m.position.y += Math.sin(u * Math.PI) * 1.6; f.m.rotation.x += f.spin.x * dt; f.m.rotation.y += f.spin.y * dt; f.m.rotation.z += f.spin.z * dt; }
      if (u >= 1) this.land(f); }
    this.list = this.list.filter(f => !f.done);
    for (const b of this.bits) { b.life -= dt; b.v.y -= 14 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt; b.m.rotation.z += b.w.z * dt; if (b.m.position.y < b.g + .04) { b.m.position.y = b.g + .04; if (b.v.y < -1 && b.n < 2) { b.v.y *= -.35; b.n++; } else b.v.y = 0; b.v.x *= .6; b.v.z *= .6; b.w.multiplyScalar(.5); } if (b.life < .5) b.m.scale.setScalar(Math.max(.01, b.life * 2)); if (b.life <= 0) { this.s.remove(b.m); b.m.geometry.dispose(); } }
    this.bits = this.bits.filter(b => b.life > 0);
    for (const h of this.hit) { h.t += dt; const r = h.rig.root; if (h.k === 'piano' && h.t < h.stun) { r.scale.y = h.s0 * Math.max(.18, Math.min(1, 1 - h.t * 6)); } else if (h.k === 'piano' && h.t < h.stun + .35) r.scale.y = h.s0 * (.18 + (h.t - h.stun) / .35 * .82); else r.scale.y = h.s0;
      if ((h.k === 'chair' || h.k === 'plank') && h.t < h.stun + .5) { const d = h.t < h.stun ? Math.min(1, h.t * 5) : Math.max(0, 1 - (h.t - h.stun) * 2); r.rotation.x -= d * (h.k === 'chair' ? 1.45 : .6); r.position.y += d * .1; }
      if (h.k === 'acid' && h.t < 3) r.rotation.z += Math.sin(h.t * 40) * .05;
      if (h.t > h.stun && h.t < h.T) r.rotation.z += Math.sin(this.t * 7) * .09; // limping
      if (h.t > .1 && h.t < 2 && Math.random() < dt * 8 && h.k === 'acid') this.fx.puff(r.position.x, r.position.y + 1.5, r.position.z, .2, .8, .8, '#a6ff6a', .35); }
    this.hit = this.hit.filter(h => { if (h.t >= h.T) { h.rig.root.scale.y = h.s0; return false; } return true; });
  }
  dispose() { for (const f of this.list) { this.s.remove(f.m); if (f.shadow) this.s.remove(f.shadow); } this.list = []; }
}

// What the person who got hit sees on their own screen.
const el = (c, css = '', html = '') => { const d = document.createElement('div'); d.className = 'pelt ' + c; if (css) d.style.cssText = css; if (html) d.innerHTML = html; document.body.append(d); return d; };
const gone = (d, ms) => setTimeout(() => { d.classList.add('fade'); setTimeout(() => d.remove(), 700); }, ms);
export function screenHit(k, delay = 0) {
  setTimeout(() => {
    const I = ITEMS[k], n = performance.now(); if (I.stun) AFF.stun = Math.max(AFF.stun, n + I.stun * 1000); if (I.slow) AFF.slow = Math.max(AFF.slow, n + (I.stun + I.slow) * 1000);
    if (k !== 'mayo' && k !== 'worms') { AFF.bruise = Math.min(1, AFF.bruise + (k === 'piano' ? .5 : .2)); let b = document.querySelector('.pelt.bruise'); if (!b) b = el('bruise keep'); b.style.opacity = AFF.bruise; }
    document.body.classList.remove('pjolt'); void document.body.offsetWidth; document.body.classList.add('pjolt'); if (k === 'piano' || k === 'chair') document.body.classList.add('big'); setTimeout(() => document.body.classList.remove('pjolt', 'big'), 700);
    if (k === 'mayo') { for (let i = 0; i < 5; i++) { const s = 110 + Math.random() * 200; gone(el('mayo', `left:${Math.random() * 80}%;top:${Math.random() * 60}%;width:${s}px;height:${s * .8}px;border-radius:${40 + Math.random() * 30}% ${60 - Math.random() * 20}% ${50 + Math.random() * 20}% ${40}%`), 4500); } }
    if (k === 'worms') { for (let i = 0; i < 9; i++) { const d = el('worm', `left:${Math.random() * 90}%;top:${Math.random() * 85}%;--r:${Math.random() * 360}deg;animation-delay:${-Math.random()}s`); gone(d, 3200 + Math.random() * 1500); } }
    if (k === 'plank') { gone(el('crack', '', '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M50 48 L30 10 M50 48 L80 4 M50 48 L95 55 M50 48 L70 96 M50 48 L12 80 M50 48 L4 40 M30 10 L18 2 M80 4 L92 16 M70 96 L58 99" /></svg>'), 1600); }
    if (k === 'chair') { gone(el('blackout', 'animation-duration:1.4s'), 900); gone(el('stars', '', '★ ★ ★'), 2200); }
    if (k === 'acid') { gone(el('acid'), 3800); document.body.classList.add('acidv'); setTimeout(() => document.body.classList.remove('acidv'), 4200); }
    if (k === 'piano') { gone(el('blackout', 'animation-duration:3s'), 2300); setTimeout(() => gone(el('stars', '', '★ ★ ★ ★'), 2600), 1800); }
  }, delay);
}
