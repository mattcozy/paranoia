let ac, master, muted = false;
try { muted = localStorage.getItem('pn_mute') === '1'; } catch {}
export const isMuted = () => muted;
export function setMuted(v) { muted = v; if (master) master.gain.value = v ? 0 : .5; try { localStorage.setItem('pn_mute', v ? '1' : '0'); } catch {} }
export const context = () => ac;
// Phones: iPhones mute web audio when the ring/silent switch is on unless the page is marked as media playback,
// so we set the audio session to playback and keep a silent looping <audio> element running. Both iPhone and Android
// only allow audio to start from a tap (touchend/click), and iPhones pause it when you lock or switch apps.
let keep;
const SILENT = 'data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAGAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
export function unlock() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination);
    // a one-sample silent buffer played inside the tap wakes up older iPhones
    try { const b = ac.createBuffer(1, 1, 22050), src = ac.createBufferSource(); src.buffer = b; src.connect(ac.destination); src.start(0); } catch {} }
  if (!keep) { try { keep = new Audio(SILENT); keep.loop = true; keep.setAttribute('playsinline', ''); keep.volume = 0.01; } catch {} }
  if (keep && keep.paused) keep.play().catch(() => {});
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && ac.state !== 'running') ac.resume().catch(() => {}); });
function tone(f, d, o = {}) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime + (o.at || 0), g = ac.createGain(), s = ac.createOscillator();
  s.type = o.type || 'square'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.v || .2, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(g); g.connect(master); s.start(t); s.stop(t + d + .02);
}
let nb;
function noise(d, o = {}) {
  if (!ac || ac.state !== 'running') return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f || 2500, t); f.frequency.exponentialRampToValueAtTime(o.ft || 200, t + d);
  g.gain.setValueAtTime(o.v || .5, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * .5); s.stop(t + d + .02);
}
let rev; function verb() { if (!ac) return null; if (!rev || rev.context !== (ac.real || ac)) { const n = ac.sampleRate * 1.3 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; } rev = ac.createConvolver(); rev.buffer = b; const g = ac.createGain(); g.gain.value = .35; rev.connect(g); g.connect(master); } return rev; }
function blast(d, v, o) { if (!ac || ac.state !== 'running') return; const m = master, g = ac.createGain(); g.gain.value = 1; g.connect(m); const rv = verb(); if (rv) g.connect(rv); master = g; noise(.018, { v: v * .9, type: 'highpass', f: o.c || 2600, ft: 1800 }); noise(d, { v, f: o.f, ft: o.ft || 140 }); tone(o.t || 130, d * .7, { to: 38, v: v * .7, type: 'triangle' }); master = m; }
// Gunfire in layers: a sharp crack, a filtered body, a low punch, and a gun-specific mechanical tail.
const GUN = {
  rifle: { c: [.5, 7000], b: [.18, 3400, 260, .55], p: [120, 40, .5, .16], tail: g => { clk(.03, 2600, .12, .07); } },
  smg: { c: [.35, 8000], b: [.1, 4200, 500, .4], p: [170, 70, .3, .09], tail: g => { clk(.02, 3400, .08, .05); } },
  quiet: { c: [.12, 5200], b: [.09, 1400, 300, .3], p: [240, 120, .14, .06], tail: g => { clk(.025, 2200, .14, .045); clk(.02, 3600, .08, .08); } },
  shotgun: { c: [.7, 6000], b: [.42, 2600, 120, .9], p: [80, 30, .85, .3], tail: g => { clk(.04, 1500, .2, .32); clk(.035, 1900, .16, .4); } },
  sniper: { c: [.85, 9000], b: [.6, 4800, 140, .95], p: [70, 28, .9, .45], tail: g => { clk(.05, 1200, .22, .55); clk(.04, 1700, .2, .72); clk(.04, 2100, .16, .82); } },
  thump: { c: [.2, 1800], b: [.22, 900, 120, .6], p: [95, 40, .6, .22], tail: g => { clk(.05, 900, .2, .3); } },
  pistol: { c: [.45, 7600], b: [.16, 3800, 300, .5], p: [150, 55, .45, .14], tail: g => { clk(.025, 3000, .1, .06); } } };
function clk(d, f, v, at) { noise(d, { type: 'bandpass', f, ft: f * .8, v, at }); tone(f * .22, d, { v: v * .4, type: 'square', at }); }
function fire(k, v) { if (!ac || ac.state !== 'running') return; const q = GUN[k] || GUN.rifle, m = master, g = ac.createGain(); g.gain.value = v; g.connect(m); const rv = verb(); if (rv && k !== 'quiet') { const s2 = ac.createGain(); s2.gain.value = k === 'sniper' || k === 'shotgun' ? 1.4 : .9; g.connect(s2); s2.connect(rv); } master = g;
  noise(.012, { type: 'highpass', f: q.c[1], ft: q.c[1] * .7, v: q.c[0] }); noise(q.b[0], { f: q.b[1], ft: q.b[2], v: q.b[3] }); tone(q.p[0], q.p[3], { to: q.p[1], v: q.p[2], type: 'sine' }); tone(q.p[0] * 1.5, q.p[3] * .6, { to: q.p[1] * 1.5, v: q.p[2] * .35, type: 'triangle' }); q.tail(); master = m; }
const SH = { rifle: [.2, .6, { f: 5200, t: 150 }], smg: [.13, .48, { f: 6200, t: 190, c: 3200 }], shotgun: [.42, .95, { f: 3600, t: 95, ft: 90 }], sniper: [.62, 1, { f: 6800, t: 85, ft: 80 }], thump: [.2, .7, { f: 900, t: 80 }], quiet: [.09, .22, { f: 1500, t: 260, c: 900 }], pistol: [.18, .6, { f: 5600, t: 170 }] };
export const snd = {
  shot(k, v = 1) { if (GUN[k]) return fire(k, v); const q = SH[k] || SH.rifle; blast(q[0], q[1] * v, q[2]); }, boom(v = 1) { blast(1.1, 1 * v, { f: 2200, ft: 45, t: 62 }); }, clack(v = .3, f = 2400) { noise(.03, { type: 'bandpass', f, ft: f * .7, v }); tone(f * .25, .03, { v: v * .3, type: 'square' }); }, mark(h) { tone(h ? 2100 : 1500, .045, { v: .16, type: 'triangle' }); if (h) tone(2900, .05, { v: .12, at: .04, type: 'triangle' }); }, wade(v) { noise(.16, { type: 'bandpass', f: 900, ft: 380, v }); noise(.09, { type: 'highpass', f: 3200, ft: 2000, v: v * .25, at: .05 }); }, thunder(v = 1) { blast(2.4, .55 * v, { f: 420, ft: 40, t: 46, c: 900 }); }, snarl(v = .12) { tone(95 + Math.random() * 50, .7, { to: 52, type: 'sawtooth', v }); tone(140 + Math.random() * 60, .5, { to: 70, type: 'square', v: v * .4, at: .06 }); }, motor(k, r, b) { const f = [52, 74, 46, 92, 38, 84, 60, 70][k] * (1 + r * 1.5) * (b ? 1.25 : 1); tone(f, .13, { type: 'sawtooth', v: .045 + r * .03 }); tone(f * 1.5, .12, { type: 'square', v: .012 + r * .012 }); }, cash() { [880, 1174, 1568].forEach((f, i) => tone(f, .12, { at: i * .06, v: .12, type: 'triangle' })); },
  tap() { tone(420, .05, { v: .1 }); }, ok() { tone(520, .08, { v: .14 }); tone(780, .12, { at: .07, v: .14 }); }, bad() { tone(180, .3, { to: 70, type: 'sawtooth', v: .2 }); },
  coin() { tone(2400, .25, { v: .16, type: 'triangle' }); tone(3200, .3, { v: .08, type: 'triangle', at: .02 }); let t = .05; for (let i = 0; t < 4.9; i++) { const k = t / 4.9; noise(.05, { type: 'bandpass', f: 220 + k * 120, ft: 160, v: .05 + k * .16, at: t }); t += .12 - k * .08; } tone(55, 1.2, { at: 1.4, v: .12, type: 'sine', to: 50 }); for (const [a, v] of [[3.1, .16], [3.35, .1], [3.52, .07]]) { tone(2600, .18, { at: a, v, type: 'triangle' }); tone(3500, .2, { at: a + .01, v: v * .5, type: 'triangle' }); } for (let i = 0; i < 8; i++) tone(2000 - i * 60, .05, { at: 3.7 + i * (.15 - i * .012), v: .05, type: 'triangle' }); },
  reveal(good) { noise(.5, { f: 1600, ft: 80, v: .5 }); tone(good ? 65 : 49, 1.4, { type: 'sawtooth', v: .22, to: good ? 62 : 46 }); tone(good ? 98 : 73, 1.2, { type: 'square', v: .07 }); },
  sting() { tone(98, 1.1, { type: 'sawtooth', v: .25, to: 92 }); tone(104, 1.1, { type: 'sawtooth', v: .2, to: 98 }); tone(147, 1, { type: 'square', v: .08, to: 139 }); },
  win() { [392, 494, 587, 784].forEach((f, i) => tone(f, .22, { at: i * .1, v: .15 })); },
  gun(v = 1) { noise(.22, { v: .7 * v, f: 5200, ft: 180 }); tone(150, .16, { to: 45, v: .4 * v, type: 'triangle' }); }, rifle(v = 1) { noise(.07, { v: .35 * v, f: 4200, ft: 600 }); tone(210, .05, { to: 80, v: .18 * v }); },
  // Bitter Pill sounds
  thump(v = .5) { tone(70, .22, { to: 38, v, type: 'sine' }); noise(.08, { f: 300, ft: 80, v: v * .6 }); },
  drag() { noise(1.4, { type: 'bandpass', f: 380, ft: 260, v: .16 }); for (let i = 0; i < 4; i++) noise(.12, { f: 200, ft: 90, v: .2, at: .3 * i }); },
  breathe() { for (let i = 0; i < 3; i++) { noise(.45, { type: 'bandpass', f: 900, ft: 500, v: .1, at: i * .9 }); noise(.5, { type: 'bandpass', f: 600, ft: 900, v: .08, at: i * .9 + .45 }); } },
  boot() { tone(55, 1.2, { to: 40, v: .5, type: 'sine' }); noise(.5, { f: 120, ft: 60, v: .4 }); tone(880, .3, { to: 1760, v: .08, type: 'sawtooth', at: .1 }); },
  heart(v = .4) { tone(60, .12, { to: 40, v, type: 'sine' }); tone(55, .12, { to: 38, v: v * .8, type: 'sine', at: .22 }); },
  gulp() { tone(320, .14, { to: 140, v: .22, type: 'sine' }); tone(180, .1, { to: 90, v: .18, type: 'sine', at: .12 }); },
  cough() { for (let i = 0; i < 3; i++) noise(.16, { type: 'bandpass', f: 700, ft: 300, v: .3, at: i * .28 }); },
  burn() { noise(.25, { f: 180, ft: 90, v: .35 }); noise(1.6, { type: 'bandpass', f: 500, ft: 2600, v: .22 }); for (let i = 0; i < 7; i++) noise(.04, { type: 'highpass', f: 3000, ft: 2000, v: .12, at: .2 + Math.random() * 1.2 }); },
  bell() { tone(880, .5, { v: .3 }); tone(1320, .5, { v: .2 }); }, horn() { for (const a of [0, .22, .44]) { tone(466, a > .4 ? .7 : .17, { at: a, type: 'sawtooth', v: .28 }); tone(587, a > .4 ? .7 : .17, { at: a, type: 'sawtooth', v: .22 }); } },
  hurt() { tone(220, .18, { to: 90, v: .3, type: 'sawtooth' }); }, groan() { tone(80 + Math.random() * 40, .5, { to: 55, type: 'sawtooth', v: .1 }); }, beat(v) { tone(58, .12, { type: 'sine', v }); tone(52, .14, { type: 'sine', v: v * .8, at: .17 }); },
  step(v) { noise(.05, { f: 500, ft: 120, v }); }, stab() { noise(.12, { type: 'highpass', f: 3000, ft: 6000, v: .4 }); tone(90, .3, { to: 40, v: .5, type: 'sine' }); }, skid() { noise(.12, { type: 'bandpass', f: 1500, ft: 1100, v: .1 }); }, tick() { tone(700, .05, { v: .1 }); },
};
