// One control scheme for touch, mouse + keyboard and controllers
import { TOUCH, In, TIPS, kind, pad as findPad, pointer } from './input.js';
export { TOUCH };
import { aff } from './throwables.js';
const hud = document.getElementById('hud');
export class Controls {
  // mode: 'shoot' | 'race' | 'knife'
  constructor(mode, o = {}) {
    this.mode = mode; this.keys = {}; this.mx = this.my = 0; this.lx = this.ly = 0; this.fire = false; this.press = false; this.alt = false; this.flip = false; this.off = []; this.els = []; this.sx = this.sy = 0; this.tfire = this.talt = this.mfire = false; this.touched = TOUCH; this.gunm = !!o.gun; this.adsOn = false; this.act = {};
    const on = (t, e, f, op) => { t.addEventListener(e, f, op); this.off.push(() => t.removeEventListener(e, f, op)); };
    on(window, 'keydown', e => { if (e.target.matches && e.target.matches('input,textarea')) return; if (!this.keys[e.code]) { if (e.code === 'Space' && mode !== 'shoot') this.press = true; if (e.code === 'KeyR') this.act.reload = true; if (/^(KeyQ|Digit[12])$/.test(e.code)) this.act.swap = true; if (e.code === 'KeyC') this.act.slide = true; } this.keys[e.code] = true; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); });
    on(window, 'keyup', e => { this.keys[e.code] = false; }); on(window, 'blur', () => { this.keys = {}; this.mfire = false; });
    this.o = o; const add = this.add = (c, t = '') => { const d = document.createElement('div'); d.className = c; d.textContent = t; hud.append(d); this.els.push(d); return d; };
    if (TOUCH) hud.classList.add('touch'); this.on = on; this.tipK = o.tip || mode; this.tipEl = add('hnote ctip'); this.tipEl.addEventListener('pointerdown', () => this.tipEl.remove()); this.tip(); this.tipT = setTimeout(() => this.tipEl.remove(), TOUCH ? 6500 : 11000); if (mode !== 'knife') this.tipEl.remove(); // the loading screen already shows the controls; the secret round has no loading screen
    on(window, 'mousedown', e => { if (this.cur && e.button === 0 && !e.target.closest('button,.gob')) { this.curDown = performance.now(); this.mfire = true; this.press = true; } }); on(window, 'mouseup', () => { if (this.cur) { if (mode === 'race' && performance.now() - this.curDown < 260) this.curBoost = performance.now() + 120; this.curDown = 0; this.mfire = false; } });
    if (mode === 'race') {
      if (TOUCH) { const hold = (el, k) => { const set = v => e => { e.preventDefault(); this[k] = v; if (v && el.setPointerCapture) try { el.setPointerCapture(e.pointerId); } catch {} }; on(el, 'pointerdown', set(true)); for (const n of ['pointerup', 'pointercancel']) on(el, n, set(false)); }; hold(add('tb l', '◀'), 'tl'); hold(add('tb r', '▶'), 'tr'); hold(add('tb', 'DRIFT'), 'talt'); hold(add('tb b', 'BOOST'), 'tboost'); hold(add('tb rv', 'REV'), 'trev'); }
      return;
    }
    const pad = this.pad = add('pad');
    if (TOUCH) {
      const st = add('stick'); st.innerHTML = '<i></i>'; if (o.still) st.style.display = 'none'; const nub = st.firstChild, rest = () => { st.style.left = '22px'; st.style.bottom = '40px'; st.style.top = ''; nub.style.transform = ''; }; rest();
      let mid = null, lid = null, ox, oy, px, py;
      on(pad, 'pointerdown', e => { e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch {} if (!o.still && e.clientX < innerWidth * .45 && mid === null) { mid = e.pointerId; ox = e.clientX; oy = e.clientY; st.style.left = ox - 62 + 'px'; st.style.top = oy - 62 + 'px'; st.style.bottom = 'auto'; } else if (lid === null) { lid = e.pointerId; px = e.clientX; py = e.clientY; } });
      on(pad, 'pointermove', e => { if (e.pointerId === mid) { let dx = (e.clientX - ox) / 48, dy = (e.clientY - oy) / 48; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } this.sx = dx; this.sy = dy; nub.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; } else if (e.pointerId === lid) { this.lx += (e.clientX - px) * .0062; this.ly += (e.clientY - py) * .005; px = e.clientX; py = e.clientY; } });
      const up = e => { if (e.pointerId === mid) { mid = null; this.sx = this.sy = 0; rest(); } if (e.pointerId === lid) lid = null; }; on(pad, 'pointerup', up); on(pad, 'pointercancel', up);
      const b = add('tb', mode === 'knife' ? 'STAB' : 'FIRE'); this.fireBtn = b;
      on(b, 'pointerdown', e => { e.preventDefault(); this.tfire = true; this.press = true; try { b.setPointerCapture(e.pointerId); } catch {} lid = lid ?? e.pointerId; px = e.clientX; py = e.clientY; });
      on(b, 'pointermove', e => { if (e.pointerId === lid) { this.lx += (e.clientX - px) * .0062; this.ly += (e.clientY - py) * .005; px = e.clientX; py = e.clientY; } });
      for (const n of ['pointerup', 'pointercancel']) on(b, n, e => { this.tfire = false; if (e.pointerId === lid) lid = null; });
      if (o.gun) { const tap = (c, t, k) => { const x = add('tb s ' + c, t); on(x, 'pointerdown', e => { e.preventDefault(); if (k === 'ads') { this.aimB = x; this.adsOn = !this.adsOn; x.classList.toggle('on', this.adsOn); } else this.act[k] = true; }); return x; }; tap('g1', 'AIM', 'ads'); tap('g2', 'SLIDE', 'slide'); tap('g3', 'LOAD', 'reload'); tap('g4', 'SWAP', 'swap'); hud.classList.add('gunpad'); }
      if (o.jump) { const j = add('tb b', 'JUMP'); on(j, 'pointerdown', e => { e.preventDefault(); this.talt = true; }); for (const n of ['pointerup', 'pointercancel']) on(j, n, () => { this.talt = false; }); }
    } else {
      // Mouse lock: the first click anywhere on the game (even on a rules card or tip) or the first movement key grabs the mouse.
      // Chrome refuses a lock for about a second after one ends, so a refused lock quietly retries on the next input.
      const lock = () => { if (pointer() || o.still || document.pointerLockElement === pad) return; In.pad = false; this.usingPad = false; try { pad.focus && pad.focus({ preventScroll: true }); const p = pad.requestPointerLock({ unadjustedMovement: false }); if (p && p.catch) p.catch(() => {}); } catch {} }; let drag = false;
      const ui = t => t && t.closest && t.closest('button,a,input,select,textarea,.sabbox,.menu,.modal,.dlg,[data-ui]');
      on(window, 'mousedown', e => { if (pointer() || ui(e.target)) return; const was = document.pointerLockElement === pad; if (!o.still && !was) { lock(); drag = true; } if (e.target !== pad && !was) return; if (e.button === 0) { this.mfire = true; this.press = true; } if (e.button === 2) this.mads = true; }, true);
      on(window, 'keydown', e => { if (!e.repeat && /^(Key[WASD]|Space|Arrow)/.test(e.code) && !ui(document.activeElement)) lock(); });
      this.relock = lock; lock(); if (window.pnDesktop && pnDesktop.lockMouse && !o.still) setTimeout(() => pnDesktop.lockMouse(), 50);
      on(window, 'mouseup', e => { if (e.button === 2) this.mads = false; else { this.mfire = false; drag = false; } }); on(window, 'wheel', () => { if (o.gun && performance.now() - (this.whl || 0) > 350) { this.whl = performance.now(); this.act.swap = true; } }, { passive: true }); on(pad, 'contextmenu', e => e.preventDefault());
      // the first reading right after the mouse locks can be a huge fake jump: skip it
      let fresh = false; on(document, 'pointerlockchange', () => { fresh = document.pointerLockElement === pad; });
      on(window, 'mousemove', e => { if (fresh && document.pointerLockElement === pad) { fresh = false; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 60) return; } if (document.pointerLockElement === pad || drag || (o.still && !pointer())) { if (this.usingPad && Math.abs(e.movementX) > 4) this.usingPad = false; const c = v => Math.max(-250, Math.min(250, v)); this.lx += c(e.movementX) * .0023; this.ly += c(e.movementY) * .0023; } });
      this.off.push(() => { if (document.pointerLockElement === pad) document.exitPointerLock(); });
    }
  }
  get locked() { return this.o.still || pointer() || TOUCH || this.usingPad || document.pointerLockElement === this.pad; }
  tip() { const t = TIPS[this.tipK] || TIPS.shoot, k = kind(); if (k !== this.tipN) { this.tipN = k; this.tipEl.textContent = t[k] || t.mouse; } }
  // console browsers that only give us a mouse pointer: where the pointer sits steers the view, and one toggle walks
  point(dt) {
    const on = pointer(); if (on) this.usingPad = false; if (on !== !!this.cur) { this.cur = on; hud.classList.toggle('cursor', on); if (on && !this.go && this.mode !== 'race' && !this.o.still) { const mk = (c, t, f) => { const b = this.add('gob ' + c, t); this.on(b, 'mousedown', e => { e.stopPropagation(); e.preventDefault(); f(b); }); return b; }; this.go = [mk('a', 'GO', b => { this.walk = !this.walk; b.classList.toggle('on', this.walk); b.textContent = this.walk ? 'STOP' : 'GO'; })]; if (this.gunm) this.go.push(mk('b', 'SWAP', () => { this.act.swap = true; }), mk('c', 'LOAD', () => { this.act.reload = true; })); } if (this.go) this.go.forEach(b => { b.style.display = on ? '' : 'none'; }); if (!on) this.walk = false; }
    if (!on) return; const nx = In.x / innerWidth * 2 - 1, ny = In.y / innerHeight * 2 - 1, z = (v, d) => { const a = Math.abs(v); return a < d ? 0 : Math.sign(v) * ((a - d) / (1 - d)) ** 1.6; }; this.cx = nx; this.cy = ny; this.curT = this.go && this.go.some(b => b.matches(':hover')); if (this.mode === 'race') { this.csx = Math.max(-1, Math.min(1, z(nx, .06) * 2.2)); return; } if (this.curT) return; this.lx += z(nx, .12) * dt * 3.1; this.ly += z(ny, .2) * dt * 1.5;
  }
  // Stop aiming. A new life starts from the hip: the AIM button switches off, and a held aim button has to be let go first.
  unaim(all) { if (this.adsOn) { this.adsOn = false; this.aimB && this.aimB.classList.remove('on'); } if (all && (this.pads || this.mads)) this.aimWait = true; }
  poll(dt) {
    this.tip(); this.point(dt);
    const k = this.keys, f = this.flip ? -1 : 1; let x = (k.KeyD || k.ArrowRight || this.tr ? 1 : 0) - (k.KeyA || k.ArrowLeft || this.tl ? 1 : 0) + this.sx + (this.cur && this.mode === 'race' ? this.csx || 0 : 0), y = (k.KeyS || k.ArrowDown || this.trev ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + this.sy - (this.cur && this.walk ? 1 : 0), fire = this.mfire || this.tfire || (this.mode === 'shoot' && k.KeyF), alt = k.Space || this.talt || (this.cur && this.mode === 'race' && this.curDown && performance.now() - this.curDown > 260);
    const gp = findPad();
    if (gp) { const dz = v => Math.abs(v || 0) < .16 ? 0 : v, b = i => gp.buttons[i] && gp.buttons[i].pressed, a = gp.axes; if (dz(a[0]) || dz(a[1]) || dz(a[2]) || dz(a[3]) || gp.buttons.some(q => q.pressed)) this.usingPad = true; x += dz(a[0]) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0); y += dz(a[1]); const sq = v => v * Math.abs(v); const ls = In.look * (b(6) && this.gunm ? .55 : 1); this.lx += sq(dz(a[2])) * dt * 3.6 * ls; this.ly += sq(dz(a[3])) * dt * 2.4 * ls; const gf = b(7) || b(5) || (b(2) && !this.gunm) || (b(0) && !this.gunm && this.mode !== 'race'); if (gf && !this.gf) this.press = true; this.gf = gf; fire = fire || gf; alt = alt || b(0); const ed = (i, k) => { const v = b(i); if (v && !(this.gb = this.gb || {})[i]) this.act[k] = true; (this.gb = this.gb || {})[i] = v; }; ed(2, 'reload'); ed(3, 'swap'); ed(1, 'slide'); this.pads = b(6); this.padrun = b(10); } if (!this.pads && !this.mads) this.aimWait = false; const sp = this.adsOn || (!this.aimWait && (this.pads || this.mads)) || false;
    const l = Math.max(1, Math.hypot(x, y)), A = aff(), sl = A.stun ? 0 : A.slow; this.mx = x / l * f * sl; this.my = y / l * f * sl; this.fire = !!fire && !A.stun; this.alt = !!alt && !A.stun; if (A.stun) { this.press = false; this.lx *= .15; this.ly *= .15; } const tl = TOUCH ? In.look : 1, r = { lx: this.lx * f * tl, ly: this.ly * f * tl * (In.inv ? -1 : 1), press: this.press, ads: sp, act: this.act }; this.act = {}; this.run = !!(k.ShiftLeft || k.ShiftRight || this.padrun || (TOUCH && Math.hypot(this.sx, this.sy) > .93 && this.sy < -.5)); this.lx = this.ly = 0; this.press = false; return r;
  }
  get assist() { return TOUCH || this.usingPad || this.cur; }
  get boosting() { return !!(this.cur && this.curBoost > performance.now()); }
  dispose() { clearTimeout(this.tipT); hud.classList.remove('cursor'); this.off.forEach(f => f()); this.els.forEach(e => e.remove()); hud.classList.remove('touch', 'gunpad'); }
}
