// Goofy floppy ragdolls. Each screen runs its own (nothing is synced): the body gets launched, tumbles,
// bounces, flails, then flops flat and wobbles. Explosions can launch a body again.
import { T, Q } from './gfx.js';
const UP = new T.Vector3(0, 1, 0), TMP = new T.Vector3(), TMQ = new T.Quaternion(), E = new T.Euler(), HALF = .9;
const rn = (a = 1) => (Math.random() * 2 - 1) * a;
const LIMBS = ['armL', 'armR', 'legL', 'legR', 'head', 'torso'];

export class Ragdoll {
  constructor(c, boxes = [], base = 0) { this.c = c; this.boxes = boxes; this.base = base; this.on = false; this.lite = !!Q.lite; }
  // pos: feet position. yaw: facing. dir: push direction (x,z). power: how hard (1 normal, 2 shotgun, 3 explosion)
  start(pos, yaw, dir = { x: 0, z: 0 }, power = 1, lift = 1) {
    const c = this.c; this.on = true; this.t = 0; this.rest = 0; this.bounces = 0;
    this.q = new T.Quaternion().setFromEuler(new T.Euler(0, yaw, 0, 'YXZ'));
    this.p = new T.Vector3(pos.x, (pos.y || 0) + HALF, pos.z);
    const L = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / L, dz = dir.z / L, s = 1.8 + power * 1.3;
    this.v = new T.Vector3(dx * s + rn(.6), (2.4 + power * 1.1 + Math.random()) * lift, dz * s + rn(.6));
    // spin: mostly tumbling backward away from the hit, plus some cartwheel
    this.w = new T.Vector3(dz * (5 + power * 3) + rn(3), rn(4), -dx * (5 + power * 3) + rn(3));
    this.L = {}; for (const k of LIMBS) { const o = c[k]; if (!o) continue; this.L[k] = { x: o.rotation.x, z: o.rotation.z, vx: rn(14), vz: rn(14), tx: 0, tz: 0, nt: 0 }; }
    this.flatSide = Math.random() < .5 ? 1 : -1;
  }
  kick(x, y, z, r = 4, power = 3) { if (!this.on) return; const d = TMP.set(this.p.x - x, 0, this.p.z - z), dist = d.length(); if (dist > r) return; const f = (1 - dist / r) * power; d.normalize(); this.v.x += d.x * f * 3.2; this.v.z += d.z * f * 3.2; this.v.y += 3 + f * 2.5; this.w.x += rn(10) * f; this.w.z += rn(10) * f; this.rest = 0; for (const k in this.L) { this.L[k].vx += rn(20); this.L[k].vz += rn(20); } }
  inBox(x, z, y) { for (const b of this.boxes) if (b.h > y + .45 && x > b.x - b.w / 2 - .25 && x < b.x + b.w / 2 + .25 && z > b.z - b.d / 2 - .25 && z < b.z + b.d / 2 + .25) return b; return null; }
  floor(x, z, y) { let f = this.base; for (const b of this.boxes) if (b.h <= y + .3 && b.h > f && x > b.x - b.w / 2 - .2 && x < b.x + b.w / 2 + .2 && z > b.z - b.d / 2 - .2 && z < b.z + b.d / 2 + .2) f = b.h; return f; }
  stop() { this.on = false; const c = this.c; for (const k of LIMBS) if (c[k]) c[k].rotation.set(0, 0, 0); }
  update(dt) {
    if (!this.on) return false; dt = Math.min(dt, .05); this.t += dt; const c = this.c, ox = this.p.x, oz = this.p.z;
    // body: gravity, air drag, spin
    this.v.y -= 15 * dt; this.p.addScaledVector(this.v, dt);
    // walls: a body that hits a box side bounces off it instead of passing through
    const hit = this.inBox(this.p.x, this.p.z, this.p.y - .5); if (hit) { const inX = this.inBox(ox, this.p.z, this.p.y - .5), inZ = this.inBox(this.p.x, oz, this.p.y - .5); if (!inX || inX !== hit) { this.p.x = ox; this.v.x *= -.4; } if (!inZ || inZ !== hit) { this.p.z = oz; this.v.z *= -.4; } if (this.inBox(this.p.x, this.p.z, this.p.y - .5)) { this.p.x = ox; this.p.z = oz; } this.w.multiplyScalar(.7); }
    const g = this.floor(this.p.x, this.p.z, this.p.y);
    const wl = this.w.length(); if (wl > 1e-4) { TMQ.setFromAxisAngle(TMP.copy(this.w).divideScalar(wl), wl * dt); this.q.premultiply(TMQ); }
    // ground: test head and feet ends of the body; bounce and trade linear speed for spin damping
    const up = TMP.copy(UP).applyQuaternion(this.q), lo = Math.min(-up.y, up.y) * HALF, bottom = this.p.y + lo - .14;
    if (bottom < g) { this.p.y += g - bottom; if (this.v.y < -1.5 && this.bounces < (this.lite ? 1 : 3)) { this.v.y *= -.42; this.bounces++; for (const k in this.L) { this.L[k].vx += rn(18); this.L[k].vz += rn(18); } } else this.v.y = Math.max(0, this.v.y); const fr = Math.exp(-dt * 6); this.v.x *= fr; this.v.z *= fr; this.w.multiplyScalar(Math.exp(-dt * 5)); this.grounded = 1; } else this.grounded = 0;
    // once it slows down, ease it flat on its back or front, keeping its heading
    if (this.grounded && this.v.lengthSq() < 1.2) { this.rest = Math.min(1, this.rest + dt * (this.lite ? 2.4 : 1.4)); E.setFromQuaternion(this.q, 'YXZ'); const flat = TMQ.setFromEuler(new T.Euler(this.flatSide * Math.PI / 2, E.y, 0, 'YXZ')); this.q.slerp(flat, Math.min(1, dt * 5 * this.rest)); this.w.multiplyScalar(Math.exp(-dt * 8)); this.p.y += (g + .16 - this.p.y) * Math.min(1, dt * 6 * this.rest); }
    // limbs: flail on springs toward new random targets in the air, then splay out and wobble on the ground
    for (const k in this.L) { const l = this.L[k], o = c[k]; if (!o) continue; l.nt -= dt;
      if (l.nt <= 0) { l.nt = .12 + Math.random() * .25; const arm = k[0] === 'a', leg = k[0] === 'l'; if (this.rest > .3) { l.tx = arm ? -2.9 + rn(.3) : leg ? (k === 'legL' ? -.25 : .15) : k === 'head' ? rn(.4) : 0; l.tz = arm ? (k === 'armL' ? 1 : -1) * (.6 + Math.random() * .6) : leg ? (k === 'legL' ? .35 : -.35) : rn(.2); } else { l.tx = arm ? rn(3.1) - 1.2 : leg ? rn(1.6) - .3 : rn(.8); l.tz = arm ? rn(1.8) : leg ? rn(.6) : rn(.5); } }
      const kS = this.rest > .3 ? 60 : 90, kD = this.rest > .3 ? 7 : 5; l.vx += ((l.tx - l.x) * kS - l.vx * kD) * dt; l.vz += ((l.tz - l.z) * kS - l.vz * kD) * dt; l.x += l.vx * dt; l.z += l.vz * dt; o.rotation.set(l.x, 0, l.z); }
    c.root.quaternion.copy(this.q); const off = TMP.set(0, -HALF, 0).applyQuaternion(this.q); c.root.position.copy(this.p).add(off);
    return true;
  }
}
// Power by weapon: shotguns and launchers send bodies further.
export const POW = { shotgun: 2.4, thump: 3, sniper: 2, rifle: 1.2, smg: 1, quiet: 1, pistol: 1 };
