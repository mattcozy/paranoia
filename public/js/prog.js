// Your rank lives on this device. Every dollar you earn is XP; spending never takes XP away.
const KEY = 'pn_prog', MAXL = 30, MAXP = 10;
export const need = lv => 100 + lv * 15; // XP to go from lv to lv + 1
export const PRESTIGE = ['', 'Rookie Star', 'Twin Star', 'Hat Trick', 'Four Corners', 'Hand of Five', 'Six Shooter', 'Lucky Seven', 'Eight Ball', 'Cloud Nine', 'Top Ten'];
function load() { try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && p.lv) return p; } catch {} return { xp: 0, lv: 1, pr: 0, total: 0 }; }
let P = load(); const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch {} };
export const prog = () => ({ ...P, need: P.lv >= MAXL ? 0 : need(P.lv), canPrestige: P.lv >= MAXL && P.pr < MAXP });
// Returns the levels gained, so the caller can celebrate.
export function addXP(n) { if (!(n > 0)) return []; P.total += n; const ups = []; if (P.lv >= MAXL) { save(); return ups; } P.xp += n; while (P.lv < MAXL && P.xp >= need(P.lv)) { P.xp -= need(P.lv); P.lv++; ups.push(P.lv); } if (P.lv >= MAXL) P.xp = 0; save(); return ups; }
export function setProg(lv, pr, xp) { P.lv = Math.max(1, Math.min(MAXL, lv | 0)); P.pr = Math.max(0, Math.min(MAXP, pr | 0)); P.xp = P.lv >= MAXL ? 0 : Math.max(0, Math.min(need(P.lv) - 1, xp | 0)); save(); }
export function deviceId() { let d = null; try { d = localStorage.getItem('pn_dev'); } catch {} if (!d || !/^[a-z0-9]{8,24}$/.test(d)) { d = Array.from({ length: 16 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join(''); try { localStorage.setItem('pn_dev', d); } catch {} } return d; }
export function prestige() { if (P.lv < MAXL || P.pr >= MAXP) return false; P.pr++; P.lv = 1; P.xp = 0; save(); return true; }

// Emblems: one drawn shape per prestige, getting fancier. Level 1-30 before any prestige gets a plain plate.
const COL = ['#8f8a7c', '#b87333', '#c0c6ca', '#e2b13a', '#33e6ff', '#ff7a1a', '#7fe0ff', '#7dff3a', '#b98bff', '#ff4fd8', '#ffd84d'];
export function emblem(pr, lv) {
  const c = COL[pr] || COL[0], n = Math.min(pr, 10); let shape;
  if (n === 0) shape = `<rect x="3" y="5" width="18" height="14" rx="3" fill="#2a2d2f" stroke="${c}" stroke-width="1.5"/>`;
  else if (n <= 3) shape = `<path d="M12 2l9 5v8l-9 7-9-7V7z" fill="#1c1e20" stroke="${c}" stroke-width="1.6"/>` + Array.from({ length: n }, (_, i) => `<path d="M7 ${15 - i * 3.2}l5 -2.6 5 2.6" stroke="${c}" stroke-width="1.6" fill="none"/>`).join('');
  else if (n <= 6) shape = `<circle cx="12" cy="12" r="10" fill="#1c1e20" stroke="${c}" stroke-width="1.6"/>` + Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 - Math.PI / 2; return `<circle cx="${12 + Math.cos(a) * 6.5}" cy="${12 + Math.sin(a) * 6.5}" r="1.5" fill="${c}"/>`; }).join('');
  else if (n <= 9) shape = `<path d="M12 1l3 6.5 7 .8-5.2 4.8 1.5 7L12 16.5 5.7 20l1.5-7L2 8.3l7-.8z" fill="#1c1e20" stroke="${c}" stroke-width="1.4"/>` + `<circle cx="12" cy="12" r="${n - 5}" fill="${c}" opacity=".85"/>`;
  else shape = `<path d="M12 1l3 6.5 7 .8-5.2 4.8 1.5 7L12 16.5 5.7 20l1.5-7L2 8.3l7-.8z" fill="${c}" stroke="#fff6c8" stroke-width="1"/><circle cx="12" cy="11.5" r="3" fill="#1c1e20"/>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${shape}</svg>`;
}
export function badgeHTML(rank) { if (!rank) return ''; const [lv, pr] = rank; return `<span class="rkb p${pr}" title="${pr ? PRESTIGE[pr] + ' · ' : ''}Level ${lv}">${emblem(pr, lv)}<b>${lv}</b></span>`; }
