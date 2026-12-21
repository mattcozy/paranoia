// 1v1 Gunfight maps, built from Matt's blockout sketches (docs/maps-sketch.jpg): Dockyard Grid, Proving Grounds, The Baths, Bargain Morty's.
// Each has a list of solids (what stops people and bullets), spawns as [x, z, height, facing], and a builder for the look.
import { T, Q, glazed, metal, poly, skin, glow, paint, uvBox, rbox, Batch, rng, puff, earth } from './gfx.js';
import { at, cyl, flatDisc, puddles, sky, sun, sign, container, CL, CW, CH, fences, forklift, crate, pallet, steps, rim } from './build.js';
import { market, STORE, STORE_SP } from './market.js';
const PI = Math.PI;

/* ================= DOCKYARD GRID: fenced yard, container labyrinth, angled stack over the centre, L-shaped catwalk ================= */
const DK = 17, UP = 3; // half the yard, and the height of the platforms and catwalk
const box = (x, z, r, c, id, o = {}) => ({ x, z, w: CW, d: CL, h: CH, r, k: 'cont', c, id, ...o });
const rail = (x0, z0, x1, z1) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0) + .08, d: Math.abs(z1 - z0) + .08, h: UP + 1.05, b: UP, k: 'rail', soft: true });
const leg = (x, z) => ({ x, z, w: .22, d: .22, h: UP - .15, k: 'leg' });
const DOCK = [...rim(-DK, DK, -DK, DK),
  // flank pair, bottom left, lying side by side
  box(-1.7, 11.2, PI / 2, '#5d3a2c', 'KRGU 4471'), box(-1.5, 8.66, PI / 2, '#4d6470', 'NORR 2080'),
  // right-hand pair
  box(7.4, -.2, 0, '#7a2f24', 'KRGU 9013'), box(9.94, -.5, 0, '#6d6a5c', 'TIDE 3312'),
  // the centre: three standing in a row with one dropped across the top at an angle
  box(2.7, -1.6, .05, '#3f5a48', 'TIDE 0077'), box(-1.6, -1.2, .05, '#8a5a22', 'KRGU 1156'), box(-5.4, .1, .1, '#39546b', 'NORR 6604'),
  box(-3.5, -.9, -PI / 4 - .2, '#7c2a22', 'KRGU 7008', { b: CH, h: CH * 2 }),
  // back row, half under the catwalk
  box(-10.9, -2.2, .04, '#55604a', 'TIDE 5520'), box(1.1, -9.6, PI / 2 + .03, '#4a4f55', 'NORR 1919'), box(-8.2, -10.6, -.42, '#6a4a30', 'KRGU 3365'),
  // the angled one on the flank alleyway, with a crate against it
  box(-9.6, 7.4, PI / 4 + .1, '#5b3230', 'TIDE 8841'), { x: -11.7, z: 9.3, w: 1.25, d: 1.25, h: 1.25, r: .5, k: 'crate' },
  // the open tunnel container along the bottom fence
  { x: 2.6, z: 14.1, w: CL, d: .1, h: CH, k: 'tun' }, { x: 2.6, z: 16.46, w: CL, d: .1, h: CH, k: 'tun' }, { x: 2.6, z: 15.28, w: CL, d: CW, h: CH, b: CH - .1, k: 'tun' },
  // forklifts, crates and the cover pallets by the right fence
  { x: -12.9, z: -13.4, w: 1.2, d: 2.5, h: 2.1, r: .9, k: 'fork' }, { x: -13.9, z: 12.2, w: 1.2, d: 2.5, h: 2.1, r: 1.9, k: 'fork' }, { x: 9.6, z: 8.2, w: 1.2, d: 2.5, h: 2.1, r: -.9, k: 'fork' },
  { x: -15.7, z: 4.6, w: 1.3, d: 1.3, h: 1.3, r: .1, k: 'crate' }, { x: 2.5, z: 8.4, w: 1.2, d: 1.2, h: 1.2, r: .15, k: 'crate' },
  { x: 15.2, z: 4.6, w: 1.3, d: 1.3, h: 1.3, r: .1, k: 'crate' }, { x: 15.4, z: 6.1, w: 1.2, d: 1.2, h: 1.2, r: -.15, k: 'crate' }, { x: 15.25, z: 5.3, w: 1.1, d: 1.1, h: 2.4, b: 1.3, r: .3, k: 'crate' }, { x: 13.6, z: 11.6, w: 1.3, d: 1.1, h: 1.1, r: .2, k: 'pals' }, { x: 6, z: 5.6, w: 1.3, d: 1.1, h: .95, r: -.3, k: 'pals' },
  // Alpha's platform down the left side, joined to the catwalk across the yard
  { x: -14.2, z: -1.6, w: 2.6, d: 8.4, h: UP, b: UP - .2, k: 'deck' }, { x: -2, z: -6.7, w: 22, d: 1.8, h: UP, b: UP - .2, k: 'deck' },
  ...steps(9.25, -6.7, .5, 0, 10, UP, 1.8, 'stair').map((q, i, a) => ({ ...q, h: a[9 - i].h, b: a[9 - i].b })),
  rail(-15.5, -5.8, -15.5, 2.6), rail(-15.5, 2.6, -12.9, 2.6), rail(-12.9, -5.8, -12.9, -1.2), rail(-12.9, .6, -12.9, 2.6), rail(-15.5, -5.8, -15.5, -7.6), rail(-15.5, -7.6, -6.6, -7.6), rail(-4.6, -7.6, 9, -7.6), rail(-12.9, -5.8, -3.4, -5.8), rail(-1.4, -5.8, 9, -5.8),
  { x: -14.2, z: -6.7, w: 2.6, d: 1.8, h: UP, b: UP - .2, k: 'deck' },
  // sheet panels on the catwalk rails break up the long view down it
  { x: -7, z: -7.55, w: 2.6, d: .08, h: UP + 1.5, b: UP, k: 'panel' }, { x: 4.4, z: -5.85, w: 2.6, d: .08, h: UP + 1.5, b: UP, k: 'panel' }, { x: -.2, z: -7.2, w: .08, d: .85, h: UP + 1.9, b: UP, k: 'panel' },
  ...[[-15.4, -7.5], [-13, -5.9], [-15.4, 2.5], [-13, 2.5], [-6, -5.9], [-6, -7.5], [1.4, -5.9], [1.4, -7.5], [8.8, -5.9], [8.8, -7.5]].map(q => leg(...q)),
  // Beta's platform on the back fence with its own stairs, and a hut frame on each
  { x: 1, z: -14.6, w: 8, d: 2.8, h: UP, b: UP - .2, k: 'deck' }, ...steps(5.25, -14.6, .5, 0, 10, UP, 1.6, 'stair').map((q, i, a) => ({ ...q, h: a[9 - i].h, b: a[9 - i].b })),
  rail(-3, -16, 5, -16), rail(-3, -13.2, 0, -13.2), rail(1.8, -13.2, 5, -13.2), rail(-3, -16, -3, -13.2), ...[[-2.9, -13.3], [4.9, -13.3], [-2.9, -15.9], [4.9, -15.9]].map(q => leg(...q)),
  { x: -3, z: -14.6, w: .08, d: 2.8, h: UP + 2.3, b: UP, k: 'panel' }, { x: -.9, z: -13.2, w: 4.2, d: .08, h: UP + 2.3, b: UP, k: 'panel' }, { x: -14.2, z: 2.6, w: 2.6, d: .08, h: UP + 2.3, b: UP, k: 'panel' }, { x: -13.6, z: -3.6, w: 1.4, d: .08, h: UP + 2.3, b: UP, k: 'panel' }];
const DOCK_SP = [[-14.2, .4, UP, -PI / 2 - .5], [3, -14.8, UP, PI + .2], [14.4, 14.4, 0, PI / 4], [-15.4, 15.4, 0, -PI / 4]];
function dock(s) {
  const b = new Batch(), r = rng(12), up = { t: 0 }; sky(s, '#a9aca8', '#9a9f9d', .012);
  const as = earth('asphalt'), con = earth('concrete'), steel = metal('#6c7376', .6), grate = metal('#474d50', .55), yel = metal('#c99a24', .6), line = poly('#b89a3a', .85), rust = metal('#7a6450', .5);
  b.add(as, uvBox(DK * 2 + 14, .1, DK * 2 + 14, .16), 0, -.05, 0); puddles(s, b, Array.from({ length: 20 }, () => [(r() - .5) * 31, (r() - .5) * 31, .6 + r() * 1.7, r() * 9]));
  // painted bays and a hazard box under the centre stack
  for (let i = 0; i < 7; i++) b.add(line, uvBox(.1, .008, 5), -15 + i * 2.6, .006, 14.3); for (const z of [-4.2, 3.6]) b.add(line, uvBox(12, .008, .12), -.8, .006, z);
  for (const c of DOCK) { const p = at(b, c.x, c.b || 0, c.z, c.r || 0), h = c.h - (c.b || 0);
    if (c.k === 'cont') container(b, c.x, c.b || 0, c.z, c.r, c.c, c.id);
    if (c.k === 'fork') forklift(b, c.x, c.z, c.r);
    if (c.k === 'crate') crate(b, c.x, c.b || 0, c.z, c.w, c.r);
    if (c.k === 'pals') for (let i = 0; i < Math.round(c.h / .15); i++) pallet(b, c.x, i * .15, c.z, c.r + (r() - .5) * .14);
    if (c.k === 'deck') { p.add(grate, uvBox(c.w, .06, c.d, .9), 0, h - .03, 0); const al = c.w > c.d, L = al ? c.w : c.d, W = al ? c.d : c.w; for (const q of [-1, 1]) al ? p.add(steel, uvBox(L, .2, .1, .6), 0, h - .1, q * (W / 2 - .05)) : p.add(steel, uvBox(.1, .2, L, .6), q * (W / 2 - .05), h - .1, 0); for (let i = 0; i <= L / 1.2; i++) al ? p.add(steel, uvBox(.06, .12, W), -L / 2 + i * 1.2, h - .12, 0) : p.add(steel, uvBox(W, .12, .06), 0, h - .12, -L / 2 + i * 1.2); }
    if (c.k === 'leg') { p.add(steel, uvBox(.18, h, .18, .8), 0, h / 2, 0).add(con, uvBox(.5, .16, .5), 0, .08, 0); }
    if (c.k === 'stair') { p.add(grate, uvBox(c.w, .05, c.d, .9), 0, h - .025, 0).add(yel, uvBox(.05, .055, c.d), c.w / 2 - .02, h - .025, 0); for (const q of [-1, 1]) p.add(steel, uvBox(c.w + .14, .22, .06), 0, h - .12, q * (c.d / 2), 0, 0, -Math.atan2(UP / 10, .5)); for (const q of [-1, 1]) if (Math.round(c.x * 2) % 2) p.add(steel, cyl(.025, .025, .95, 6), 0, h + .45, q * c.d / 2); for (const q of [-1, 1]) p.add(steel, cyl(.025, .025, .6, 6), 0, h + .92, q * c.d / 2, 0, 0, PI / 2 - Math.atan2(UP / 10, .5)); }
    if (c.k === 'rail') { const al = c.w > c.d, L = Math.max(c.w, c.d), n = Math.max(1, Math.round(L / 1.3)); for (let i = 0; i <= n; i++) { const o = -L / 2 + i * L / n; p.add(steel, cyl(.025, .025, h, 6), al ? o : 0, h / 2, al ? 0 : o); } for (const Y of [.1, .55, h]) al ? p.add(Y > 1 ? yel : steel, cyl(.025, .025, L, 6), 0, Y, 0, 0, 0, PI / 2) : p.add(Y > 1 ? yel : steel, cyl(.025, .025, L, 6), 0, Y, 0, PI / 2); }
    if (c.k === 'panel') { const al = c.w > c.d; p.add(rust, uvBox(c.w, h, c.d, .5), 0, h / 2, 0); const L = Math.max(c.w, c.d); for (let i = 0; i < L / .22; i++) p.add(rust, al ? uvBox(.07, h, .05) : uvBox(.05, h, .07), al ? -L / 2 + .11 + i * .22 : .04, h / 2, al ? .04 : -L / 2 + .11 + i * .22); } }
  container(b, 2.6, 0, 15.28, PI / 2, '#5a5f3e', 'TIDE 2468', true);
  // hut frames over both spawns
  for (const [x, z, w, d] of [[-14.2, .7, 2.6, 3.8], [1, -14.6, 8, 2.8]]) { for (const q of [-1, 1]) for (const e of [-1, 1]) b.add(steel, uvBox(.09, 2.3, .09), x + q * w / 2, UP + 1.15, z + e * d / 2); b.add(rust, uvBox(w + .4, .06, d + .4, .4), x, UP + 2.36, z, .04); b.add(glow('#ffe2b0', 2), uvBox(.9, .05, .12), x, UP + 2.26, z); }
  b.add(sign('ALPHA', '#2b2f30', '#d9a22a', 256, 80), new T.PlaneGeometry(1.5, .46), -12.84, UP - .45, -.3, 0, PI / 2); b.add(sign('BETA', '#2b2f30', '#d9a22a', 256, 80), new T.PlaneGeometry(1.5, .46), 3.4, UP - .45, -13.14, 0, 0);
  // chain-link round the yard, broken where the platforms and tunnel sit, like the sketch
  const F = DK - .05; fences(s, b, [[-F, F, -F, 4], [-F, -8.6, -F, -F], [-F, -F, -4, -F], [6.4, -F, F, -F], [F, -F, F, -3], [F, -1, F, F], [F, F, 6.2, F], [-1, F, -F, F]]);
  for (const [x, z, w, d] of [[-F, -2.3, .3, 12.6], [1.2, -F, 10.4, .3], [F, -2, .3, 2], [2.6, F, 7.2, .3]]) b.add(con, uvBox(w, 1.1, d, .4), x, .55, z);
  // beyond the fence: stacks, two cranes, a warehouse and the water
  const cols = ['#5d3a2c', '#4d6470', '#6d6a5c', '#3f5a48', '#7a2f24', '#39546b']; for (let i = 0; i < 15; i++) { const side = i % 3, o = -20 + ((i / 3) | 0) * 9 + r() * 2, X = side === 0 ? o : side === 1 ? -23 - r() * 3 : 24 + r() * 3, Z = side === 0 ? -24 - r() * 2 : o, al = side ? 0 : PI / 2, n = 1 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const m = metal(cols[(i + k) % 6], .22); at(b, X, k * CH, Z, al).add(m, uvBox(CW, CH, CL, .4), 0, CH / 2, 0); for (let j = 0; j < 9; j++) for (const q of [-1, 1]) at(b, X, k * CH, Z, al).add(m, uvBox(.06, CH - .2, .2), q * CW / 2, CH / 2, -2.7 + j * .67); } }
  for (const [x, z] of [[-26, -34], [16, -36]]) { const c = metal('#8f4a26', .7); for (const q of [-1, 1]) for (const e of [-1, 1]) b.add(c, uvBox(.8, 20, .8, .3), x + q * 5, 10, z + e * 3); b.add(c, uvBox(12, 1.2, 7, .3), x, 17, z); b.add(c, uvBox(1.2, 1.4, 30, .3), x, 21, z + 6); b.add(c, uvBox(.6, 7, .6), x, 24, z); for (const e of [-1, 1]) b.add(c, uvBox(.2, 16, .2), x, 24, z + e * 7, e * 1.08); }
  b.add(earth('bunker'), uvBox(60, 11, 6, .12), 0, 5.5, -41); const sea = new T.Mesh(new T.PlaneGeometry(260, 90), new T.MeshStandardMaterial({ color: '#3d4b4d', roughness: .22, metalness: .3 })); sea.rotation.x = -PI / 2; sea.position.set(0, -.8, 69); s.add(sea); b.add(con, uvBox(90, 1.2, .8, .3), 0, .1, 24.2); b.add(as, uvBox(120, .1, 90, .16), 0, -.12, -21);
  for (const [x, z] of [[-DK - .6, -DK - .6], [DK + .6, DK + .6], [DK + .6, -DK - .6]]) { b.add(steel, cyl(.09, .13, 8.5, 8), x, 4.25, z); b.add(glow('#fff1d0', 3), uvBox(.9, .3, .1), x, 8.5, z, .6, Math.atan2(-x, -z)); }
  b.build(s); sun(s, [-16, 24, 14], DK, DK, '#ffe4bd', 4.6, ['#cdd5da', '#6a6254', 1.35]);
  up.tick = dt => { up.t += dt; }; return up;
}

/* ================= PROVING GROUNDS: walled dirt arena, watchtower on a mound, corner trenches, ditch, tyres, pipes, berms ================= */
const bagG = (w, h, d) => { const g = new T.SphereGeometry(.5, 8, 5), p = g.attributes.position, f = (v, e) => Math.sign(v) * Math.pow(Math.abs(v * 2), e) / 2; for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i), .55) * w, f(p.getY(i), .75) * h, f(p.getZ(i), .55) * d); g.computeVertexNormals(); return g; };
const mir = a => a.flatMap(o => [o, { ...o, x: -o.x, r: o.r ? -o.r : undefined }]);
const WL = [[-21, -4.2], [-17, -4.2], [-15.6, -11], [-6.2, -11], [-4.4, -13], [4.4, -13], [6.2, -11], [15.6, -11], [17, -4.2], [21, -4.2], [21, 3.4], [17, 3.4], [17, 10.6], [6.6, 10.6], [4.6, 13.4], [-4.6, 13.4], [-6.6, 10.6], [-17, 10.6], [-17, 3.4], [-21, 3.4]];
const WT = 3.1, WD = .55;
const wallRun = P => P.map((p, i) => { const q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), r = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), nx = Math.sin(r), nz = Math.cos(r); return { x: (p[0] + q[0]) / 2 - nx * WD / 2, z: (p[1] + q[1]) / 2 - nz * WD / 2, w: L + WD * .9, d: WD, h: 7, r: Math.abs(Math.sin(2 * r)) < .001 ? undefined : r, k: 'pw', L: L + WD * .9, rr: r, ...(Math.abs(Math.cos(r)) < .001 ? { w: WD, d: L + WD * .9 } : {}) }; });
const seg = (x, z, a, c) => { const dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const TR = [[[-13.4, -3.6], [-13.1, -5.9], [-11.7, -7.7], [-9, -8.6]], [[-13.9, 2.4], [-13.8, 5], [-12.6, 7], [-9.6, 8.2]]].flatMap(p => [p, p.map(([x, z]) => [-x, z])]); // four curved corner trenches
const sm = (a, c, x) => { const t = Math.max(0, Math.min(1, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
function rawGround(x, z) {
  let y = .05 * Math.sin(x * .9 + 1) * Math.cos(z * .7) + .03 * Math.sin(x * 2.3 + z * 1.7); const R = Math.hypot(x, z * 1.05);
  y += 1.15 * (1 - sm(2.1, 5.4, R)); let d = 9; for (const p of TR) for (let i = 0; i < 3; i++) d = Math.min(d, seg(x, z, p[i], p[i + 1])); y += .5 * Math.exp(-(((d - 1.75) / .45) ** 2)) - 1.25 * (1 - sm(.6, 1.45, d));
  const e = Math.max(Math.abs(x) - 4.6, Math.abs(z - 11.75) * 1.4 - 1.05); y -= 1.1 * (1 - sm(-.15, .85, e)); return y; }
const GS = .4, GX = 58, GZ = 38, GRID = (() => { const a = new Float32Array((GX * 2 + 1) * (GZ * 2 + 1)); for (let j = 0; j <= GZ * 2; j++) for (let i = 0; i <= GX * 2; i++) a[j * (GX * 2 + 1) + i] = rawGround((i - GX) * GS, (j - GZ) * GS); return a; })();
const gAt = (i, j) => GRID[Math.max(0, Math.min(GZ * 2, j)) * (GX * 2 + 1) + Math.max(0, Math.min(GX * 2, i))];
const gh = (x, z) => { const u = x / GS + GX, v = z / GS + GZ, i = Math.floor(u), j = Math.floor(v), a = u - i, c = v - j, p = gAt(i, j), q = gAt(i + 1, j), s = gAt(i, j + 1), t = gAt(i + 1, j + 1); return a + c < 1 ? p + (q - p) * a + (s - p) * c : t + (s - t) * (1 - a) + (q - t) * (1 - c); };
const lay = o => ({ ...o, b: gh(o.x, o.z) - .3, h: gh(o.x, o.z) + o.t }); // sit something of height t on the ground
const TOW = gh(0, 0), DECK = TOW + 2.7, TS = 1.65; // watchtower floor height and half width
const tyreRow = (x0, z0, x1, z1, n) => Array.from({ length: n }, (_, i) => lay({ x: x0 + (x1 - x0) * i / (n - 1), z: z0 + (z1 - z0) * i / (n - 1), w: .86, d: .86, t: 1.16, k: 'tyre' }));
const PIPE = [-7.9, -5, -1.04], pipes = [-1.12, 1.12].flatMap(o => { const [x, z, r] = PIPE, c = Math.cos(r), s = Math.sin(r), y = gh(x, z), mk = (u, w, b, h) => ({ x: x + u * c, z: z - u * s, w, d: 5.2, r, b: y + b, h: y + h, k: 'pw2' }); return [mk(o - 1.02, .16, -.2, 1.7), mk(o + 1.02, .16, -.2, 1.7), mk(o, 1.7, 1.98, 2.2)]; });
const bent = (x0, x1, x2, z1, z2, t) => { const L = Math.hypot(x2 - x1, z2 - z1), r = Math.atan2(-(z2 - z1), x2 - x1); return [lay({ x: (x0 + x1) / 2, z: z1, w: x1 - x0, d: .7, t, k: 'berm' }), lay({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, w: L + .3, d: .7, r, t: t - .05, k: 'berm' })]; };
const PIT = [...wallRun(WL), ...pipes,
  ...mir([...bent(1.4, 3.5, 5.9, -8.7, -7.3, 1.45), ...bent(1.4, 3.5, 6, 9.2, 7.3, 1.45), lay({ x: 6.6, z: -.1, w: 1, d: 2.2, t: 1.85, k: 'bags' }),
    // upright concrete panels at the trench mouths
    lay({ x: 14.6, z: -3.5, w: .28, d: 2, t: 1.9, k: 'slab' }), lay({ x: 15.5, z: 2.6, w: .28, d: 1.7, t: 1.9, k: 'slab' }), lay({ x: 15.2, z: 4.6, w: .28, d: 1.7, t: 1.5, r: .15, k: 'slab' })]),
  ...tyreRow(6.9, -4.7, 9.5, -2.9, 4), ...tyreRow(-9.6, 2.6, -7.6, 5.2, 4), ...tyreRow(6.9, 5, 10.4, 2.6, 5),
  // the watchtower: four legs, a cabin with a slit all round, ladders front and back
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, c]) => ({ x: a * (TS - .1), z: c * (TS - .1), w: .24, d: .24, h: DECK + 2.3, k: 'tleg' })), { x: 0, z: 0, w: TS * 2, d: TS * 2, h: DECK, b: DECK - .18, k: 'tdeck' },
  ...[-1, 1].flatMap(q => [{ x: q * TS, z: 0, w: .1, d: TS * 2, h: DECK + 1.05, b: DECK, k: 'tside' }, { x: -1.1, z: q * TS, w: 1.1, d: .1, h: DECK + 1.05, b: DECK, k: 'tside' }, { x: 1.1, z: q * TS, w: 1.1, d: .1, h: DECK + 1.05, b: DECK, k: 'tside' }, { x: q * TS, z: 0, w: .1, d: TS * 2, h: DECK + 2.3, b: DECK + 1.85, k: 'tside' }, { x: 0, z: q * TS, w: TS * 2, d: .1, h: DECK + 2.3, b: DECK + 1.95, k: 'tside' }]), { x: 0, z: 0, w: 3.9, d: 3.9, h: DECK + 2.42, b: DECK + 2.3, k: 'troof' }, ...[-1, 1].map(q => ({ x: 0, z: q * (TS + .14), w: .66, d: .06, h: DECK - .1, k: 'lad', soft: true }))];
PIT.gh = gh; PIT.lad = [-1, 1].map(q => ({ x: 0, z: q * (TS + .3), w: .95, d: .9, h: DECK + .35, n: q }));
const PIT_SP = [[-19, -.4, gh(-19, -.4)], [19, -.4, gh(19, -.4)], [-9, 11.6 - 2.1, gh(-9, 9.5)], [9, -9.6, gh(9, -9.6)]];
function pit(s) {
  const b = new Batch(), r = rng(33), up = { t: 0 }; sky(s, '#c9bfa8', '#bfb299', .012);
  const dirt = earth('sand'), con = earth('concrete'), bun = earth('bunker'), wood = skin('#6f5638', .92), wood2 = skin('#574229', .94), bag = skin('#9c8a63', .96), bag2 = skin('#85754f', .96), tyre = poly('#1a1a1a', .92), tin = metal('#7b7467', .8), steel = metal('#5f6567', .7);
  // the ground, bent into the mound, trenches and ditch
  const n = [GX * 2, GZ * 2], g = new T.PlaneGeometry(n[0] * GS, n[1] * GS, n[0], n[1]); g.rotateX(-PI / 2); const P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { P.setY(i, gh(P.getX(i), P.getZ(i))); U.setXY(i, P.getX(i) * .3, P.getZ(i) * .3); } g.computeVertexNormals(); const gm = new T.Mesh(g, dirt); gm.receiveShadow = true; s.add(gm);
  b.add(dirt, uvBox(170, .1, 170, .1), 0, -1.75, 0); for (let i = 0; i < 90; i++) { const x = (r() - .5) * 38, z = (r() - .5) * 22, k = .04 + r() * r() * .22; b.add(r() < .5 ? con : dirt, new T.DodecahedronGeometry(k, 0), x, gh(x, z) + k * .3, z, r() * 3, r() * 3); }
  const track = skin('#6d5a3f', .98); for (const [R0, k] of [[8.6, 0], [9.4, 1]]) { const tg = new T.TorusGeometry(R0, .13, 3, 80); tg.rotateX(PI / 2); const q = tg.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i) * .72; q.setZ(i, z); q.setY(i, gh(x, z) + .012 + q.getY(i) * .1); } b.add(track, tg); }
  for (const c of PIT) { const y = c.b || 0, h = c.h - y, p = at(b, c.x, y, c.z, c.r || 0), al = c.w >= c.d;
    if (c.k === 'pw') { const q = at(b, c.x, 0, c.z, c.rr); q.add(con, uvBox(c.L, WT + 1.6, WD, .24), 0, WT / 2 - .8, 0).add(bun, uvBox(c.L + .05, .18, WD + .16, .4), 0, WT + .05, 0).add(bun, uvBox(c.L, .5, WD + .12, .4), 0, .1, 0); const m = Math.round(c.L / 2.4); for (let i = 1; i < m; i++) q.add(bun, uvBox(.06, WT, WD + .05), -c.L / 2 + i * c.L / m, WT / 2, 0); }
    if (c.k === 'slab') p.add(con, uvBox(c.w, h, c.d, .4), 0, h / 2, 0).add(steel, cyl(.03, .03, .3, 6), 0, h + .1, .4).add(steel, cyl(.03, .03, .25, 6), 0, h + .08, -.3, .3);
    if (c.k === 'berm') { p.add(bun, uvBox(c.w, h - .22, c.d * .72, .4), 0, (h - .22) / 2, 0); const L = c.w, m = Math.round(L / .55); for (let k = 0; k < 2; k++) for (let i = 0; i < m; i++) p.add((i + k) % 2 ? bag : bag2, bagG(.6, .21, .74), -L / 2 + (i + .5) * L / m + (k ? .08 : 0), h - .3 + k * .19, 0, 0, (r() - .5) * .12); for (let i = 0; i < m; i++) for (const q of [-1, 1]) for (let k = 0; k < 3; k++) p.add((i + k) % 2 ? bag2 : bag, bagG(.6, .21, .3), -L / 2 + (i + .5) * L / m + (k % 2) * .2, .36 + k * .19, q * .38, 0, (r() - .5) * .14); }
    if (c.k === 'bags') for (let k = 0; k < Math.round(h / .19); k++) for (let i = 0; i < 4 - (k > 7 ? 1 : 0); i++) for (const q of [-1, 1]) p.add((i + k) % 2 ? bag : bag2, bagG(.48, .21, .58), q * .24, .1 + k * .19, -.8 + i * .53 + (k % 2) * .12, 0, (r() - .5) * .2);
    if (c.k === 'tyre') for (let k = 0; k < 5; k++) { const tg = new T.TorusGeometry(.3, .135, 6, 14); tg.rotateX(PI / 2); p.add(tyre, tg, (r() - .5) * .06, .4 + k * .255, (r() - .5) * .06, 0, r() * 3); }
    if (c.k === 'tleg') p.add(wood2, uvBox(.22, h - TOW + .4, .22, .8), 0, TOW + (h - TOW) / 2 - .2, 0);
    if (c.k === 'tdeck') { p.add(wood, uvBox(c.w + .3, .07, c.d + .3, .8), 0, h - .035, 0); for (let i = 0; i < 9; i++) p.add(wood2, uvBox(c.w + .32, .012, .02), 0, h, -c.d / 2 + (i + .5) * c.d / 9); for (const q of [-1, 1]) p.add(wood2, uvBox(c.w, .16, .12), 0, .02, q * (c.d / 2 - .15)); }
    if (c.k === 'tside') { p.add(tin, uvBox(c.w, h, c.d, .6), 0, h / 2, 0); const L = Math.max(c.w, c.d); for (const Y of [.04, h - .04]) p.add(wood2, al ? uvBox(L, .09, .16) : uvBox(.16, .09, L), 0, Y, 0); }
    if (c.k === 'troof') { p.add(tin, uvBox(c.w, .06, c.d, .5), 0, .1, 0); for (let i = 0; i < 17; i++) p.add(tin, uvBox(.06, .05, c.d), -c.w / 2 + .1 + i * (c.w - .2) / 16, .15, 0); p.add(wood2, uvBox(c.w - .2, .1, .1), 0, .02, 1.5).add(wood2, uvBox(c.w - .2, .1, .1), 0, .02, -1.5); } }
  // cross bracing and ladders on the tower
  const BH = DECK - TOW; for (const q of [-1, 1]) { const a = Math.atan2(BH - .5, TS * 2 - .2), L = Math.hypot(BH - .5, TS * 2 - .2); for (const e of [-1, 1]) { b.add(wood2, uvBox(L, .11, .07), q * (TS - .02), TOW + BH / 2, 0, 0, PI / 2, e * a); if (e > 0) b.add(wood2, uvBox(1.3, .1, .07), q * 1.05, TOW + BH - .5, TS - .02, 0, 0, q * .8); else b.add(wood2, uvBox(1.3, .1, .07), q * 1.05, TOW + BH - .5, -TS + .02, 0, 0, q * .8); } for (const e of [-.3, .3]) b.add(steel, cyl(.03, .03, BH + 1.6, 6), e, TOW + BH / 2 + .4, q * (TS + .14)); for (let k = 0; k < 10; k++) b.add(steel, cyl(.022, .022, .6, 6), 0, TOW - .1 + k * .32, q * (TS + .14), 0, 0, PI / 2); }
  // the concrete pipes: two lengths each, open right through
  { const [x, z, rr] = PIPE, y = gh(x, z), p = at(b, x, y, z, rr), prof = [[.94, 0], [1.13, 0], [1.13, 1], [.94, 1]]; for (const o of [-1.12, 1.12]) for (const q of [-1, 1]) { const lg = new T.LatheGeometry(prof.concat([prof[0]]).map(([a, c]) => new T.Vector2(a, (c - .5) * 2.56)), 30); lg.rotateX(PI / 2); const m = lg.toNonIndexed(); m.computeVertexNormals(); p.add(con, m, o, 1.0, q * 1.3); const ring = new T.TorusGeometry(1.14, .06, 6, 28); p.add(bun, ring, o, 1, q * 2.5); } }
  // painted start circles, warning signs, targets on the wall
  const paintW = skin('#d8d2c0', .9); for (const q of [-1, 1]) { const tg = new T.RingGeometry(1, 1.14, 40); tg.rotateX(-PI / 2); const v = tg.attributes.position; for (let i = 0; i < v.count; i++) v.setY(i, gh(q * 19 + v.getX(i), -.4 + v.getZ(i)) + .015); b.add(paintW, tg, q * 19, 0, -.4); b.add(sign(q < 0 ? 'TEAM 1' : 'TEAM 2', '#8b8880', q < 0 ? '#8a2f22' : '#28506b', 512, 160), new T.PlaneGeometry(2.6, .8), q * 20.68, 2.1, -.4, 0, -q * PI / 2); }
  b.add(sign('PROVING GROUNDS|LIVE FIRE', '#3a3a30', '#d2b24a', 512, 220, 0, { edge: '#d2b24a' }), new T.PlaneGeometry(3.4, 1.45), 0, 1.95, -12.68); for (const q of [-1, 1]) { const tg = paint((x, w, h) => { x.fillStyle = '#c9bfa6'; x.fillRect(0, 0, w, h); for (const [R, c] of [[.46, '#8a2f22'], [.34, '#c9bfa6'], [.22, '#8a2f22'], [.1, '#1c1a16']]) { x.fillStyle = c; x.beginPath(); x.arc(w / 2, h / 2, w * R, 0, 7); x.fill(); } for (let i = 0; i < 22; i++) { x.fillStyle = '#12100c'; x.beginPath(); x.arc(w * (.2 + r() * .6), h * (.2 + r() * .6), 2 + r() * 2, 0, 7); x.fill(); } }, 128, 128); b.add(tg, new T.PlaneGeometry(1.3, 1.3), q * 11, 1.6, -10.68); }
  // outside: razor wire, scrub, hills, a dead truck
  const rz = metal('#8f9493', .4); for (const w of PIT) if (w.k === 'pw') for (let i = 0; i < w.L / .5; i++) { const tg = new T.TorusGeometry(.2, .009, 3, 7); at(b, w.x, WT + .32, w.z, w.rr).add(rz, tg, -w.L / 2 + i * .5, 0, 0, 0, PI / 2 + .3); }
  for (let i = 0; i < 34; i++) { const a = r() * PI * 2, R = 34 + r() * 26; b.add(i % 2 ? earth('dirt') : dirt, new T.ConeGeometry(9 + r() * 12, 4 + r() * 9, 7), Math.cos(a) * R * 1.35, -1, Math.sin(a) * R, 0, r() * 3); }
  b.build(s); sun(s, [14, 22, 13], 21, 13, '#ffe0ae', 5, ['#dcd6c6', '#7d6847', 1.15]);
  const dust = []; for (let i = 0; i < Math.round(9 * Q.parts); i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: puff('smoke'), color: '#c8b48e', transparent: true, opacity: .07, depthWrite: false })); sp.scale.set(6 + r() * 5, 2.4, 1); s.add(sp); dust.push([sp, r() * 40, (r() - .5) * 20, .4 + r() * .5]); } up.tick = dt => { up.t += dt; for (const [sp, o, z, v] of dust) sp.position.set(((up.t * v + o) % 42) - 21, 1 + Math.sin(up.t * .3 + o) * .3, z); }; return up;
}

/* ================= THE BATHS: tiled underground bath house, flooded pool, shower mazes, side washrooms ================= */
const BH = 3.4, wl = (x, z, w, d, h = BH, k = 'tw', o = {}) => ({ x, z, w, d, h, k, ...o });
const POOL = 2.95, WATER = -.14;
const BATH = [
  // outer walls, stepping out at the washrooms and the back alcove
  ...mir([wl(10.8, -8.75, 10.6, .4), wl(5.7, -9.2, .4, 1.3), wl(16.2, -7.25, .4, 3), wl(18.5, -5.8, 5, .4), wl(20.85, -.4, .4, 11), wl(18.5, 5, 5, .4), wl(16.2, 6.8, .4, 3.6)]), wl(0, -9.6, 11.6, .4), wl(0, 8.8, 33, .4),
  // the slab behind the pool and the pillars
  wl(0, -6.1, 5.4, .35, 2.5, 'slab'), wl(0, -3.35, .8, .8, BH, 'pil'), wl(0, 4.1, .8, .8, BH, 'pil'), ...mir([wl(5.2, -3.7, .8, .8, BH, 'pil'), wl(5.8, 4.7, .8, .8, BH, 'pil'),
    // short wall reaching toward the pool, ending in a pillar
    wl(7.35, .1, 3.1, .3), wl(5.6, .1, .75, .75, BH, 'pil'),
    // broken partition: full height, a smashed low gap you can vault, then full again
    wl(9, -1.75, .3, 3.1), wl(9, .83, .3, 2.06), wl(9, 2.45, .3, 1.2, .9, 'broke'), wl(9, 3.45, .3, .8, 2.3, 'broke'),
    // shower room
    wl(9.2, -6.35, 5.8, .3), wl(12.1, -4.5, .3, 3.9), wl(8.7, -5.45, .25, 1.6), wl(6.35, -5.85, .3, 1.1, 1.7, 'broke'),
    // lower washroom
    wl(12.8, 3.6, .3, 4.4), wl(10, 5.8, 5.9, .3), wl(9.5, 5.3, .25, .8),
    // washroom stalls either side of the entry
    wl(18.8, -2.35, 3.8, .28), wl(16.8, -2.35, .5, .6), wl(18.8, 1.75, 3.8, .28), wl(16.8, 1.75, .5, .6), wl(20.3, -4.6, .7, .55, .85, 'sink'), wl(20.3, 3.8, .6, .75, .8, 'wc')])];
const inPool = (x, z) => Math.abs(x) < POOL && Math.abs(z + .2) < POOL;
const inPit = (x, z) => Math.abs(x - 11) < 1.5 && Math.abs(z - 7.25) < .75;
BATH.gh = (x, z) => inPool(x, z) ? -.44 : inPit(x, z) ? -.4 : 0;
const BATH_SP = [[-19, -.3], [19, -.3], [-14.6, 7.4, 0, -PI / 2], [14.4, -7.6, 0, PI / 2]];
function baths(s) {
  const b = new Batch(), r = rng(55), up = { t: 0, fl: [] }; sky(s, '#0c1110', '#141d1b', .03);
  const tl = glazed(), con = earth('bunker'), dk = skin('#23282a', .85), rust = metal('#6f452a', .9), steel = metal('#9aa2a3', .4), white = skin('#cfd0c4', .35), teal = skin('#3d6a66', .45), grout = skin('#3a3d39', .95), wetf = skin('#161c1b', .05, .1);
  // floor in strips round the pool and the drain, then the sunken parts
  const fl = (x0, x1, z0, z1, y = 0) => b.add(tl, uvBox(x1 - x0, .1, z1 - z0, .4), (x0 + x1) / 2, y - .05, (z0 + z1) / 2), pz0 = -.2 - POOL, pz1 = -.2 + POOL;
  fl(-21, 21, -10, pz0); fl(-21, -POOL, pz0, pz1); fl(POOL, 21, pz0, pz1); fl(-21, 21, pz1, 6.5); fl(-21, 9.5, 6.5, 8); fl(12.5, 21, 6.5, 8); fl(-21, 21, 8, 9);
  fl(-POOL, POOL, pz0, pz1, -.44); fl(9.5, 12.5, 6.5, 8, -.4); for (const [x, z, w, d] of [[0, pz0, POOL * 2, .1], [0, pz1, POOL * 2, .1], [-POOL, -.2, .1, POOL * 2], [POOL, -.2, .1, POOL * 2]]) { b.add(teal, uvBox(w, .44, d, .5), x, -.22, z); b.add(teal, uvBox(w > d ? w + .5 : .34, .05, w > d ? .34 : d + .5), x, .012, z); } for (const [x, z, w, d] of [[11, 6.5, 3, .06], [11, 8, 3, .06], [9.5, 7.25, .06, 1.5], [12.5, 7.25, .06, 1.5]]) b.add(dk, uvBox(w, .4, d), x, -.2, z);
  for (let i = 0; i < 12; i++) b.add(rust, uvBox(.05, .05, 1.4), 9.65 + i * .245, -.34, 7.25); b.add(wetf, uvBox(2.9, .01, 1.4), 11, -.36, 7.25);
  puddles(s, b, Array.from({ length: 16 }, () => [(r() - .5) * 30, (r() - .5) * 15, .5 + r() * 1.2, r() * 9]).filter(q => !inPool(q[0], q[1]) && !inPit(q[0], q[1])));
  b.add(con, uvBox(43, .2, 20, .16), 0, BH + .1, -.4); for (let x = -18; x <= 18; x += 4.5) b.add(con, uvBox(.4, .3, 19, .3), x, BH - .13, -.4);
  for (const c of BATH) { const p = at(b, c.x, 0, c.z), al = c.w > c.d, L = Math.max(c.w, c.d);
    if (c.k === 'tw' || c.k === 'slab' || c.k === 'pil') { p.add(tl, uvBox(c.w, c.h, c.d, .4), 0, c.h / 2, 0); if (c.k !== 'pil') p.add(teal, uvBox(c.w + .015, .16, c.d + .015, .5), 0, 1.32, 0); p.add(dk, uvBox(c.w + .03, .12, c.d + .03), 0, .06, 0); if (c.k === 'pil') { p.add(teal, uvBox(c.w + .02, .3, c.d + .02, .5), 0, 1.4, 0).add(con, uvBox(c.w + .14, .16, c.d + .14, .5), 0, c.h - .1, 0); } if (c.k === 'slab') p.add(con, uvBox(c.w + .06, .1, c.d + .06), 0, c.h, 0); }
    if (c.k === 'broke') { p.add(tl, uvBox(c.w, c.h - .22, c.d, .4), 0, (c.h - .22) / 2, 0); for (let i = 0; i < L / .16; i++) { const h = .1 + r() * .34, o = -L / 2 + .08 + i * .16; p.add(r() < .6 ? tl : con, uvBox(al ? .17 : c.w, h, al ? c.d : .17, .3), al ? o : 0, c.h - .24 + h / 2, al ? 0 : o); } for (let i = 0; i < 12; i++) p.add(r() < .5 ? tl : con, uvBox(.08 + r() * .22, .05 + r() * .08, .08 + r() * .2, .5), (r() - .5) * (al ? L : 1.5), .04, (r() - .5) * (al ? 1.5 : L), r() * .4, r() * 3); }
    if (c.k === 'sink') for (const o of [0, 1.25]) { p.add(white, rbox(.5, .2, .55, .06), 0, .8, o - .3).add(white, cyl(.07, .09, .7, 10), .1, .35, o - .3).add(steel, cyl(.02, .02, .2, 6), .15, 1, o - .3).add(skin('#3c4a4a', .08, .6), uvBox(.02, .7, .5), Math.sign(c.x) * .3, 1.6, o - .3); }
    if (c.k === 'wc') p.add(white, rbox(.3, .42, .4, .05), Math.sign(c.x) * .1, .75, 0).add(white, cyl(.2, .15, .42, 14), Math.sign(c.x) * -.12, .21, 0).add(dk, cyl(.2, .2, .03, 14), Math.sign(c.x) * -.12, .43, 0); }
  // shower heads and pipes in both shower rooms
  for (const q of [-1, 1]) { for (const x of [7.4, 9.8, 10.7, 11.5]) { b.add(steel, cyl(.018, .018, 1.3, 6), q * x, 1.7, -6.14); b.add(steel, cyl(.018, .018, .25, 6), q * x, 2.3, -6.05, PI / 2); b.add(steel, cyl(.09, .04, .08, 12), q * x, 2.26, -5.93, .5); b.add(steel, cyl(.045, .045, .05, 8), q * x, 1.15, -6.13, PI / 2); } b.add(steel, cyl(.03, .03, 5.4, 6), q * 9.2, 2.9, -6.13, 0, 0, PI / 2); for (const x of [10.3, 11.6]) { b.add(steel, uvBox(.03, .03, 1), q * x, .5, 5.1); b.add(white, rbox(.42, .16, .34, .05), q * x, .82, 5.45); b.add(steel, cyl(.016, .016, .2, 6), q * x, 1, 5.58); } }
  // overhead pipes, stains, a leaning door, loose tiles
  for (const [z, R] of [[-7.6, .11], [-7.3, .06], [7.9, .1]]) b.add(R > .08 ? rust : steel, cyl(R, R, 32, 10), 0, BH - .42, z, 0, 0, PI / 2); for (let i = 0; i < 46; i++) { const q = r() < .5 ? -1 : 1, x = (r() - .5) * 30, z = q < 0 ? -8.54 : 8.59; if (Math.abs(x) < 6 && q < 0) continue; b.add(r() < .6 ? rust : grout, uvBox(.05 + r() * .22, .4 + r() * 1.4, .012), x, BH - .5 - r(), z); }
  for (let i = 0; i < 70; i++) b.add(r() < .7 ? tl : con, uvBox(.12 + r() * .1, .02, .12 + r() * .1, .6), (r() - .5) * 31, .015, (r() - .5) * 15, 0, r() * 3); for (const [x, z] of [[-3.2, 6.7], [3.4, 6.5]]) for (let i = 0; i < 7; i++) b.add(con, uvBox(.2 + r() * .35, .08 + r() * .1, .2 + r() * .3, .5), x + (r() - .5) * .9, .06 + r() * .1, z + (r() - .5) * .8, r() * .5, r() * 3);
  b.add(sign('WEST ENTRY', '#2a4a47', '#d7d3bd', 512, 128), new T.PlaneGeometry(2, .5), -20.63, 2.5, -.3, 0, PI / 2); b.add(sign('EAST ENTRY', '#2a4a47', '#d7d3bd', 512, 128), new T.PlaneGeometry(2, .5), 20.63, 2.5, -.3, 0, -PI / 2); b.add(sign('THE BATHS', '#2a4a47', '#d7d3bd', 1024, 160, 0, { edge: '#b8a35e' }), new T.PlaneGeometry(4.6, .72), 0, 2.65, -9.38); b.add(sign('NO RUNNING|NO SHOOTING', '#c9c4ae', '#8a2f22', 320, 200), new T.PlaneGeometry(.9, .56), 0, 1.75, -5.91);
  for (const q of [-1, 1]) { b.add(metal('#4d5a55', .6), uvBox(.06, 2.2, 1.2), q * 20.62, 1.1, -.3); b.add(steel, cyl(.03, .03, .8, 6), q * 20.56, 1.05, -.3, PI / 2); }
  b.build(s);
  // the water: still, green, slightly see-through, lit from underneath
  const wm = new T.MeshStandardMaterial({ color: '#2f6f68', roughness: .06, metalness: .25, transparent: true, opacity: .72, emissive: '#0f4a44', emissiveIntensity: .7 }), water = new T.Mesh(new T.PlaneGeometry(POOL * 2, POOL * 2, 24, 24), wm); water.rotation.x = -PI / 2; water.position.set(0, WATER, -.2); s.add(water); const wp = water.geometry.attributes.position, rp = [];
  up.ripple = (x, z, k = 1) => { if (inPool(x, z)) { rp.push([x, -(z + .2), up.t, k]); if (rp.length > 5) rp.shift(); } };
  const lamp = (x, z, k, red) => { const m = new T.Mesh(uvBox(red ? .5 : 1.4, .06, .16), new T.MeshStandardMaterial({ color: red ? '#ffb28a' : '#e6f5ec', emissive: red ? '#ff6a3a' : '#d6f2e4', emissiveIntensity: 4 })); m.position.set(x, BH - .32, z); s.add(m); if (k === 9) return; const l = new T.PointLight(red ? '#ff8a52' : '#cfeee0', red ? 12 : 24, red ? 9 : 14, 1.5); l.position.set(x, BH - .5, z); s.add(l); up.fl.push([m, l, k, l.intensity]); };
  lamp(0, -7.6, 9); lamp(-10.5, -3.6, 1); lamp(10.5, -3.6, 0); lamp(0, 6.8, 0); lamp(-11, 7.2, 9); lamp(11, 7.2, 9); lamp(-18.4, -.3, 0, 1); lamp(18.4, -.3, 0, 1); lamp(-14.4, 0, 9); lamp(14.4, 0, 9); lamp(-6, -7.5, 9); lamp(6, -7.5, 9);
  const pl = new T.PointLight('#4fe0c8', 18, 11, 1.5); pl.position.set(0, .5, -.2); s.add(pl); s.add(new T.HemisphereLight('#c2d6cf', '#4a4f47', 1.15));
  const steam = []; for (let i = 0; i < Math.round(12 * Q.parts); i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: puff('smoke'), color: '#cfe0db', transparent: true, opacity: .06, depthWrite: false })); sp.scale.setScalar(2 + r() * 2); s.add(sp); steam.push([sp, r() * 6, i % 2 ? (r() - .5) * 5 : (r() < .5 ? -1 : 1) * (7 + r() * 5), i % 2 ? (r() - .5) * 5 : -5.4 + r()]); }
  up.tick = dt => { up.t += dt; const t = up.t; for (let i = 0; i < wp.count; i++) { const x = wp.getX(i), y = wp.getY(i); let h = .012 * Math.sin(x * 2.1 + t * 1.3) + .01 * Math.sin(y * 2.7 - t * 1.1); for (const [rx, ry, t0, k] of rp) { const a = t - t0, d = Math.hypot(x - rx, y - ry); if (a < 2.4) h += .05 * k * Math.sin((d - a * 2.2) * 7) * Math.max(0, 1 - a / 2.4) * Math.exp(-Math.abs(d - a * 2.2) * 2); } wp.setZ(i, h); } wp.needsUpdate = true; water.geometry.computeVertexNormals(); for (const [m, l, k, I] of up.fl) { const on = !k || Math.sin(t * 17) * Math.sin(t * 5.3) > -.62; m.material.emissiveIntensity = on ? 4 : .3; l.intensity = on ? I : I * .15; } for (const [sp, o, x, z] of steam) { const q = (t * .14 + o) % 2.6; sp.position.set(x, .3 + q, z); sp.material.opacity = .07 * Math.sin(q / 2.6 * PI); } };
  return up;
}

export const MAPS = {
  dock: { n: 'Dockyard Grid', boxes: DOCK, spawns: DOCK_SP, water: 0, build: dock, env: .34 },
  pit: { n: 'Proving Grounds', boxes: PIT, spawns: PIT_SP, water: 0, build: pit, env: .3 },
  showers: { n: 'The Baths', boxes: BATH, spawns: BATH_SP, water: WATER, wet: inPool, build: baths, env: .2, roof: BH - .1 },
  market: { n: 'Bargain Morty’s', boxes: STORE, spawns: STORE_SP, water: 0, build: market, env: .24 },
};
