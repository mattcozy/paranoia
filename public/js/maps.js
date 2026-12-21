// 1v1 Gunfight maps. Each one is an original layout: solid boxes for walking and bullets, spawns, and a builder for the look.
import { T, Q, wall, tile, metal, poly, skin, glow, paint, uvBox, rbox, Batch, rng, puff } from './gfx.js';
import { market, SOLID as MKT, SPAWNS as MSP, WATER as MW } from './market.js';

const rim = (HX, HZ, h = 7) => [{ x: 0, z: -HZ - .25, w: HX * 2 + 1, d: .5, h }, { x: 0, z: HZ + .25, w: HX * 2 + 1, d: .5, h }, { x: -HX - .25, z: 0, w: .5, d: HZ * 2 + 1, h }, { x: HX + .25, z: 0, w: .5, d: HZ * 2 + 1, h }];
const sky = (s, top, bot, fog, d) => { s.background = new T.Color(top); s.fog = new T.FogExp2(fog, d); };
function sun(s, x, y, z, HX, HZ, k = 4.6, hemi = ['#c9d6e0', '#4a4538', .8]) { s.add(new T.HemisphereLight(...hemi)); const l = new T.DirectionalLight('#fff3e0', k); l.position.set(x, y, z); s.add(l, l.target); if (Q.shadow) { l.castShadow = true; l.shadow.mapSize.setScalar(Q.shadow); Object.assign(l.shadow.camera, { left: -HX - 2, right: HX + 2, top: HZ + 2, bottom: -HZ - 2, near: 2, far: 70 }); l.shadow.bias = -.0006; l.shadow.normalBias = .04; } else l.intensity = k * .3; return l; }
function container(b, x, z, along, col, h = 2.6, r = Math.random) { const L = 6.06, W = 2.44, w = along ? L : W, d = along ? W : L, m = metal(col, .55), dk = metal('#2b2d2c', .4); b.add(m, uvBox(w, h, d, .4), x, h / 2, z); const n = 15; for (let i = 0; i < n; i++) { const o = -L / 2 + .25 + i * (L - .5) / (n - 1); for (const q of [-1, 1]) along ? b.add(m, uvBox(.06, h - .2, .05), x + o, h / 2, z + q * (W / 2 + .02)) : b.add(m, uvBox(.05, h - .2, .06), x + q * (W / 2 + .02), h / 2, z + o); } for (const q of [-1, 1]) { const ex = along ? x + q * L / 2 : x, ez = along ? z : z + q * L / 2; for (const y of [.08, h - .08]) along ? b.add(dk, uvBox(.12, .16, W + .06), ex, y, ez) : b.add(dk, uvBox(W + .06, .16, .12), ex, y, ez); } const ex = along ? x + L / 2 + .03 : x, ez = along ? z : z + L / 2 + .03; for (const q of [-.4, .4]) along ? b.add(dk, uvBox(.03, h - .4, .05), ex, h / 2, ez + q) : b.add(dk, uvBox(.05, h - .4, .03), ex + q, h / 2, ez); }

/* ---------------- Dry Dock: a stranded trawler in an emptied dock, cranes and boxes around it ---------------- */
const DX = 22, DZ = 16;
const DOCK = [...rim(DX, DZ, 9),
  { x: 0, z: 0, w: 17, d: 4.6, h: 4.4, k: 'hull' },
  { x: -14, z: -9, w: 6.1, d: 2.44, h: 5.2, k: 'c2', c: '#2f6f9a' }, { x: -14, z: -6.3, w: 6.1, d: 2.44, h: 2.6, k: 'c', c: '#b8452e' },
  { x: 12.4, z: 9.4, w: 2.44, d: 6.1, h: 2.6, k: 'c', c: '#3f7a4a' }, { x: 15.2, z: 8.2, w: 2.44, d: 6.1, h: 5.2, k: 'c2', c: '#c98b2a' },
  { x: 4, z: -11, w: 6.1, d: 2.44, h: 2.6, k: 'c', c: '#7a3b5c' }, { x: -6, z: 11.5, w: 6.1, d: 2.44, h: 2.6, k: 'c', c: '#41606e' }, { x: -18.2, z: 11.8, w: 2.44, d: 6.1, h: 2.6, k: 'c', c: '#8a2f2a' },
  { x: 17.5, z: -9.5, w: 3, d: 6, h: 2.8, k: 'cabin' },
  ...[[-9, -4.1], [9, -4.1], [-9, 4.1], [9, 4.1]].map(([x, z]) => ({ x, z, w: .8, d: .8, h: 9, k: 'leg' })),
  { x: -17, z: 4, w: 1.3, d: 1.3, h: 1.2, k: 'pallet' }, { x: 8.2, z: 6.8, w: 1.3, d: 1.3, h: 1.1, k: 'pallet' }, { x: -4.5, z: -7.6, w: 2.6, d: 1.3, h: 1.1, k: 'pallet' },
  { x: 9.6, z: -7.2, w: 2, d: 1.3, h: 1.05, k: 'drums' }, { x: -10.5, z: 7.6, w: 2, d: 1.3, h: 1.05, k: 'drums' }, { x: 1.5, z: 8.4, w: 3.2, d: 1.4, h: 1.6, k: 'cable' }];
const stairs = (x0, z, dx, d, n, top, k = 'stair') => Array.from({ length: n }, (_, i) => ({ x: x0 + i * dx, z, w: Math.abs(dx), d, h: +(top * (i + 1) / n).toFixed(2), k }));
DOCK.push(...stairs(-13.2, 3.0, .55, 1.3, 11, 4.4, 'gang'), ...stairs(13.2, -3.0, -.55, 1.3, 11, 4.4, 'gang'),
  { x: -4.2, z: 0, w: 4, d: 3.4, h: 6.6, k: 'deckhouse' }, { x: 3.2, z: 1.3, w: 1.1, d: 1.1, h: 5.4, k: 'deckbox' }, { x: 5.6, z: -1.2, w: 1.1, d: 1.1, h: 5.4, k: 'deckbox' }, { x: .8, z: -1.4, w: 2, d: .9, h: 5.2, k: 'deckbox' },
  ...stairs(7.35, -11, .55, 2.2, 6, 2.6, 'pal').reverse().map((q, i) => ({ ...q, x: 7.35 + i * .55 })), ...stairs(-9.35, 11.5, -.55, 2.2, 6, 2.6, 'pal').reverse().map((q, i) => ({ ...q, x: -9.35 - i * .55 })));
const DOCK_SP = [[-19, -13], [19, 13], [19, -2.5], [-19, 2.5]];
function dock(s) {
  const b = new Batch(), r = rng(12), up = { t: 0, lamps: [] }; sky(s, '#9fb0bb', '#6f7a80', '#8e9ca4', .011);
  const con = skin('#7e7b73', .92), dk = skin('#55524b', .9), yel = poly('#d8b23a', .6), red = metal('#8e2f24', .45), blk = metal('#22262a', .4), ylm = metal('#d9a52a', .4), wd = skin('#8a6a46', .85), white = skin('#e9e6dc', .7);
  b.add(con, uvBox(DX * 2 + 1, .1, DZ * 2 + 1, .14), 0, -.05, 0); for (let i = 0; i < 30; i++) { const g = new T.CircleGeometry(.5 + r() * 1.6, 16); g.rotateX(-Math.PI / 2); b.add(r() < .5 ? dk : skin('#3d4448', .12, .1), g, (r() - .5) * DX * 1.9, .003 + i * .0003, (r() - .5) * DZ * 1.9); }
  for (const z of [-3.2, 3.2]) b.add(yel, uvBox(20, .012, .14), 0, .006, z); for (let x = -9; x <= 9; x += 2) b.add(yel, uvBox(.6, .012, .14), x, .006, -14.5);
  // the boat
  const hullR = metal('#8b2c23', .55), hullB = metal('#1d2226', .35); b.add(hullR, uvBox(15, 1.4, 4.4, .5), -.6, 1.5, 0); b.add(hullB, uvBox(15, 2, 4.6, .5), -.6, 3.2, 0); const bow = new T.CylinderGeometry(2.3, 2.3, 3.4, 3, 1); bow.rotateX(0); b.add(hullB, bow, 7.4, 3.2, 0, 0, Math.PI / 6, 0); b.add(hullR, new T.CylinderGeometry(2.2, 2.2, 1.4, 3), 7.2, 1.5, 0, 0, Math.PI / 6, 0);
  for (let x = -7; x <= 6; x += 2.2) b.add(wd, uvBox(.9, .8, 3.2), x, .4, 0); b.add(white, uvBox(15.2, .1, 4.7), -.6, 2.2, 0); b.add(skin('#6b5a44', .85), uvBox(16.8, .04, 4.5), 0, 4.42, 0); for (const z of [-2.25, 2.25]) for (let x = -8; x <= 8; x += 1.6) b.add(white, uvBox(.05, .9, .05), x, 4.85, z); for (const z of [-2.25, 2.25]) b.add(white, uvBox(16.6, .05, .05), 0, 5.3, z); b.add(white, uvBox(4, 2.2, 3.4, .5), -4.2, 5.3, 0); for (let i = 0; i < 4; i++) b.add(glow('#ffe7b0', .6), uvBox(.6, .5, .02), -5.6 + i * .95, 5.7, 1.71); b.add(red, new T.CylinderGeometry(.25, .3, 1.6, 10), -3, 7.2, 0); b.add(blk, uvBox(.08, 3.6, .08), 1.5, 6.2, 0); b.add(blk, uvBox(2.4, .08, .08), 1.5, 7.4, 0, 0, 0, .5);
  const nameTag = paint((x, w, h) => { x.fillStyle = '#1d2226'; x.fillRect(0, 0, w, h); x.fillStyle = '#e9e6dc'; x.font = `${h * .62}px Bowlby,Impact`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('LOW TIDE LUCY', w / 2, h * .55, w * .9); }, 512, 96); b.add(nameTag, uvBox(4, .7, .02), 3.4, 3.4, 2.31);
  // gantry crane over the boat
  for (const c of DOCK) if (c.k === 'leg') { b.add(ylm, uvBox(.8, 9, .8, .5), c.x, 4.5, c.z); for (let y = 1; y < 9; y += 1.6) b.add(ylm, uvBox(.06, 1.7, .9), c.x + .4, y + .8, c.z, 0, 0, .5); } for (const z of [-4.1, 4.1]) b.add(ylm, uvBox(19, .9, .9, .5), 0, 9.3, z); for (const x of [-9, 9]) b.add(ylm, uvBox(1, .8, 9.2, .5), x, 9.3, 0); b.add(blk, uvBox(1.6, 1, 2.2), 2, 9.4, 0); b.add(blk, new T.CylinderGeometry(.02, .02, 4.4, 4), 2, 7, 0); b.add(ylm, new T.TorusGeometry(.25, .06, 6, 12, 4.4), 2, 4.6, 0, 0, 0, 2.2);
  for (const c of DOCK) { if (c.k === 'c' || c.k === 'c2') { const al = c.w > c.d; container(b, c.x, c.z, al, c.c, 2.6, r); if (c.k === 'c2') { const b2 = new Batch(); container(b2, c.x, c.z, al, ['#5a6b74', '#9a4a2a', '#386b5a'][Math.floor(r() * 3)], 2.6, r); const gp = new T.Group(); gp.position.y = 2.6; s.add(gp); b2.build(gp); } }
    if (c.k === 'cabin') { b.add(skin('#d9d2c0', .8), uvBox(c.w, c.h, c.d, .5), c.x, c.h / 2, c.z); b.add(blk, uvBox(c.w + .2, .12, c.d + .2), c.x, c.h + .06, c.z); b.add(glow('#ffe7b0', .7), uvBox(.02, .8, 1.6), c.x - c.w / 2 - .01, 1.6, c.z - 1.2); b.add(skin('#5a6470', .7), uvBox(.02, 2, .9), c.x - c.w / 2 - .01, 1, c.z + 1.4); }
    if (c.k === 'pallet') { for (let y = 0; y < c.h; y += .35) { b.add(wd, uvBox(c.w, .1, c.d), c.x, y + .05, c.z); b.add(skin('#c7b48b', .9), rbox(c.w * .9, .22, c.d * .9, .02), c.x, y + .22, c.z, 0, r() * .2); } }
    if (c.k === 'drums') for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.add(metal(['#2f5d8a', '#2f5d8a', '#a83a2a'][i], .6), new T.CylinderGeometry(.3, .3, .95, 14), c.x - .65 + i * .65, .48, c.z - .3 + j * .62);
    if (c.k === 'gang' || c.k === 'pal') { b.add(c.k === 'gang' ? metal('#5a6064', .5) : wd, uvBox(c.w, .1, c.d), c.x, c.h - .05, c.z); b.add(c.k === 'gang' ? metal('#3b4044', .5) : skin('#7a5a36', .9), uvBox(c.w - .04, c.h - .1, c.d - .1), c.x, (c.h - .1) / 2, c.z); if (c.k === 'gang') b.add(ylm, uvBox(c.w, .05, .05), c.x, c.h + .9, c.z + (c.z > 0 ? c.d / 2 : -c.d / 2)); }
    if (c.k === 'deckbox') b.add(skin('#c7b48b', .9), rbox(c.w, c.h - 4.4, c.d, .03), c.x, 4.4 + (c.h - 4.4) / 2, c.z);
    if (c.k === 'cable') { for (const q of [-1, 1]) b.add(wd, new T.CylinderGeometry(.8, .8, .12, 18), c.x + q * .75, .8, c.z, Math.PI / 2, 0, 0, 0); b.add(blk, new T.CylinderGeometry(.6, .6, 1.4, 16), c.x, .8, c.z, Math.PI / 2); b.add(wd, uvBox(1.2, .12, 1.4), c.x + .7, 1.55, c.z); } }
  // sea wall on one side, warehouse on the other
  b.add(con, uvBox(DX * 2 + 1, 1.1, .6), 0, .55, DZ + .3); for (let x = -20; x <= 20; x += 4) b.add(blk, new T.CylinderGeometry(.22, .28, .7, 10), x, 1.45, DZ + .3); const sea = new T.Mesh(new T.PlaneGeometry(260, 120), new T.MeshStandardMaterial({ color: '#36525c', roughness: .25, metalness: .3 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -.6, DZ + 60); s.add(sea);
  b.add(wall(), uvBox(DX * 2 + 1, 9, .5, .28), 0, 4.5, -DZ - .3); for (let x = -18; x <= 18; x += 6) { b.add(metal('#4a5054', .5), uvBox(4.4, 4.2, .1), x, 2.1, -DZ - .02); b.add(yel, uvBox(4.4, .15, .12), x, 4.3, -DZ); }
  for (const x of [-DX - .3, DX + .3]) { b.add(con, uvBox(.6, 1.1, DZ * 2), x, .55, 0); for (let z = -14; z <= 14; z += 2.8) b.add(metal('#6a7074', .3), uvBox(.08, 3, .08), x, 1.5, z); b.add(metal('#6a7074', .3), uvBox(.06, .06, DZ * 2), x, 2.95, 0); }
  b.build(s); sun(s, -14, 26, 10, DX, DZ, 4.2); up.tick = dt => { up.t += dt; }; return up;
}

/* ---------------- Splat Pit: a paintball field, plywood walls, blow-up bunkers, one container ---------------- */
const PX = 18, PZ = 12;
const sym = a => a.flatMap(o => [o, { ...o, x: -o.x, z: -o.z }]);
const PIT = [...rim(PX, PZ, 6), { x: 0, z: 0, w: 2.44, d: 6.1, h: 2.6, k: 'cont' },
  ...sym([{ x: -6, z: 4.8, w: 4.2, d: .16, h: 2.2, k: 'ply' }, { x: -10.2, z: -3, w: .16, d: 4.8, h: 2.2, k: 'ply' }, { x: -13.2, z: 7.2, w: 3.6, d: .16, h: 2.2, k: 'ply' }, { x: -4.2, z: -7.8, w: .16, d: 3.6, h: 2.2, k: 'ply' }, { x: -7.5, z: 1, w: 2.4, d: .16, h: 1.1, k: 'ply' },
    { x: -7.8, z: -7.2, w: 1.2, d: 1.2, h: 1.6, k: 'can', c: '#d4322c' }, { x: -3.4, z: 4, w: 1.2, d: 1.2, h: 1.6, k: 'can', c: '#2f63c4' }, { x: -13.2, z: -1.2, w: .9, d: 5.5, h: .9, k: 'snake', c: '#f2cf45' }, { x: -1.2, z: -10, w: 1.1, d: 1.1, h: 1.2, k: 'can', c: '#f2cf45' },
    { x: -6.6, z: 9.8, w: 1.5, d: 1.5, h: 1.5, k: 'pyr', c: '#2f63c4' }, { x: -10, z: 3.6, w: 1.5, d: 1.5, h: 1.5, k: 'pyr', c: '#d4322c' },
    // a two-level scaffold in each back corner, with its own stairs and plywood cover up top
    { x: -15, z: -8.6, w: 3.4, d: 3.4, h: 2, k: 'scaf' }, { x: -15, z: -10.45, w: 3.4, d: .12, h: 3.1, k: 'ply' }, { x: -16.75, z: -8.6, w: .12, d: 3.4, h: 3.1, k: 'ply' }, { x: -13.25, z: -9.6, w: .12, d: 1.4, h: 3.1, k: 'ply' },
    ...[1, 2, 3, 4].map(i => ({ x: -15.6 + .55 * 0, z: -6.9 + 0 + (5 - i) * .5 - .5, w: 1.4, d: .5, h: +(i * .4).toFixed(2), k: 'stp' })),
    // steps up onto the container roof from one side
    ...[1, 2, 3, 4, 5, 6].map(i => ({ x: -1.22 - (7 - i) * .5, z: -2.2, w: .5, d: 1.6, h: +(i * .43).toFixed(2), k: 'stp' }))])];
const PIT_SP = [[-16.5, 10.3], [16.5, -10.3], [-16.5, 2.5], [16.5, -2.5]];
function pit(s) {
  const b = new Batch(), r = rng(33), up = { t: 0 }; sky(s, '#a8c8e0', '#8fb0c8', '#b9cad6', .012);
  const turf = paint((x, w, h) => { x.fillStyle = '#3b7a3a'; x.fillRect(0, 0, w, h); const q = rng(7); for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${q() > .5 ? '20,50,20' : '120,170,90'},${q() * .25})`; x.fillRect(q() * w, q() * h, 1.5, 3 + q() * 4); } }, 256, 256, { roughness: .95 }); turf.map.wrapS = turf.map.wrapT = T.RepeatWrapping; turf.map.repeat.set(12, 8);
  b.add(turf, uvBox(PX * 2 + 1, .1, PZ * 2 + 1), 0, -.05, 0); const lineM = poly('#f2f2ea', .7); b.add(lineM, uvBox(.12, .012, PZ * 2), 0, .006, 0); for (const q of [-1, 1]) b.add(lineM, uvBox(.12, .012, PZ * 2), q * 12.5, .006, 0);
  const ply = skin('#c79a5b', .8), frame = skin('#8a6a46', .85), cols = ['#ff3d8b', '#33b5ff', '#ffd23a', '#7dff5a', '#ff7a1a'];
  const splats = []; const splat = (x, y, z, ry, rx, sc) => splats.push([x, y, z, ry, rx, sc]);
  for (const c of PIT) {
    if (c.k === 'ply') { b.add(ply, uvBox(c.w, c.h, c.d, .6), c.x, c.h / 2, c.z); const al = c.w > c.d, L = al ? c.w : c.d; for (let i = 0; i <= Math.round(L / 1.2); i++) { const o = -L / 2 + i * L / Math.round(L / 1.2); for (const q of [-1, 1]) al ? b.add(frame, uvBox(.08, c.h, .06), c.x + o, c.h / 2, c.z + q * .11) : b.add(frame, uvBox(.06, c.h, .08), c.x + q * .11, c.h / 2, c.z + o); } for (const q of [-1, 1]) al ? b.add(frame, uvBox(c.w, .08, .06), c.x, c.h - .05, c.z + q * .11) : b.add(frame, uvBox(.06, .08, c.d), c.x + q * .11, c.h - .05, c.z); for (let i = 0; i < 4; i++) { const o = (r() - .5) * L * .8, y = .4 + r() * 1.5, q = r() < .5 ? -1 : 1; al ? splat(c.x + o, y, c.z + q * .09, q > 0 ? 0 : Math.PI, 0, .25 + r() * .3) : splat(c.x + q * .09, y, c.z + o, q > 0 ? Math.PI / 2 : -Math.PI / 2, 0, .25 + r() * .3); } }
    if (c.k === 'can') { const m = skin(c.c, .35); b.add(m, new T.CylinderGeometry(.6, .6, c.h - .3, 18), c.x, c.h / 2, c.z); b.add(m, new T.SphereGeometry(.6, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), c.x, c.h - .15, c.z); b.add(skin('#f5f1e6', .4), new T.CylinderGeometry(.605, .605, .12, 18), c.x, c.h * .55, c.z); }
    if (c.k === 'snake') { const m = skin(c.c, .35); for (let i = 0; i < 5; i++) b.add(m, new T.SphereGeometry(.5, 14, 10), c.x, .45, c.z - c.d / 2 + .5 + i * (c.d - 1) / 4); b.add(m, new T.CylinderGeometry(.48, .48, c.d - 1, 14), c.x, .45, c.z, Math.PI / 2); }
    if (c.k === 'pyr') b.add(skin(c.c, .35), new T.ConeGeometry(.95, c.h, 4), c.x, c.h / 2, c.z, 0, Math.PI / 4);
    if (c.k === 'tower') { const m = skin(c.c, .35); b.add(m, rbox(c.w, c.h, c.d, .35), c.x, c.h / 2, c.z); b.add(skin('#f5f1e6', .4), uvBox(c.w + .02, .15, c.d + .02), c.x, c.h * .7, c.z); }
    if (c.k === 'scaf') { b.add(ply, uvBox(c.w, .12, c.d, .6), c.x, c.h - .06, c.z); for (const q of [-1, 1]) for (const p of [-1, 1]) b.add(metal('#9aa0a3', .3), new T.CylinderGeometry(.05, .05, c.h, 8), c.x + q * (c.w / 2 - .1), c.h / 2, c.z + p * (c.d / 2 - .1)); for (const y of [.6, 1.3]) b.add(metal('#9aa0a3', .3), uvBox(c.w, .05, .05), c.x, y, c.z + c.d / 2 - .1); }
    if (c.k === 'stp') { b.add(frame, uvBox(c.w, .08, c.d), c.x, c.h - .04, c.z); b.add(skin('#5a6470', .8), uvBox(c.w - .06, c.h - .08, c.d - .06), c.x, (c.h - .08) / 2, c.z); }
    if (c.k === 'cont') { container(b, c.x, c.z, false, '#3a5a3c', c.h, r); for (let i = 0; i < 10; i++) { const q = r() < .5 ? -1 : 1; splat(c.x + q * 1.24, .4 + r() * 1.9, c.z + (r() - .5) * 5.6, q > 0 ? Math.PI / 2 : -Math.PI / 2, 0, .3 + r() * .45); } } }
  for (let i = 0; i < 70; i++) splat((r() - .5) * PX * 1.9, .008 + i * .0002, (r() - .5) * PZ * 1.9, 0, -Math.PI / 2, .3 + r() * .7);
  splats.forEach(([x, y, z, ry, rx, sc], i) => { const g = new T.CircleGeometry(1, 9); const p = g.attributes.position; for (let k = 1; k < p.count; k++) { const f = .6 + ((k * 37) % 11) / 18; p.setX(k, p.getX(k) * f); p.setY(k, p.getY(k) * f); } g.scale(sc, sc, sc); b.add(skin(cols[i % cols.length], .3), g, x, y, z, rx, ry, 0); });
  // netting and posts around the field
  const net = new T.MeshStandardMaterial({ color: '#1b1d1f', transparent: true, opacity: .35, roughness: .9, side: T.DoubleSide, depthWrite: false }); for (const [w, x, z, ry] of [[PX * 2, 0, -PZ, 0], [PX * 2, 0, PZ, 0], [PZ * 2, -PX, 0, Math.PI / 2], [PZ * 2, PX, 0, Math.PI / 2]]) { const m = new T.Mesh(new T.PlaneGeometry(w, 5), net); m.position.set(x, 2.5, z); m.rotation.y = ry; s.add(m); } for (let x = -PX; x <= PX; x += 3) for (const z of [-PZ, PZ]) b.add(metal('#3a3d40', .4), new T.CylinderGeometry(.06, .06, 5.2, 8), x, 2.6, z); for (let z = -PZ; z <= PZ; z += 3.3) for (const x of [-PX, PX]) b.add(metal('#3a3d40', .4), new T.CylinderGeometry(.06, .06, 5.2, 8), x, 2.6, z);
  // trees and a scoreboard outside the net
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, R = 24 + r() * 8, x = Math.cos(a) * R * 1.2, z = Math.sin(a) * R * .9, h = 4 + r() * 3; b.add(skin('#5a3f2a', .9), new T.CylinderGeometry(.18, .26, h * .5, 6), x, h * .25, z); b.add(skin(r() < .5 ? '#2f5a2c' : '#3c6b34', .9), new T.ConeGeometry(1.6 + r(), h, 7), x, h * .75, z); }
  const sb = paint((x, w, h) => { x.fillStyle = '#15191a'; x.fillRect(0, 0, w, h); x.font = `${h * .3}px Bowlby,Impact`; x.textAlign = 'center'; x.fillStyle = '#ff3d8b'; x.fillText('SPLAT PIT', w / 2, h * .38); x.fillStyle = '#ffd23a'; x.font = `${h * .22}px Bowlby,Impact`; x.fillText('NO BLIND FIRING', w / 2, h * .74); }, 512, 200); sb.emissive = new T.Color('#fff'); sb.emissiveMap = sb.map; sb.emissiveIntensity = .5; b.add(sb, uvBox(5, 2, .1), 0, 6.5, -PZ - 2.5); b.add(metal('#3a3d40', .4), uvBox(.2, 5.5, .2), -2, 2.75, -PZ - 2.6); b.add(metal('#3a3d40', .4), uvBox(.2, 5.5, .2), 2, 2.75, -PZ - 2.6);
  const ground = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshStandardMaterial({ color: '#4a6b3a', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.12; s.add(ground);
  b.build(s); sun(s, 10, 22, 8, PX, PZ, 4.8, ['#d6e8f2', '#4a5a38', .9]); up.tick = dt => { up.t += dt; }; return up;
}

/* ---------------- Cell Block Showers: a long tiled shower room with a pair of cells at each end ---------------- */
const SX = 17, SZ = 7.5, ST = 3.6;
const cellEnd = q => [{ x: q * 15.5, z: 0, w: 3, d: .25, h: ST, k: 'cwall' }, { x: q * 14, z: 4.6, w: .14, d: 5.4, h: ST, k: 'bars' }, { x: q * 14, z: -4.6, w: .14, d: 5.4, h: ST, k: 'bars' }, { x: q * 16.4, z: 4.8, w: 1, d: 2.2, h: .6, k: 'bunk' }, { x: q * 16.4, z: -4.8, w: 1, d: 2.2, h: .6, k: 'bunk' }];
const SHOW = [...rim(SX, SZ, 5), ...cellEnd(-1), ...cellEnd(1),
  ...[-12, -8.5, -5, 5, 8.5, 12].map(x => ({ x, z: 5.9, w: .16, d: 3.2, h: 1.9, k: 'stall' })),
  { x: -7.5, z: -.8, w: 3.6, d: .5, h: .55, k: 'bench' }, { x: 7.5, z: .8, w: 3.6, d: .5, h: .55, k: 'bench' }, { x: -4, z: 2.6, w: .9, d: .9, h: ST, k: 'pillar' }, { x: 4, z: -2.6, w: .9, d: .9, h: ST, k: 'pillar' }, { x: -10.5, z: 2.4, w: .9, d: .9, h: ST, k: 'pillar' }, { x: 10.5, z: -2.4, w: .9, d: .9, h: ST, k: 'pillar' },
  { x: -9, z: -6.9, w: 4.4, d: .8, h: 2.1, k: 'lockers' }, { x: 9, z: -6.9, w: 4.4, d: .8, h: 2.1, k: 'lockers' }, { x: 2.5, z: -6.2, w: 1.4, d: .9, h: 1, k: 'cart' },
  // the guard booth: a raised floor in the middle with low walls, stairs on two sides
  { x: 0, z: 0, w: 3.6, d: 3.6, h: 1.4, k: 'booth' }, { x: -.6, z: -1.75, w: 2.4, d: .12, h: 2.5, k: 'bwall' }, { x: -1.75, z: .4, w: .12, d: 2.8, h: 2.5, k: 'bwall' }, { x: 1.75, z: -.4, w: .12, d: 2.8, h: 2.5, k: 'bwall' },
  ...[1, 2, 3].map(i => ({ x: -1.2, z: 1.8 + (4 - i) * .5, w: 1.2, d: .5, h: +(i * .35).toFixed(2), k: 'bstep' })), ...[1, 2, 3].map(i => ({ x: 1.2, z: -1.8 - (4 - i) * .5, w: 1.2, d: .5, h: +(i * .35).toFixed(2), k: 'bstep' }))];
const SHOW_SP = [[-12.5, -3.5], [12.5, 3.5], [-15.5, 5], [15.5, -5]];
function showers(s) {
  const b = new Batch(), r = rng(55), up = { t: 0, fl: [] }; sky(s, '#15181a', '#15181a', '#1d2324', .03); const tl = tile(), dk = skin('#2a2d2c', .9), wet = skin('#101314', .05, .2), steel = metal('#a7adb0', .25), rust = metal('#7a4a2a', .8), con = skin('#6d6a62', .92), bar = metal('#3a3d40', .35);
  b.add(tl, uvBox(SX * 2, .1, SZ * 2, .34), 0, -.05, 0); b.add(dk, uvBox(SX * 2 - 6, .02, .3), 0, .002, 2.4); for (let i = 0; i < 18; i++) { const g = new T.CircleGeometry(.4 + r() * 1.1, 14); g.rotateX(-Math.PI / 2); b.add(wet, g, (r() - .5) * 22, .004 + i * .0002, (r() - .5) * 9); } for (let x = -9; x <= 9; x += 4.5) b.add(steel, new T.CylinderGeometry(.14, .14, .02, 12), x, .006, 2.4);
  for (const [w, x, z, ry] of [[SX * 2, 0, -SZ, 0], [SX * 2, 0, SZ, 0], [SZ * 2, -SX, 0, Math.PI / 2], [SZ * 2, SX, 0, Math.PI / 2]]) b.add(tl, uvBox(w, ST + .4, .3, .3), x, ST / 2, z, 0, ry); b.add(skin('#8b8a82', .9), uvBox(SX * 2, .1, SZ * 2), 0, ST + .05, 0);
  for (let i = 0; i < 26; i++) { const x = (r() - .5) * 28, z = r() < .5 ? -SZ + .16 : SZ - .16; b.add(rust, uvBox(.1 + r() * .3, .5 + r() * 1.4, .01), x, ST - .4 - r(), z); }
  // shower heads along the stall wall and the far wall
  for (let x = -14; x <= 14; x += 1.75) if (Math.abs(x) < 13.5) { b.add(steel, new T.CylinderGeometry(.02, .02, .3, 6), x, 2.25, SZ - .3, Math.PI / 2); b.add(steel, new T.CylinderGeometry(.09, .05, .08, 10), x, 2.2, SZ - .45, .5); b.add(steel, new T.CylinderGeometry(.04, .04, .04, 8), x, 1.2, SZ - .17, Math.PI / 2); }
  for (const c of SHOW) {
    if (c.k === 'stall') { b.add(tl, uvBox(c.w, c.h, c.d, .3), c.x, c.h / 2, c.z); b.add(steel, uvBox(c.w + .04, .05, c.d + .04), c.x, c.h, c.z); }
    if (c.k === 'bench') { b.add(skin('#7a5a3a', .7), uvBox(c.w, .08, c.d), c.x, c.h - .04, c.z); for (const q of [-1, 1]) b.add(steel, uvBox(.08, c.h - .08, c.d - .1), c.x + q * (c.w / 2 - .3), (c.h - .08) / 2, c.z); }
    if (c.k === 'pillar') b.add(tl, uvBox(c.w, c.h, c.d, .3), c.x, c.h / 2, c.z);
    if (c.k === 'booth' || c.k === 'bstep') { b.add(con, uvBox(c.w, c.h, c.d, .4), c.x, c.h / 2, c.z); b.add(steel, uvBox(c.w + .02, .04, c.d + .02), c.x, c.h, c.z); }
    if (c.k === 'bwall') { b.add(con, uvBox(c.w, 1.6 + (c.h - 2.5), c.d, .4), c.x, 1.4 + .45, c.z); b.add(skin('#9fd3e0', .1, .2), uvBox(c.w > c.d ? c.w : .03, .5, c.w > c.d ? .03 : c.d), c.x, 2.35, c.z); }
    if (c.k === 'lockers') { for (let i = 0; i < 8; i++) { const x = c.x - c.w / 2 + .275 + i * .55; b.add(metal(i % 3 ? '#4f6a74' : '#5b6e60', .45), uvBox(.52, c.h, c.d), x, c.h / 2, c.z); b.add(dk, uvBox(.3, .03, .01), x, c.h - .3, c.z + c.d / 2 + .01); for (let k = 0; k < 3; k++) b.add(dk, uvBox(.3, .015, .01), x, c.h - .45 - k * .05, c.z + c.d / 2 + .01); } if (c.x > 0) b.add(metal('#4f6a74', .45), uvBox(.52, .05, c.h), c.x + 1.8, .03, c.z + .9, 0, .3); }
    if (c.k === 'cart') { b.add(steel, uvBox(c.w, .08, c.d), c.x, .35, c.z); b.add(skin('#cfd4d0', .9), uvBox(c.w - .1, .5, c.d - .1), c.x, .65, c.z); b.add(skin('#e6c13a', .5), new T.CylinderGeometry(.22, .2, .4, 12), c.x + .4, 1.1, c.z); b.add(skin('#8a7a6a', .9), new T.CylinderGeometry(.015, .015, 1.3, 5), c.x + .4, 1.5, c.z, .2); for (const q of [-1, 1]) for (const p of [-1, 1]) b.add(dk, new T.CylinderGeometry(.06, .06, .05, 8), c.x + q * .55, .06, c.z + p * .35, Math.PI / 2); }
    if (c.k === 'cwall') b.add(con, uvBox(c.w, c.h, c.d, .4), c.x, c.h / 2, c.z);
    if (c.k === 'bars') { for (let i = 0; i <= 20; i++) b.add(bar, new T.CylinderGeometry(.025, .025, c.h, 6), c.x, c.h / 2, c.z - c.d / 2 + i * c.d / 20); for (const y of [.1, 1.2, c.h - .1]) b.add(bar, uvBox(.08, .08, c.d), c.x, y, c.z); }
    if (c.k === 'bunk') { b.add(steel, uvBox(c.w, .08, c.d), c.x, c.h, c.z); b.add(skin('#7a7f6a', .95), rbox(c.w - .08, .14, c.d - .1, .05), c.x, c.h + .1, c.z); for (const p of [-1, 1]) b.add(steel, uvBox(.06, c.h, .06), c.x - c.w / 2 + .05, c.h / 2, c.z + p * (c.d / 2 - .05)); } }
  for (const q of [-1, 1]) { b.add(con, uvBox(3, ST, .3), q * 15.5, ST / 2, 0); for (const z of [-4, 4]) b.add(steel, new T.CylinderGeometry(.22, .18, .4, 12), q * 16.6, .2, z * .3 + (z > 0 ? 1.4 : -1.4)); }
  // lights: cold tubes that flicker, red bulbs in the cells
  const lamp = (x, z, k) => { const m = new T.Mesh(new T.BoxGeometry(1.3, .06, .14), new T.MeshStandardMaterial({ color: '#dff', emissive: '#dff6ee', emissiveIntensity: 4 })); m.position.set(x, ST - .05, z); s.add(m); const l = new T.PointLight('#d8f0ea', 16, 10, 1.6); l.position.set(x, ST - .25, z); s.add(l); up.fl.push([m, l, k]); };
  [[-11, 0, 0], [-6, 3, 1], [0, -3.5, 0], [0, 3.5, 2], [6, -3, 1], [11, 0, 0]].forEach(([x, z, k]) => lamp(x, z, k)); for (const q of [-1, 1]) for (const z of [-3.5, 3.5]) { const l = new T.PointLight('#ff5a3a', 7, 6, 1.6); l.position.set(q * 15.8, ST - .3, z); s.add(l); b.add(glow('#ff5a3a', 2), new T.SphereGeometry(.07, 8, 6), q * 15.8, ST - .12, z); }
  s.add(new T.HemisphereLight('#b8c8c4', '#22201c', .35)); b.build(s);
  const steam = []; for (let i = 0; i < 18; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: puff('smoke'), color: '#dfe9ea', transparent: true, opacity: .1, depthWrite: false })); sp.position.set(-11 + r() * 22, 1 + r() * 2, SZ - .8 - r() * 2.4); sp.scale.setScalar(2 + r() * 2); s.add(sp); steam.push([sp, r() * 6]); }
  up.tick = dt => { up.t += dt; const t = up.t; for (const [m, l, k] of up.fl) { const on = k === 0 || (k === 1 ? Math.sin(t * 17) * Math.sin(t * 5.3) > -.5 : Math.sin(t * 23 + 1) * Math.sin(t * 3.1) > -.7); m.material.emissiveIntensity = on ? 4 : .2; l.intensity = on ? 16 : 1; } for (const [sp, o] of steam) { sp.position.y = 1 + ((t * .12 + o) % 2.2); sp.material.opacity = .1 * Math.sin(((t * .12 + o) % 2.2) / 2.2 * Math.PI); } };
  return up;
}

export const MAPS = {
  market: { n: 'Bargain Morty’s', boxes: MKT, spawns: MSP, water: MW, build: market, bg: '#8fa3ae', fog: ['#6f7f80', .016] },
  dock: { n: 'Dry Dock', boxes: DOCK, spawns: DOCK_SP, water: 0, build: dock },
  pit: { n: 'Splat Pit', boxes: PIT, spawns: PIT_SP, water: 0, build: pit },
  showers: { n: 'Cell Block Showers', boxes: SHOW, spawns: SHOW_SP, water: 0, build: showers, env: .2 },
};
