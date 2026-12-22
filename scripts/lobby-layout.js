// Builds the Theater Lobby layout for Last Night from Matt's sketch (docs/theater-lobby-sketch.jpg).
// Run: node scripts/lobby-layout.js   It writes lobbydata.json (server) and public/js/lobbydata.js (browser), always the same data.
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..'), r2 = v => Math.round(v * 1000) / 1000;
const UP = 3.2, TH = .36, boxes = [], add = (x, z, w, d, h, k, o = {}) => boxes.push({ x: r2(x), z: r2(z), w: r2(w), d: r2(d), h: r2(h), k, ...o });
// walls: from, to, height, then openings measured along the wall. arch/door: [from, to, height]. win: [from, to, sill, top]. low: [from, to] = crumbled down to a climbable stump
// inn: which side is indoors (1 = left of the direction of travel)
const W = [
  { n: 'left', a: [-12.5, 7.5], b: [-12.5, -4.5], h: 4.3, arch: [[3.1, 5.3, 2.9]], low: [[.8, 2.2]], pil: [2.75, 5.65], inn: 1 },
  { n: 'winL', a: [-12.5, -4.5], b: [-7, -4.5], h: 4.3, win: [[1.6, 3.2, .8, 2.75]], pil: [4], inn: 1 },
  { n: 'blockL', a: [-7, -1.6], b: [-7, -11], h: 6.7, inn: 1, y0: 0, rag: 'start' },
  { n: 'back', a: [-7, -11], b: [6.5, -11], h: 6.7, arch: [[3.4, 5.5, 2.75, UP]], pil: [2.6, 6.4, 9.9], inn: 1 },
  { n: 'blockR', a: [6.5, -11], b: [6.5, -2.2], h: 6.7, inn: 1, rag: 'end' },
  { n: 'winR', a: [6.5, -4.5], b: [12, -4.5], h: 4.3, inn: 1 },
  { n: 'right', a: [12, -4.5], b: [12, 7], h: 4.3, door: [[1.3, 2.7, 2.35]], win: [[8.6, 10.2, .8, 2.75]], pil: [3.6, 7.6], inn: 1 },
  { n: 'nook', a: [12, 7], b: [7.5, 7], h: 4.3, low: [[1, 3.2]], inn: 1 },
  { n: 'nook2', a: [7.5, 7], b: [7.5, 10], h: 3.9, inn: 1 },
  { n: 'front', a: [7.5, 10], b: [-5.5, 10], h: 3.9, arch: [[3.1, 5.4, 3], [6.5, 8.8, 3]], low: [[.8, 2.1], [10.3, 11.9]], inn: 1 },
  { n: 'step', a: [-5.5, 10], b: [-5.5, 7.5], h: 4.2, inn: 1 },
  { n: 'frontL', a: [-5.5, 7.5], b: [-12.5, 7.5], h: 4.2, low: [[1.6, 5]], inn: 1 }];
for (const w of W) { const [x0, z0] = w.a, [x1, z1] = w.b, L = w.L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, flat = Math.abs(ux) > .5; const put = (s, e, h, k, o) => { const m = (s + e) / 2, l = e - s; add(x0 + ux * m, z0 + uz * m, flat ? l : TH, flat ? TH : l, h, k, o); };
  const ops = [...(w.arch || []).map(q => ({ s: q[0], e: q[1], top: q[2], y: q[3] || 0 })), ...(w.door || []).map(q => ({ s: q[0], e: q[1], top: q[2], y: 0 })), ...(w.win || []).map(q => ({ s: q[0], e: q[1], sill: q[2], top: q[3], y: 0 })), ...(w.low || []).map(q => ({ s: q[0], e: q[1], sill: .8, y: 0 }))].sort((p, q) => p.s - q.s);
  let at = -TH / 2; for (const o of ops) { put(at, o.s, w.h, 'wall'); if (o.y) put(o.s, o.e, o.y, 'wall'); if (o.sill) put(o.s, o.e, o.sill, 'sill', { cl: 1 }); if (o.top) put(o.s, o.e, w.h, 'lint', { b: o.y + o.top }); put(o.s, o.e, 9, 'air', { b: o.y + (o.sill || 0), soft: true }); at = o.e; } put(at, L + TH / 2, w.h, 'wall'); }
// upstairs: the slab with a bite broken out of its front edge, and the stub of foyer behind the arch
const F = -6.4; add(-4.1, (F - 11) / 2, 5.8, 11 + F, UP, 'slab', { b: UP - .3 }); add(3.85, (F - 11) / 2, 5.3, 11 + F, UP, 'slab', { b: UP - .3 }); add(0, -9.4, 2.4, 3.2, UP, 'slab', { b: UP - .3 }); add(-2.55, -11.8, 2.6, 1.6, UP, 'slab', { b: UP - .3 });
for (const [x, z] of [[-2.7, -6.75], [2.7, -6.75], [-4.2, -9], [4.2, -9]]) add(x, z, .42, .42, UP - .3, 'col');
for (const [a, b] of [[-4.5, -1.5], [1.6, 4.4]]) add((a + b) / 2, F + .06, b - a, .1, UP + .95, 'rail', { b: UP, soft: true });
// the two curved stairs: fifteen steps along a bend, rails both sides
const stairs = []; for (const q of [-1, 1]) { const P = q < 0 ? [[-5.65, F], [-5.75, -3], [-4.2, -.2]] : [[5.45, F], [5.6, -3], [4.1, -.2]], N = 15, pt = t => [0, 1].map(i => (1 - t) ** 2 * P[0][i] + 2 * t * (1 - t) * P[1][i] + t * t * P[2][i]), tan = t => [0, 1].map(i => 2 * (1 - t) * (P[1][i] - P[0][i]) + 2 * t * (P[2][i] - P[1][i]));
  // even spacing along the curve
  const S = [0]; for (let i = 1; i <= 200; i++) { const a = pt((i - 1) / 200), b = pt(i / 200); S.push(S[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const tl = l => { let i = S.findIndex(v => v >= l); return Math.max(0, i) / 200; }, tread = S[200] / N;
  for (let i = 0; i < N; i++) { const t = tl((i + .5) * tread), [x, z] = pt(t), [dx, dz] = tan(t), r = r2(Math.atan2(dx, dz)), h = UP - (i + 1) * UP / (N + 1), w = 2.1 + Math.max(0, i - 10) * .13; stairs.push({ x: r2(x), z: r2(z), r, h: r2(h), w: r2(w), d: r2(tread), i, q }); add(x, z, w, tread + .14, h, 'step', { r }); for (const e of [-1, 1]) if (i < N - 1) add(x + Math.cos(r) * e * (w / 2 - .06), z - Math.sin(r) * e * (w / 2 - .06), .1, tread + .06, h + .95, 'srail', { r, b: r2(h), soft: true }); } }
// the lobby floor: rubble with a fallen chandelier, two bent counters round it, broken columns, sofas, ticket booths
add(.2, .9, 2.1, 1.7, .62, 'rubble', { r: .4 });
add(-1.7, 3.05, 1.7, .75, 1.05, 'desk', { r: -.5 }); add(-.15, 3.6, 1.7, .75, 1.05, 'desk', { r: -.05 }); add(2.95, .75, .75, 1.7, 1.05, 'desk', { r: .1 }); add(2.55, 2.25, .75, 1.6, 1.05, 'desk', { r: -.5 });
add(-6.3, 3.6, .74, .74, 2.35, 'stump'); add(6.9, .7, .74, .74, 2.5, 'stump'); add(-7.35, 3.6, .9, 1.9, .82, 'sofa', { f: -1.571 }); add(7.95, .9, .95, 1.05, .82, 'sofa', { f: 1.571 });
add(2.5, -5.5, 2, .88, .82, 'sofa', { f: 0 }); add(-7.7, 5.75, 2, .88, .82, 'sofa', { r: .12, f: 3.142 });
add(-3.5, 6.6, 1.35, 1.2, 1.15, 'booth', { r: .2 }); add(1.45, 6.7, 1.3, 1.2, 1.15, 'booth', { r: -.15 });
const D = { id: 'lobby', name: 'Theater Lobby', hx: 14.5, hz: 13, px: 12.2, pz: 11, up: UP, boxes,
  guns: [[-9.6, 2.2], [9.6, 3.2], [-9.5, -2.2], [9.6, -1.6], [0, -3.4], [-3, 8.4], [5.8, 8.2], [-3.6, -8.6, UP], [3.4, -8.8, UP]],
  // where they come from: windows, the alley, crumbled walls, the front doors, the side door, and the foyer upstairs
  spawns: [[-13.6, 3.3], [-13.6, 6], [-10.1, -5.6], [13.1, -2.5], [13.1, 4.9], [9.9, 8.2], [6, 11.2], [3.2, 11.2], [-.2, 11.2], [-3.6, 11.2], [-8.8, 8.7], [-2.55, -12, UP], [-2.4, -12, UP]],
  players: [[-3.4, 1.4], [4.6, 3.9]], stairs, walls: W, th: TH, front: F };
const js = JSON.stringify(D); fs.writeFileSync(path.join(ROOT, 'lobbydata.json'), js + '\n'); fs.writeFileSync(path.join(ROOT, 'public/js/lobbydata.js'), '// Written by scripts/lobby-layout.js. Change it there, not here.\nexport default ' + js + ';\n'); console.log(boxes.length, 'boxes');
