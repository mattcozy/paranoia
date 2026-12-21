// Solids shared by every 3D game. A box is { x, z, w, d, h } standing on the ground, plus optional extras:
//   b: bottom height (so you can walk or shoot under it)   r: turn, in radians   soft: stops people but not bullets
// A boxes list may also carry gh(x, z), the ground height, and lad, a list of climbable ladder zones.
export const STEP = .45; // steps up to this are walked up; anything taller blocks you
const TALL = 1.72;
const loc = (b, x, z) => { let dx = x - b.x, dz = z - b.z; if (b.r) { const c = Math.cos(b.r), s = Math.sin(b.r); [dx, dz] = [dx * c - dz * s, dx * s + dz * c]; } return [dx, dz]; };
export const over = (b, x, z, r) => { if (!b.r) return x > b.x - b.w / 2 - r && x < b.x + b.w / 2 + r && z > b.z - b.d / 2 - r && z < b.z + b.d / 2 + r; const [u, v] = loc(b, x, z); return Math.abs(u) < b.w / 2 + r && Math.abs(v) < b.d / 2 + r; };
const tallHit = (b, y) => y < b.h - STEP && (b.b == null || y + TALL > b.b);
export const hitBox = (b, x, z, r, y) => tallHit(b, y) && over(b, x, z, r);
export const ground = (boxes, x, z) => boxes.gh ? boxes.gh(x, z) : 0;
export function slide(p, dx, dz, r, boxes) {
  const y = p.y || 0, ox = p.x, oz = p.z, free = (x, z) => !boxes.some(b => !b.r && hitBox(b, x, z, r, y)) && (!boxes.gh || boxes.gh(x, z) <= y + STEP);
  // grazing a wall by a hair: step back out of it first, so nobody can wedge in a corner
  for (const b of boxes) if (!b.r && hitBox(b, p.x, p.z, r, y)) { const u = p.x - b.x, v = p.z - b.z, pu = b.w / 2 + r - Math.abs(u), pv = b.d / 2 + r - Math.abs(v); if (Math.min(pu, pv) > .25) continue; pu < pv ? p.x += (Math.sign(u) || 1) * (pu + .001) : p.z += (Math.sign(v) || 1) * (pv + .001); }
  if (free(p.x + dx, p.z)) p.x += dx; if (free(p.x, p.z + dz)) p.z += dz;
  // turned boxes push you out along their surface, so you glide along an angled wall
  for (const b of boxes) { if (!b.r || !tallHit(b, y)) continue; const [u, v] = loc(b, p.x, p.z), W = b.w / 2, D = b.d / 2; if (Math.abs(u) >= W + r || Math.abs(v) >= D + r) continue; let nu, nv, k; const cu = Math.max(-W, Math.min(W, u)), cv = Math.max(-D, Math.min(D, v)), eu = u - cu, ev = v - cv, L = Math.hypot(eu, ev);
    if (L >= r) continue; if (L > 1e-5) { nu = eu / L; nv = ev / L; k = r - L; } else { const pu = W - Math.abs(u), pv = D - Math.abs(v); if (pu < pv) { nu = Math.sign(u) || 1; nv = 0; k = pu + r; } else { nu = 0; nv = Math.sign(v) || 1; k = pv + r; } }
    const c = Math.cos(b.r), s = Math.sin(b.r), nx = p.x + (nu * c + nv * s) * k, nz = p.z + (-nu * s + nv * c) * k; if (free(nx, nz)) { p.x = nx; p.z = nz; } else { p.x = ox; p.z = oz; } }
}
export function floorAt(p, r, boxes) { const py = p.y || 0; let y = ground(boxes, p.x, p.z); for (const b of boxes) if (b.h <= py + STEP && b.h > y && over(b, p.x, p.z, r)) y = b.h; return y; }
// lowest underside above your head, for bumping into walkways
export function roofAt(p, r, boxes) { let y = 1e9; const py = p.y || 0; for (const b of boxes) if (b.b != null && b.b < y && b.b > py + 1 && over(b, p.x, p.z, r)) y = b.b; return y; }
export const ladderAt = (p, boxes) => boxes.lad ? boxes.lad.find(l => Math.abs(p.x - l.x) < l.w / 2 && Math.abs(p.z - l.z) < l.d / 2 && (p.y || 0) < l.h) : null;
// is this small thing (a grenade) inside something solid?
export const inside = (boxes, x, y, z, r = .05, top = .04) => y < ground(boxes, x, z) + .06 || boxes.some(b => !b.soft && y < b.h + top && (b.b == null || y > b.b - top) && over(b, x, z, r));
export function ray(o, d, x0, x1, y0, y1, z0, z1) { let a = 0, b = 1e9; for (const [p, q, l, h] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) { if (Math.abs(q) < 1e-7) { if (p < l || p > h) return 1e9; continue; } let s = (l - p) / q, t = (h - p) / q; if (s > t) [s, t] = [t, s]; a = Math.max(a, s); b = Math.min(b, t); if (a > b) return 1e9; } return a; }
// first thing a shot hits: distance, surface direction, and whether it was the ground
export function march(o, d, boxes, max = 60) {
  let m = max, n = [0, 1, 0], wet = false; const lo = boxes.gh ? -4 : 0;
  for (const b of boxes) { if (b.soft) continue; const W = b.w / 2, D = b.d / 2, y0 = b.b ?? lo; let O = o, V = d, X = b.x, Z = b.z, c, s; if (b.r) { c = Math.cos(b.r); s = Math.sin(b.r); const dx = o.x - b.x, dz = o.z - b.z; O = { x: dx * c - dz * s, y: o.y, z: dx * s + dz * c }; V = { x: d.x * c - d.z * s, y: d.y, z: d.x * s + d.z * c }; X = Z = 0; }
    const t = ray(O, V, X - W, X + W, y0, b.h, Z - D, Z + D); if (t < m) { m = t; const x = O.x + V.x * t - X, y = O.y + V.y * t, z = O.z + V.z * t - Z, e = .004; n = Math.abs(x + W) < e ? [-1, 0, 0] : Math.abs(x - W) < e ? [1, 0, 0] : Math.abs(z + D) < e ? [0, 0, -1] : Math.abs(z - D) < e ? [0, 0, 1] : Math.abs(y - y0) < e ? [0, -1, 0] : [0, 1, 0]; if (b.r) n = [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c]; } }
  if (!boxes.gh) { if (d.y < 0) { const t = -o.y / d.y; if (t < m) { m = t; n = [0, 1, 0]; wet = true; } } return { t: m, n, wet }; }
  const f = t => o.y + d.y * t - boxes.gh(o.x + d.x * t, o.z + d.z * t); for (let t = .25; t < m + .25; t += .25) { const q = Math.min(t, m); if (f(q) < 0) { let a = q - .25, b = q; for (let k = 0; k < 7; k++) { const c = (a + b) / 2; f(c) < 0 ? b = c : a = c; } m = Math.max(0, a); const x = o.x + d.x * m, z = o.z + d.z * m, e = .12, gx = boxes.gh(x + e, z) - boxes.gh(x - e, z), gz = boxes.gh(x, z + e) - boxes.gh(x, z - e), L = Math.hypot(gx, 2 * e, gz); n = [-gx / L, 2 * e / L, -gz / L]; wet = true; break; } }
  return { t: m, n, wet };
}
