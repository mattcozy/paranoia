// The narrator: dry, flat, unimpressed. Uses the device's own speech voice, so nothing is recorded.
// Each line is written for this game. Off switch lives in the menu.
let on = true, last = 0, voice = null;
try { on = localStorage.getItem('pn_ann') !== '0'; } catch {}
const ok = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
function pickVoice() { if (!ok()) return null; const v = speechSynthesis.getVoices().filter(x => /^en/i.test(x.lang)); return v.find(x => /male|daniel|david|george|guy|arthur|fred|alex/i.test(x.name) && !/female/i.test(x.name)) || v.find(x => /en-GB/i.test(x.lang)) || v[0] || null; }
if (ok()) { voice = pickVoice(); speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); }; }
export const annOn = () => on;
export function setAnn(v) { on = v; try { localStorage.setItem('pn_ann', v ? '1' : '0'); } catch {} if (!v && ok()) speechSynthesis.cancel(); }
const pick = a => a[Math.floor(Math.random() * a.length)];
export function say(text, o = {}) { if (!on || !ok() || !text) return; const now = performance.now(); if (!o.force && now - last < 1200) return; last = now; try { if (o.cut !== false) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); if (voice) u.voice = voice; u.rate = .9; u.pitch = .72; u.volume = .9; speechSynthesis.speak(u); } catch {} }
export const LINES = {
  flip: ['Flipping the coin.', 'Here it goes.', 'Coin toss. Try to look calm.', 'Somebody is about to have a bad night.'],
  heads: ['Heads. Everybody gets to know.', 'Heads. Sorry about that.', 'Heads. Well. Here we go.', 'Heads. That one is coming out.'],
  tails: ['Tails. Violence, then.', 'Tails. Settle it like adults. Roughly.', 'Tails. Fight for it.', 'Tails. Nobody hears anything. Yet.'],
  versus: n => pick([`${n[0]} versus ${n[1]}. ${n[2]}.`, `${n[2]}. ${n[0]} and ${n[1]}. Neither of them wanted this.`, `${n[0]}. ${n[1]}. ${n[2]}. Begin whenever.`]),
  grudge: ['They have done this before. It did not go well.', 'Grudge match. Again.'],
  win: n => pick([`${n[0]} wins. ${n[1]} tried.`, `${n[0]} takes it. ${n[1]}, there is always next time. Probably.`, `That is ${n[0]}. ${n[1]} will be thinking about this one.`, `${n[0]} wins. Nobody is surprised. Except ${n[1]}.`]),
  tie: ['A tie. Riveting.', 'Nobody won. Very on brand.'],
  reveal: ['And there it is.', 'Read it. Slowly.', 'Well. That happened.'],
  hush: ['Paying to keep it quiet. Classy.'],
  knife: ['Lights out.'],
  final: n => pick([`That is the night. ${n} wins. Go home.`, `${n} wins the night. Everyone else, reflect.`]),
};
