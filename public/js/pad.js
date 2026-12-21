// Everything a controller can do outside the 3D games: move around the menus, type, and draw
import { In, pad, busy } from './input.js'; import { snd } from './audio.js';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
let kb = null, B = {}, rep = 0, down0 = 0;
/* ---------- on-screen keyboard ---------- */
const ROWS = ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm,.?!'];
export function keys(f) {
  if (kb) closeKeys(); const max = f.maxLength > 0 ? f.maxLength : 200, code = f.classList.contains('code'), d = kb = el('div', 'kb'), out = el('output'); let cap = !f.value;
  const show = () => { out.textContent = (f.value || '') + '▏'; }, put = c => { if (f.value.length >= max) return; f.value += code ? c.toUpperCase() : cap ? c.toUpperCase() : c; cap = false; f.dispatchEvent(new Event('input', { bubbles: true })); show(); label(); }, back = () => { f.value = f.value.slice(0, -1); f.dispatchEvent(new Event('input', { bubbles: true })); show(); };
  const ls = [], label = () => ls.forEach(b => { b.textContent = cap || code ? b.k.toUpperCase() : b.k; }); d.append(out); for (const r of ROWS) { if (code && /[12,]/.test(r[0])) continue; const row = el('div'); for (const c of r) { if (code && !/[a-z]/.test(c)) continue; const b = el('button', '', c); b.type = 'button'; b.k = c; b.onclick = () => { snd.tap(); put(c); }; ls.push(b); row.append(b); } d.append(row); }
  const row = el('div'), mk = (t, c, fn) => { const b = el('button', c, t); b.type = 'button'; b.onclick = () => { snd.tap(); fn(); }; row.append(b); return b; }; if (!code) { mk('Shift', '', () => { cap = !cap; label(); }); mk('Space', 'w', () => put(' ')); } mk('Delete', '', back); mk('Done', 'go', closeKeys); d.append(row, el('p', '', 'A types. X deletes. Y is space. B is done.')); d.f = f; d.back = back; d.space = () => !code && put(' '); document.body.append(d); show(); label(); ls[code ? 0 : 10].focus();
}
export function closeKeys() { if (!kb) return; const f = kb.f; kb.remove(); kb = null; if (!f.isConnected) return; const L = list(), i = L.indexOf(f), n = L.slice(i + 1).find(e => e.matches('button:not(.ch)')); (n || f).focus(); }
/* ---------- moving around ---------- */
const list = () => { const root = kb || document.querySelector('.sabbox.menu') || document; return [...root.querySelectorAll('button,input,textarea,summary')].filter(e => !e.disabled && e.offsetParent !== null && e.getBoundingClientRect().width > 4); };
const sig = e => [e.tagName, e.getAttribute('aria-label') || e.textContent].join('|');
function move(dx, dy) {
  const L = list(), a = document.activeElement; if (!L.length) return; if (!L.includes(a)) { (L.find(e => e.closest('#panel') && !e.matches('input,textarea')) || L[0]).focus(); return; }
  const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let b = null, bd = 1e9; for (const e of L) { if (e === a) continue; const q = e.getBoundingClientRect(), gx = Math.max(q.left - cx, cx - q.right, 0), gy = Math.max(q.top - cy, cy - q.bottom, 0), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, f = x * dx + y * dy; if (f < 6) continue; const s = dx ? gy : gx, c = Math.abs(dx ? y : x), d = f + s * 3 + c * .4; if (d < bd) { bd = d; b = e; } } if (b) { b.focus(); b.scrollIntoView({ block: 'nearest' }); snd.tap(); }
}
function press() {
  const a = document.activeElement; if (!a || a === document.body || !list().includes(a)) { move(0, 1); return; } if (a.matches('input,textarea')) return keys(a); const s = sig(a), all = list().filter(e => e.tagName === a.tagName), i = all.indexOf(a), n = all.length; a.click();
  requestAnimationFrame(() => { if (a.isConnected || document.activeElement !== document.body) return; const L = list().filter(e => e.tagName === a.tagName); const t = L.find(e => sig(e) === s) || (L.length === n && L[i]); if (t) t.focus(); }); // lists that redraw themselves keep your place
}
/* ---------- drawing ---------- */
let pc = null, dx = .5, dy = .5, ink = false, stick = true; function draw(p, dt) {
  const c = document.querySelector('canvas.sk'); if (!c || kb) { if (pc) { pc.remove(); pc = null; } ink = false; return false; } if (!pc) { pc = el('div', 'pcur'); document.body.append(pc); dx = dy = .5; stick = true; } const r = c.getBoundingClientRect(), z = v => Math.abs(v) < .14 ? 0 : Math.sign(v) * ((Math.abs(v) - .14) / .86) ** 1.5, x = z(p.axes[0]), y = z(p.axes[1]), b = i => p.buttons[i] && p.buttons[i].pressed; if (x || y) { stick = true; if (document.activeElement !== document.body) document.activeElement.blur(); } if (b(12) || b(13) || b(14) || b(15)) stick = false;
  dx = Math.max(0, Math.min(1, dx + x * dt * .85)); dy = Math.max(0, Math.min(1, dy + y * dt * .85)); const X = r.left + dx * r.width, Y = r.top + dy * r.height; pc.style.left = X + 'px'; pc.style.top = Y + 'px'; const want = b(7) || (b(0) && stick), ev = t => c.dispatchEvent(new PointerEvent(t, { clientX: X, clientY: Y, pointerId: 99, bubbles: true, cancelable: true })); if (want && !ink) ev('pointerdown'); else if (want) ev('pointermove'); else if (ink) ev('pointerup'); ink = !!want; pc.classList.toggle('on', ink); return true;
}
export function startPad({ in3d, menu, unlock, color, undo }) {
  let t0 = performance.now(); const tick = t => { requestAnimationFrame(tick); const dt = Math.min(.05, (t - t0) / 1000); t0 = t; const p = pad(); if (!p) return; const dn = i => !!(p.buttons[i] && p.buttons[i].pressed), edge = {}; for (let i = 0; i < 17; i++) { const v = dn(i); edge[i] = v && !B[i]; if (i === 9 && !v && B[9] && t - down0 < 450) menu(); B[i] = v; } if (edge[9]) down0 = t; const box = document.querySelector('.sabbox.menu'); if (in3d() && !box && !kb) return; if (edge[0] || edge[9]) unlock();
    const dr = draw(p, dt); if (dr) { if (edge[4]) color(-1); if (edge[5]) color(1); if (edge[2]) undo(); }
    if (kb) { if (edge[2]) kb.back(); if (edge[3]) kb.space(); if (edge[1]) return closeKeys(); } else if (edge[1] && box) return menu(); if (edge[0] && !(dr && stick)) press();
    const ax = dr ? 0 : p.axes[0] || 0, ay = dr ? 0 : p.axes[1] || 0, mx = dn(15) || ax > .6 ? 1 : dn(14) || ax < -.6 ? -1 : 0, my = mx ? 0 : dn(13) || ay > .6 ? 1 : dn(12) || ay < -.6 ? -1 : 0; if (!mx && !my) { rep = 0; return; } if (t < rep) return; rep = t + (rep ? 130 : 320); move(mx, my);
  }; requestAnimationFrame(tick);
}
export const padReady = () => { if (In.last === 'pad' && !kb && !document.querySelector('canvas.sk')) { const L = list(), a = document.activeElement; if (!L.includes(a)) { const t = L.find(e => e.closest('#panel') && !e.matches('input,textarea,summary')); t && t.focus(); } } };
