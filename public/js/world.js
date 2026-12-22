import * as T from 'three';
export { T };
export const CHARS = ['Toast', 'Cone', 'Eyeball', 'Cactus', 'Goose', 'Can', 'Moon', 'Shroom', 'Fish', 'Telly', 'Pumpkin', 'Candle', 'Bulb', 'Dice', 'Burger', 'Pineapple', 'Donut', 'Egg', 'Alarm', 'Teapot', 'Cloud', 'Brick', 'Fern', 'Berry'];
const SUIT = ['#3d5a80', '#2f3e46', '#7a2e3a', '#c98b3a', '#4a4e69', '#2a7f7a', '#2b2d5b', '#5f7f3b', '#8f4a6b', '#6b4b34', '#35313f', '#8a3b2a', '#4c4a3e', '#24292e', '#7b3f22', '#3f6b3a', '#6a3a5c', '#5a6470', '#8b2e2e', '#2f5d6b', '#41506b', '#6b3328', '#3b4a2c', '#5c1f2a'];
const mats = {}, geos = {};
export const mat = (c, o) => { const k = c + (o || ''); return mats[k] || (mats[k] = new T.MeshLambertMaterial({ color: c, flatShading: true, ...(o === 'glow' ? { emissive: c, emissiveIntensity: .8 } : {}) })); };
const G = (k, f) => geos[k] || (geos[k] = f());
export function box(p, c, w, h, d, x = 0, y = 0, z = 0, o) { const m = new T.Mesh(G('b', () => new T.BoxGeometry(1, 1, 1)), mat(c, o)); m.scale.set(w, h, d); m.position.set(x, y, z); p.add(m); return m; }
export function cyl(p, c, r1, r2, h, x = 0, y = 0, z = 0, n = 10, o) { const m = new T.Mesh(G(`c${r1},${r2},${h},${n}`, () => new T.CylinderGeometry(r1, r2, h, n)), mat(c, o)); m.position.set(x, y, z); p.add(m); return m; }
export function ball(p, c, r, x = 0, y = 0, z = 0, d = 1, o) { const m = new T.Mesh(G('s' + d, () => new T.IcosahedronGeometry(1, d)), mat(c, o)); m.scale.setScalar(r); m.position.set(x, y, z); p.add(m); return m; }
function eyes(h, y, z, gap = .12, r = .075) { for (const s of [-1, 1]) { ball(h, '#ffffff', r, s * gap, y, z, 2); ball(h, '#15191a', r * .55, s * gap, y, z + r * .62, 1); } }
const HEADS = [
  h => { box(h, '#8a5a2b', .6, .56, .2, 0, .3, 0); box(h, '#e9bd78', .5, .46, .22, 0, .3, 0); ball(h, '#8a5a2b', .15, -.2, .56, 0); ball(h, '#8a5a2b', .15, .2, .56, 0); eyes(h, .34, .13); },
  h => { cyl(h, '#ee6a22', .06, .26, .68, 0, .42, 0, 12); cyl(h, '#ffffff', .135, .19, .16, 0, .42, 0, 12); box(h, '#ee6a22', .62, .07, .62, 0, .06, 0); eyes(h, .27, .23, .09, .07); },
  h => { ball(h, '#f7f3ea', .34, 0, .34, 0, 3); ball(h, '#2f9c95', .19, 0, .34, .2, 2); ball(h, '#15191a', .11, 0, .34, .3, 2); },
  h => { cyl(h, '#4f9a4a', .2, .23, .62, 0, .32, 0, 8); for (const s of [-1, 1]) { box(h, '#4f9a4a', .16, .1, .1, s * .26, .28, 0); box(h, '#4f9a4a', .1, .24, .1, s * .33, .38, 0); } ball(h, '#f07aa5', .1, .06, .66, 0); eyes(h, .4, .2, .09, .07); },
  h => { cyl(h, '#f6f4ee', .09, .13, .5, 0, .22, 0, 8); ball(h, '#f6f4ee', .2, 0, .54, .03, 2); const b = cyl(h, '#f09a24', .03, .09, .28, 0, .5, .28, 6); b.rotation.x = Math.PI / 2; eyes(h, .6, .15, .11, .06); },
  h => { cyl(h, '#c8ccd0', .27, .27, .6, 0, .32, 0, 14); cyl(h, '#c6362c', .278, .278, .38, 0, .31, 0, 14); cyl(h, '#8d9297', .28, .28, .04, 0, .63, 0, 14); eyes(h, .36, .26); },
  h => { ball(h, '#d9d6c4', .34, 0, .34, 0, 2); ball(h, '#b7b39d', .08, -.18, .52, .18); ball(h, '#b7b39d', .06, .22, .16, .22); ball(h, '#b7b39d', .07, .2, .5, -.2); eyes(h, .34, .3); },
  h => { cyl(h, '#f0e3cc', .15, .19, .36, 0, .18, 0, 10); cyl(h, '#c53a32', .1, .4, .28, 0, .5, 0, 12); for (const [x, z] of [[.18, .2], [-.2, .14], [0, -.26], [.02, .13]]) ball(h, '#ffffff', .055, x, x ? .48 : .6, z); eyes(h, .24, .16, .08, .06); },
  h => { const b = ball(h, '#4d8fb5', .3, 0, .32, 0, 2); b.scale.set(.2, .28, .36); const t = box(h, '#35708f', .04, .34, .2, 0, .34, -.4); t.rotation.x = .3; box(h, '#35708f', .04, .16, .24, 0, .62, 0); ball(h, '#e58a80', .09, 0, .24, .33); for (const s of [-1, 1]) { ball(h, '#fff', .085, s * .17, .4, .17, 2); ball(h, '#15191a', .05, s * .2, .4, .23, 1); } },
  h => { box(h, '#7a5234', .66, .52, .42, 0, .3, 0); box(h, '#bfe3d2', .46, .38, .03, -.05, .31, .21, 'glow'); for (const s of [-1, 1]) { const a = cyl(h, '#33312f', .012, .012, .34, s * .11, .7, 0, 5); a.rotation.z = -s * .4; box(h, '#15191a', .07, .12, .03, -.05 + s * .1, .33, .23); } ball(h, '#e7c765', .03, .26, .4, .22); ball(h, '#e7c765', .03, .26, .28, .22); },
  h => { const b = ball(h, '#ea7a1d', .34, 0, .3, 0, 2); b.scale.y = .28; cyl(h, '#557a36', .04, .06, .16, 0, .62, 0, 6); for (const s of [-1, 1]) { const e = cyl(h, '#ffd966', .09, .09, .03, s * .13, .36, .3, 3, 'glow'); e.rotation.x = Math.PI / 2; } box(h, '#ffd966', .26, .05, .03, 0, .2, .31, 'glow'); },
  h => { cyl(h, '#f2ead2', .18, .21, .52, 0, .26, 0, 10); ball(h, '#f2ead2', .09, .15, .5, .05); ball(h, '#ffb02e', .1, 0, .66, 0, 1, 'glow').scale.y = .17; eyes(h, .3, .19, .09, .065); },
  h => { ball(h, '#fff3c4', .27, 0, .4, 0, 3, 'glow').scale.y *= 1.15; cyl(h, '#9aa0a3', .13, .11, .2, 0, .08, 0, 12); for (let y = .03; y < .17; y += .05) cyl(h, '#7d8285', .14, .14, .015, 0, y, 0, 12); eyes(h, .42, .25, .1, .06); },
  h => { box(h, '#f7f4ec', .5, .5, .5, 0, .3, 0); for (const [x, y] of [[-.13, .43], [.13, .17], [0, .3]]) ball(h, '#c8362b', .045, x, y, -.255); for (const [y, z] of [[.43, -.13], [.3, 0], [.17, .13]]) ball(h, '#15191a', .045, .255, y, z); for (const [y, z] of [[.43, .13], [.17, -.13]]) ball(h, '#15191a', .045, -.255, y, z); eyes(h, .36, .25, .1, .07); },
  h => { cyl(h, '#e0a34f', .3, .26, .12, 0, .06, 0, 18); cyl(h, '#5a2f1c', .32, .32, .1, 0, .17, 0, 18); cyl(h, '#f2c230', .34, .3, .03, 0, .23, 0, 4); cyl(h, '#5aa33f', .34, .34, .03, 0, .25, 0, 14); const t = ball(h, '#e0a34f', .32, 0, .29, 0, 2); t.scale.y *= .7; for (let i = 0; i < 9; i++) ball(h, '#f8f0da', .022, Math.sin(i * 2.2) * .19, .5, Math.cos(i * 2.2) * .19 * .7 + .02); eyes(h, .4, .27, .11, .065); },
  h => { const b = ball(h, '#e8a531', .27, 0, .3, 0, 2); b.scale.y *= 1.25; for (let i = 0; i < 14; i++) ball(h, '#b97a1d', .03, Math.sin(i * 1.9) * .26, .14 + (i % 5) * .08, Math.cos(i * 1.9) * .26); for (let i = 0; i < 7; i++) { const l = cyl(h, '#3f8a3a', .0, .06, .34, Math.sin(i * .9) * .05, .74, Math.cos(i * .9) * .05, 5); l.rotation.set(Math.cos(i * .9) * .5, 0, Math.sin(i * .9) * .5); } eyes(h, .34, .25, .1, .065); },
  h => { const d = new T.Mesh(G('tor.24.13', () => new T.TorusGeometry(.24, .13, 12, 26)), mat('#d9a25a')); d.position.set(0, .34, 0); h.add(d); const f = new T.Mesh(G('tor.24.135h', () => new T.TorusGeometry(.24, .135, 12, 26, Math.PI)), mat('#ef86b2')); f.position.set(0, .34, .012); h.add(f); for (let i = 0; i < 8; i++) box(h, ['#f2cf45', '#5ab0e6', '#ffffff'][i % 3], .05, .015, .015, Math.cos(i * .4) * .24, .34 + Math.sin(i * .4) * .24 + .08, .14, 0); eyes(h, .58, .1, .1, .06); },
  h => { const e = ball(h, '#f6efe0', .27, 0, .34, 0, 3); e.scale.y *= 1.3; ball(h, '#e9dfc9', .04, .12, .58, .14); eyes(h, .4, .24, .1, .065); },
  h => { const c = cyl(h, '#c6362c', .26, .26, .2, 0, .32, 0, 20); c.rotation.x = Math.PI / 2; const f = cyl(h, '#f7f4ec', .21, .21, .02, 0, .32, .1, 20); f.rotation.x = Math.PI / 2; for (const s of [-1, 1]) { ball(h, '#d6b546', .11, s * .17, .6, 0, 2); cyl(h, '#2b2b2b', .02, .02, .18, s * .18, .08, 0, 5).rotation.z = s * .4; } box(h, '#15191a', .02, .12, .01, 0, .37, .115); box(h, '#15191a', .09, .02, .01, .04, .32, .115); eyes(h, .4, .13, .09, .045); },
  h => { const b = ball(h, '#6fa8a0', .27, 0, .27, 0, 2); b.scale.y *= .85; cyl(h, '#6fa8a0', .16, .2, .06, 0, .48, 0, 14); ball(h, '#3f6e68', .05, 0, .54, 0); const sp = cyl(h, '#6fa8a0', .035, .06, .3, .3, .32, 0, 8); sp.rotation.z = -1; const hd = new T.Mesh(G('tor.12.03', () => new T.TorusGeometry(.12, .03, 6, 16)), mat('#6fa8a0')); hd.position.set(-.3, .3, 0); h.add(hd); for (let i = 0; i < 5; i++) ball(h, '#f7f4ec', .03, Math.sin(i * 1.3) * .2, .28, .22); eyes(h, .32, .23, .1, .06); },
  h => { for (const [x, y, z, r] of [[0, .34, 0, .25], [-.2, .26, 0, .19], [.21, .27, 0, .2], [-.08, .5, 0, .17], [.12, .48, 0, .16], [0, .2, .05, .2]]) ball(h, '#f4f6f8', r, x, y, z, 2); eyes(h, .35, .25, .1, .06); },
  h => { box(h, '#a8442f', .6, .32, .34, 0, .3, 0); for (const y of [.2, .4]) box(h, '#d9cbb3', .61, .015, .345, 0, y, 0); for (const x of [-.15, .15]) box(h, '#d9cbb3', .015, .1, .345, x, .3, 0); eyes(h, .34, .18, .12, .06); },
  h => { cyl(h, '#c0623c', .22, .17, .3, 0, .15, 0, 12); cyl(h, '#a24f2e', .24, .24, .06, 0, .3, 0, 12); for (let i = 0; i < 8; i++) { const l = ball(h, i % 2 ? '#3f8a3a' : '#5aa33f', .14, Math.sin(i * .8) * .12, .5 + (i % 3) * .05, Math.cos(i * .8) * .12); l.scale.set(.14 * .55, .14 * 2, .14); l.rotation.set(Math.cos(i * .8) * .6, i, Math.sin(i * .8) * .6); } eyes(h, .17, .21, .09, .055); },
  h => { const b = ball(h, '#d52f3a', .28, 0, .3, 0, 2); b.scale.y *= .95; const t = cyl(h, '#d52f3a', .26, .02, .2, 0, .1, 0, 12); for (let i = 0; i < 16; i++) ball(h, '#f2cf45', .016, Math.sin(i * 2.3) * .26, .18 + (i % 4) * .07, Math.cos(i * 2.3) * .26); for (let i = 0; i < 6; i++) { const l = ball(h, '#3f8a3a', .1, Math.sin(i) * .14, .56, Math.cos(i) * .14); l.scale.set(.1 * 1.2, .1 * .3, .1 * .7); l.rotation.y = i; } eyes(h, .34, .25, .1, .06); },
];
/* ---- fit check wardrobe: each item builds on {torso, head, legL, legR, armL, armR} ---- */
export const COLORS = ['#1f2326', '#f5f1e6', '#c8362b', '#e58a2a', '#f2cf45', '#4d9a51', '#2e7f93', '#31509c', '#7c4a9e', '#e784ab'];
const both = (m, f) => { f(m.legL); f(m.legR); }, arms = (m, f) => { f(m.armL); f(m.armR); };
export const WARDROBE = [
  ['Hat', [['Bare head', () => {}], ['Ball cap', (m, c) => { cyl(m.head, c, .25, .27, .17, 0, .58, 0); box(m.head, c, .34, .04, .28, 0, .52, .3); }], ['Cowboy hat', (m, c) => { cyl(m.head, c, .48, .48, .04, 0, .54, 0, 14); cyl(m.head, c, .18, .25, .28, 0, .7, 0); }], ['Top hat', (m, c) => { cyl(m.head, c, .4, .4, .04, 0, .54, 0, 14); cyl(m.head, c, .25, .23, .46, 0, .78, 0, 14); }], ['Beanie', (m, c) => { ball(m.head, c, .29, 0, .48, -.02, 2); ball(m.head, '#f5f1e6', .08, 0, .8, 0); }], ['Crown', (m, c) => { cyl(m.head, c, .28, .24, .14, 0, .58, 0, 8); for (let i = 0; i < 5; i++) cyl(m.head, c, 0.001, .06, .16, Math.sin(i * 1.257) * .24, .72, Math.cos(i * 1.257) * .24, 4); }], ['Traffic cone', m => { cyl(m.head, '#ee6a22', .04, .22, .55, 0, .82, 0); box(m.head, '#ee6a22', .52, .05, .52, 0, .55, 0); }], ['Party hat', (m, c) => { cyl(m.head, c, .01, .17, .42, 0, .74, 0); ball(m.head, '#f5f1e6', .06, 0, .96, 0); }]]],
  ['Face', [['Nothing', () => {}], ['Shades', m => { for (const s of [-1, 1]) box(m.head, '#15191a', .2, .12, .05, s * .12, .36, .27); box(m.head, '#15191a', .5, .03, .05, 0, .41, .26); }], ['Big mustache', (m, c) => { for (const s of [-1, 1]) { const b = box(m.head, c, .2, .08, .07, s * .1, .2, .27); b.rotation.z = -s * .35; } }], ['Full beard', (m, c) => { box(m.head, c, .42, .26, .2, 0, .1, .18); box(m.head, c, .3, .16, .16, 0, -.06, .18); }], ['Clown nose', m => ball(m.head, '#d8301f', .09, 0, .27, .3, 2)], ['Ski mask', (m, c) => { ball(m.head, c, .295, 0, .28, -.015, 2); }]]],
  ['Top', [['Tank', (m, c) => box(m.torso, c, .5, .58, .33, 0, 0, 0)], ['Tee', (m, c) => { box(m.torso, c, .58, .62, .33, 0, 0, 0); arms(m, a => box(a, c, .2, .22, .22, 0, -.09, 0)); }], ['Hoodie', (m, c) => { box(m.torso, c, .62, .66, .37, 0, -.01, 0); arms(m, a => box(a, c, .22, .52, .24, 0, -.24, 0)); box(m.torso, c, .4, .16, .16, 0, .32, -.18); box(m.torso, '#15191a', .34, .14, .02, 0, -.16, .19); }], ['Suit jacket', (m, c) => { box(m.torso, c, .61, .74, .36, 0, -.05, 0); arms(m, a => box(a, c, .21, .54, .22, 0, -.25, 0)); box(m.torso, '#f5f1e6', .16, .4, .02, 0, .12, .185); box(m.torso, '#c8362b', .06, .34, .02, 0, .1, .2); }], ['Hawaiian shirt', (m, c) => { box(m.torso, c, .61, .64, .35, 0, 0, 0); arms(m, a => box(a, c, .23, .26, .24, 0, -.1, 0)); for (const [x, y] of [[-.2, .2], [.18, .1], [-.08, -.06], [.2, -.2], [-.22, -.22], [.03, .24]]) ball(m.torso, '#f2cf45', .05, x, y, .17); }], ['Puffer', (m, c) => { for (let i = 0; i < 4; i++) box(m.torso, c, .72, .16, .48, 0, .25 - i * .17, 0); arms(m, a => { for (let i = 0; i < 3; i++) box(a, c, .28, .17, .29, 0, -.06 - i * .18, 0); }); }], ['Fur coat', (m, c) => { box(m.torso, c, .7, 1.1, .46, 0, -.24, 0); box(m.torso, '#f5f1e6', .74, .18, .5, 0, .28, 0); box(m.torso, '#f5f1e6', .74, .12, .5, 0, -.76, 0); arms(m, a => { box(a, c, .26, .5, .28, 0, -.22, 0); box(a, '#f5f1e6', .29, .1, .31, 0, -.46, 0); }); }]]],
  ['Bottoms', [['Jeans', (m, c) => both(m, l => box(l, c, .23, .62, .25, 0, -.3, 0))], ['Shorts', (m, c) => both(m, l => box(l, c, .26, .34, .28, 0, -.16, 0))], ['Huge pants', (m, c) => both(m, l => { box(l, c, .3, .7, .4, 0, -.34, 0); })], ['Booty shorts', (m, c) => both(m, l => box(l, c, .24, .15, .26, 0, -.05, 0))], ['Skirt', (m, c) => cyl(m.torso, c, .3, .48, .36, 0, -.44, 0, 12)], ['Cargo pants', (m, c) => both(m, l => { box(l, c, .25, .64, .27, 0, -.31, 0); box(l, c, .34, .18, .2, 0, -.34, 0); })]]],
  ['Shoes', [['Sneakers', (m, c) => both(m, l => { box(l, c, .23, .13, .36, 0, -.67, .06); box(l, '#f5f1e6', .24, .05, .37, 0, -.73, .06); })], ['Boots', (m, c) => both(m, l => { box(l, c, .25, .34, .27, 0, -.56, 0); box(l, c, .25, .13, .4, 0, -.68, .07); })], ['Clown shoes', (m, c) => both(m, l => { box(l, c, .28, .16, .62, 0, -.67, .2); ball(l, c, .17, 0, -.65, .5, 1); })], ['Socks and slides', (m, c) => both(m, l => { box(l, '#f5f1e6', .22, .3, .24, 0, -.55, 0); box(l, c, .25, .06, .4, 0, -.72, .06); box(l, c, .25, .07, .13, 0, -.64, .14); })]]],
  ['Extra', [['Nothing', () => {}], ['Gold chain', m => { for (let i = 0; i < 9; i++) { const a = -1.2 + i * .3; ball(m.torso, '#f0c23c', .035, Math.sin(a) * .2, .28 - Math.cos(a) * .2, .2); } ball(m.torso, '#f0c23c', .08, 0, .04, .21); }], ['Cape', (m, c) => { const b = box(m.torso, c, .66, 1.1, .04, 0, -.22, -.26); b.rotation.x = .12; }], ['Wings', (m, c) => { for (const s of [-1, 1]) { const b = box(m.torso, c, .6, .5, .05, s * .42, .16, -.26); b.rotation.set(0, s * .35, s * .5); } }], ['Pool float', (m, c) => { const t = new T.Mesh(new T.TorusGeometry(.42, .13, 8, 14), mat(c)); t.rotation.x = Math.PI / 2; t.position.y = -.2; m.torso.add(t); ball(m.torso, c, .13, 0, .02, .5); }], ['Briefcase', (m, c) => box(m.armR, c, .1, .3, .42, 0, -.74, 0)]]],
];
export const defaultFit = () => [1, 0, 2, 7, 0, 1, 0, 0, 0, 1, 1, 4].map((v, i) => Math.floor(Math.random() * (i < 6 ? WARDROBE[i][1].length : COLORS.length)));
// fit = [item x6, colour x6]
/* ---- player looks: a suit colour, tie colour, hat, face piece and extra, keyed by character (one player per character) ---- */
let DRESS = null, OUTF = null; const LOOK = {}; export const setDresser = c => { DRESS = c; }; export const setOutfits = o => { OUTF = o; };
export function setLooks(players) { let ch = false; for (const p of players) if (p.char != null) { const k = JSON.stringify(p.look || null); if (JSON.stringify(LOOK[p.char] || null) !== k) { ch = true; if (p.look) LOOK[p.char] = p.look; else delete LOOK[p.char]; } } return ch; }
export const lookOf = id => LOOK[id] || null;
export function makeChar(id, fit, lk) {
  const look = fit ? null : lk !== undefined ? lk : LOOK[id], root = new T.Group(), m = { root }, of = OUTF && look && look[5] >= 0 ? OUTF[look[5]] : null, suit = fit ? '#b9a78c' : of && of.c ? of.c : look && look[0] >= 0 ? COLORS[look[0] % COLORS.length] : SUIT[id] || '#555';
  const torso = m.torso = new T.Group(); torso.position.y = 1.03; root.add(torso); box(torso, suit, .54, .58, .3);
  if (!fit && !(of && of.bare)) { box(torso, '#f4efe2', .16, .3, .02, 0, .13, .15); box(torso, look && look[1] >= 0 ? COLORS[look[1] % COLORS.length] : '#15191a', .05, .24, .02, 0, .1, .165); }
  const limb = (x, y, w, h, c, e) => { const g = new T.Group(); g.position.set(x, y, 0); root.add(g); box(g, c, w, h, w + .02, 0, -h / 2, 0); e(g, h); return g; };
  const hand = fit ? suit : of && of.hand || '#f4efe2', shoe = fit ? suit : of && of.shoe || '#1b1b1d';
  m.armL = limb(.36, 1.3, .16, .52, suit, (g, h) => box(g, hand, .15, .12, .16, 0, -h - .05, 0)); m.armR = limb(-.36, 1.3, .16, .52, suit, (g, h) => box(g, hand, .15, .12, .16, 0, -h - .05, 0));
  m.legL = limb(.14, .75, .2, .66, suit, (g, h) => box(g, shoe, .2, .1, .32, 0, -h - .04, .05)); m.legR = limb(-.14, .75, .2, .66, suit, (g, h) => box(g, shoe, .2, .1, .32, 0, -h - .04, .05));
  m.head = new T.Group(); m.head.position.y = 1.34; root.add(m.head);
  if (fit) { ball(m.head, '#cdbb9e', .28, 0, .28, 0, 2); eyes(m.head, .34, .24, .1, .06); WARDROBE.forEach(([, items], i) => { const it = items[fit[i] % items.length]; it[1](m, COLORS[fit[i + 6] % COLORS.length]); }); }
  else HEADS[id] ? HEADS[id](m.head) : ball(m.head, '#888', .3, 0, .3, 0);
  if (look && DRESS) { const acc = look[1] >= 0 ? COLORS[look[1] % COLORS.length] : '#15191a'; [[0, 2], [1, 3], [5, 4]].forEach(([c, k]) => { if (of && of.hat && k === 2) return; const L = DRESS[c][1], it = look[k] > 0 && L[look[k] % L.length]; if (it) try { it[1](m, acc); } catch (e) {} }); }
  if (of) { root.updateMatrixWorld(true); const bb = new T.Box3().setFromObject(m.head); m.top = bb.max.y - 1.34; try { of.b(m, m.top); } catch (e) { console.error(e); } }
  m.walk = (t, k) => { const s = Math.sin(t * 11) * .7 * k; m.legL.rotation.x = s; m.legR.rotation.x = -s; if (!m.hold) m.armR.rotation.x = s; m.armL.rotation.x = -s; };
  m.sit = () => { m.legL.rotation.x = m.legR.rotation.x = -1.45; root.position.y = -.12; };
  return m;
}
export function gun(p, s = 1) { const g = new T.Group(); box(g, '#2b3032', .06, .09, .5, 0, 0, 0); box(g, '#6b4b34', .055, .18, .09, 0, -.12, .16); box(g, '#15191a', .04, .04, .24, 0, .01, -.34); box(g, '#d8431f', .02, .03, .03, 0, .06, -.2); g.scale.setScalar(s); p.add(g); return g; }
export function knifeMesh(p, s = 1) { const g = new T.Group(); box(g, '#3a2a20', .05, .05, .16, 0, 0, .1); box(g, '#dfe7ea', .02, .07, .3, 0, .01, -.12, 'glow'); g.scale.setScalar(s); p.add(g); return g; }
export function label(text, col = '#f4e8c8') {
  const c = document.createElement('canvas'); c.width = 320; c.height = 72; const x = c.getContext('2d'); x.font = '700 40px Fam,sans-serif'; const w = Math.min(310, x.measureText(text).width + 36);
  x.fillStyle = 'rgba(18,24,23,.82)'; x.beginPath(); x.rect(160 - w / 2, 6, w, 58); x.fill(); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 160, 37, 290);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.5, .34, 1); s.renderOrder = 9; return s;
}
export function wipe(scene) { scene.traverse(o => { if (o.isSprite) { o.material.map && o.material.map.dispose(); o.material.dispose(); } else if (o.isMesh && o.userData.own) { o.geometry.dispose(); } }); scene.clear(); }

/* ---- renderer with automatic quality ---- */
export const canvas = document.getElementById('gl');
export const R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: matchMedia('(pointer:coarse)').matches ? 'default' : 'high-performance' });
R.autoClear = false; R.setScissorTest(true);
const q = Math.min(window.devicePixelRatio || 1, 1.75); export const view = { w: 1, h: 1 };
export function resize() { view.w = innerWidth; view.h = innerHeight; R.setPixelRatio(window.__lite ? Math.min(window.devicePixelRatio || 1, 1) * .75 : q); R.setSize(view.w, view.h, false); } resize(); addEventListener('resize', resize);
export function tune(dt) { return; }
export function draw(scene, cam, x, y, w, h) { if (w < 2 || h < 2) return; R.setViewport(x, view.h - y - h, w, h); R.setScissor(x, view.h - y - h, w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); R.setClearColor(scene.background || '#16302c'); R.clear(); const b = scene.background; scene.background = null; R.render(scene, cam); scene.background = b; }

/* ---- portraits for buttons ---- */
const faces = {};
export function face(id, full) {
  if (id == null) return 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"%3E%3Ctext x="5" y="8" font-size="8" text-anchor="middle"%3E?%3C/text%3E%3C/svg%3E';
  const fk = id + JSON.stringify(LOOK[id] || 0) + (full ? 'f' : ''); if (faces[fk]) return faces[fk];
  const s = new T.Scene(); lights(s, 2.2, 2.4); const c = makeChar(id); c.root.rotation.y = -.35; s.add(c.root); const cam = new T.PerspectiveCamera(26, 1, .1, 20); if (full) { cam.position.set(0, 1.25, 5.1); cam.lookAt(0, 1.02, 0); } else { cam.position.set(0, 1.75, 2.75); cam.lookAt(0, 1.56, 0); }
  const rt = new T.WebGLRenderTarget(128, 128, { samples: 4 }); rt.texture.colorSpace = T.SRGBColorSpace; R.setScissorTest(false); R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(s, cam); const b = new Uint8Array(128 * 128 * 4); R.readRenderTargetPixels(rt, 0, 0, 128, 128, b); R.setRenderTarget(null); R.setScissorTest(true); rt.dispose();
  const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d'), im = x.createImageData(128, 128); for (let y = 0; y < 128; y++) im.data.set(b.subarray((127 - y) * 512, (128 - y) * 512), y * 512); x.putImageData(im, 0, 0); return faces[fk] = k.toDataURL();
}
export function lights(s, amb = 1.4, sun = 2, c = '#fff2d8') { s.add(new T.HemisphereLight('#dfeee8', '#4a5a50', amb)); const d = new T.DirectionalLight(c, sun); d.position.set(3, 7, 5); s.add(d); return d; }

/* ---- the circle: everyone sits around the lamp and stares ---- */
export class Den {
  constructor() {
    this.s = new T.Scene(); this.s.background = new T.Color('#16302c'); this.cam = new T.PerspectiveCamera(38, 1, .1, 60); this.t = 0; this.sig = ''; this.seats = new Map(); this.stare = null; this.focus = null;
    this.s.add(new T.HemisphereLight('#7fb5a5', '#1c2a26', .9)); const l = this.l = new T.PointLight('#ffd08a', 60, 14, 1.7); l.position.set(0, 3.6, 0); this.s.add(l);
    this.spot = new T.SpotLight('#ffe3ad', 0, 12, .28, .5, 1.4); this.spot.position.set(0, 6, 0); this.s.add(this.spot, this.spot.target);
    const fl = cyl(this.s, '#2c5249', 5.4, 5.4, .1, 0, -.05, 0, 28); fl.userData.k = 1; cyl(this.s, '#a8472c', 3.5, 3.5, .04, 0, .01, 0, 28); cyl(this.s, '#d9a441', 2.1, 2.1, .04, 0, .025, 0, 28);
    cyl(this.s, '#6b4330', .95, .95, .1, 0, .82, 0, 18); cyl(this.s, '#4a2e22', .14, .3, .8, 0, .4, 0, 8); this.lamp = new T.Group(); this.s.add(this.lamp); cyl(this.lamp, '#1c2421', .02, .02, 4, 0, 5.4, 0, 5); cyl(this.lamp, '#c8362b', .16, .62, .4, 0, 3.6, 0, 14); ball(this.lamp, '#ffe9b0', .16, 0, 3.4, 0, 2, 'glow');
    this.people = new T.Group(); this.s.add(this.people); this.mkCoin();
  }
  mkCoin() {
    const tex = (w, bg, fg, rot) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 256, 256); x.strokeStyle = fg; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 108, 0, 7); x.stroke(); x.fillStyle = fg; x.font = '54px Bowlby,Impact'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(w, 128, 134); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.center.set(.5, .5); t.rotation = rot; return t; };
    this.coinM = [new T.MeshLambertMaterial({ color: '#b8862c' }), new T.MeshBasicMaterial(), new T.MeshBasicMaterial()]; document.fonts.ready.then(() => { this.coinM[1].map = tex('HEADS', '#f0c552', '#5a3d0c', Math.PI / 2); this.coinM[2].map = tex('TAILS', '#d9dde0', '#33393c', -Math.PI / 2); this.coinM[1].needsUpdate = this.coinM[2].needsUpdate = true; });
    this.coin = new T.Mesh(new T.CylinderGeometry(.75, .75, .09, 30), this.coinM); this.coin.visible = false; this.s.add(this.coin); this.ct = -1;
  }
  dress(p) { return makeChar(p.char ?? -1); }
  paint(x, y, w, h) { draw(this.s, this.cam, x, y, w, h); }
  flip(side) { this.coin.scale.setScalar(1); this.side = side; this.ct = 0; this.coin.visible = true; }
  set(list, o) { // list [{id,char,name,on}]
    const sig = JSON.stringify(list.map(p => [p.id, p.char, p.name, p.fit, p.look]));
    if (sig !== this.sig) {
      this.sig = sig; wipe(this.people); this.seats.clear(); const n = Math.max(4, list.length);
      list.forEach((p, i) => { const a = i / n * Math.PI * 2, r = 2.15 + (n > 6 ? .25 : 0), c = this.dress(p), g = new T.Group(); g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); g.rotation.y = a + Math.PI; c.sit(); g.add(c.root); box(g, '#4a2e22', .6, .08, .6, 0, .55, -.05); box(g, '#4a2e22', .6, .9, .08, 0, .95, -.36); for (const s of [-1, 1]) box(g, '#3a241b', .08, .55, .5, s * .25, .27, -.05); const l = label(p.name); l.position.y = 2.35; g.add(l); this.seated && this.seated(p, g, c, l); this.people.add(g); this.seats.set(p.id, { g, c, a, r, yaw: 0, i }); });
    }
    const { coin, ...rest } = o; Object.assign(this, rest); if (coin !== true && this.ct > 0) { this.coin.visible = false; this.ct = -1; }
  }
  update(dt) {
    this.t += dt; const t = this.t, tg = this.seats.get(this.stare), fo = this.seats.get(this.focus);
    for (const [id, s] of this.seats) {
      let y = 0; if (this.chain) { y = -.75; } else if (tg && id !== this.stare) { const dx = tg.g.position.x - s.g.position.x, dz = tg.g.position.z - s.g.position.z; y = Math.atan2(dx, dz) - s.g.rotation.y; y = Math.atan2(Math.sin(y), Math.cos(y)); y = Math.max(-1.35, Math.min(1.35, y)); } else if (tg) y = Math.sin(t * 5) * .7; else y = Math.sin(t * .6 + s.i * 2) * .35;
      s.yaw += (y - s.yaw) * Math.min(1, dt * 6); s.c.head.rotation.y = s.yaw; s.c.head.rotation.z = Math.sin(t * 1.3 + s.i) * .04; s.c.torso.scale.y = 1 + Math.sin(t * 2 + s.i) * .012;
    }
    const f = fo || tg; this.spot.intensity += ((f ? 90 : 0) - this.spot.intensity) * Math.min(1, dt * 4); this.l.intensity += ((f ? 20 : 44) - this.l.intensity) * Math.min(1, dt * 4); if (f) this.spot.target.position.lerp(f.g.position, Math.min(1, dt * 6));
    if (this.ct >= 0) { this.ct += dt; const t = this.ct, end = this.side === 'tails' ? Math.PI : 0;
      // toss up fast, hang at the top in slow motion, drop, bounce, wobble on its edge, then settle
      const prog = t < 1.3 ? .45 * Math.sin(t / 1.3 * Math.PI / 2) : t < 2 ? .45 + .07 * (t - 1.3) / .7 : t < 2.55 ? .52 + .43 * ((t - 2) / .55) ** 2 : t < 3.1 ? .95 + .05 * Math.sin((t - 2.55) / .55 * Math.PI / 2) : 1;
      const top = 4.6, base = 1.32; let y = t < 1.3 ? base + (top - base) * Math.sin(t / 1.3 * Math.PI / 2) : t < 2 ? top + Math.sin((t - 1.3) / .7 * Math.PI) * .2 : t < 2.55 ? top - (top - base) * ((t - 2) / .55) ** 2 : base + Math.abs(Math.sin((t - 2.55) * 9)) * .35 * Math.exp(-(t - 2.55) * 5);
      const wob = t > 2.55 ? (Math.PI / 2) * .85 * Math.sin((t - 2.55) * 12) * Math.exp(-(t - 2.55) * 2.1) : 0; this.coin.position.y = y; this.cf = Math.min(1, prog); this.coin.rotation.set(0, 0, 0); this.coin.quaternion.setFromEuler(new T.Euler((1 - prog) * 88 + end + wob, 0, 0)); this.cslow = t > 1.3 && t < 2;
      if (t >= 4) this.coin.scale.setScalar(1 + Math.sin(Math.min(1, (t - 4) * 3) * Math.PI) * .35); }
    this.ang = (this.ang || 0) + dt * .07;
  }
  render(x, y, w, h) {
    this.lamp.visible = this.ct < 0; const as = w / h, d = as < .9 ? 11.5 / Math.max(.62, as) * .82 : 10; let a = this.ang; const c = this.ct >= 0;
    this.cam.position.set(Math.sin(a) * d * .78, d * .62, Math.cos(a) * d * .78); if (c) { this.cam.position.multiplyScalar(this.cslow ? .55 : .8); if (this.cslow) this.cam.position.y += 1.2; const up = this.cam.position.clone().sub(this.coin.position).normalize(), qt = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), up); // face of the coin toward the camera
      const right = new T.Vector3(0, 1, 0).cross(up).normalize(), f = new T.Vector3().crossVectors(right, up), mt = new T.Matrix4().makeBasis(right, up, f); qt.setFromRotationMatrix(mt); this.coin.quaternion.premultiply(qt); const n = new T.Vector3(0, 1, 0).applyQuaternion(this.coin.quaternion), low = this.coin.scale.x * (.75 * Math.sqrt(Math.max(0, 1 - n.y * n.y)) + .045 * Math.abs(n.y)); this.coin.position.y = Math.max(this.coin.position.y, .9 + low); } // however it's tilted, its lowest edge stays on top of the felt
    if (this.wallsG) { const P = this.cam.position, l = Math.hypot(P.x, P.z) || 1; for (const [g, X, Z] of this.wallsG) g.visible = l < 6 || (P.x * X + P.z * Z) / l < .3; } // walls between you and the table step aside
    this.cam.lookAt(0, c ? 1.6 : 1, 0); this.paint(x, y, w, h);
  }
}
/* ---- one or two dressed mannequins ---- */
export class FitStage {
  constructor() { this.s = new T.Scene(); this.s.background = new T.Color('#3b2a3f'); lights(this.s, 1.8, 2.4); this.cam = new T.PerspectiveCamera(30, 1, .1, 40); this.g = new T.Group(); this.s.add(this.g); cyl(this.s, '#57405c', 6, 6, .1, 0, -.05, 0, 30); this.t = 0; this.sig = ''; }
  set(fits, names) { const sig = JSON.stringify([fits, names]); if (sig === this.sig) return; this.sig = sig; wipe(this.g); this.n = fits.length; this.m = fits.map((f, i) => { const c = makeChar(0, f); c.root.position.x = fits.length > 1 ? (i ? .85 : -.85) : 0; cyl(this.g, '#d9a441', .62, .68, .1, c.root.position.x, 0, 0, 18); this.g.add(c.root); if (names) { const l = label(names[i]); l.position.set(c.root.position.x, -.05, 1.05); this.g.add(l); } return c; }); }
  update(dt) { this.t += dt; (this.m || []).forEach((c, i) => { c.root.rotation.y = Math.sin(this.t * .9 + i) * .7; c.root.position.y = .05; }); }
  render(x, y, w, h) { const as = w / h, half = this.n > 1 ? 1.75 : .95, d = Math.max(1.6 / Math.tan(.262), half / Math.tan(.262) / as); this.cam.position.set(0, 1.9, d * 1.18); this.cam.lookAt(0, 1.3, 0); draw(this.s, this.cam, x, y, w, h); }
}
