/* Hulk : 2,6 m, très résistant. Saut géant chargé (maintenir Espace puis relâcher : on franchit des tours), atterrissage qui
   fissure le sol et projette tout, escalade des murs en y plantant les doigts, coups dévastateurs (clic), frappe au sol (1),
   applaudissement (2 : onde de choc qui éteint les feux), soulever et lancer une voiture (3), rage (F). */
import * as THREE from 'three';
import { Hero, GRAV } from './Hero.js';
import { makeBody, mats } from './body.js';
import { V, clamp, damp, dampA } from '../core/util.js';

const t1 = V(), t2 = V();
export class Hulk extends Hero {
  build() {
    const skin = new THREE.MeshPhysicalMaterial({ color: 0x4f8f36, roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color(0x2a4a20), clearcoat: 0.1 });
    const pants = mats.cloth(0x4a2a6a), hairM = mats.cloth(0x14140f);
    const zone = { torso: skin, head: skin, neck: skin, shoulder: skin, arm: skin, fore: skin, hand: skin, hips: pants, thigh: pants, shin: skin, foot: skin };
    const r = makeBody((z) => zone[z], { bulk: 1.55, scale: 1.42 });
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, 1.5), hairM); hair.position.y = 0.12; hair.scale.set(1, 1.05, 1.1); r.head.add(hair);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.04), skin); brow.position.set(0, 0.14, 0.09); r.head.add(brow);
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), skin); m.scale.set(1.2, 0.8, 1); m.position.set(s * 0.1, 0.46, -0.04); r.chest.add(m); } // trapèzes énormes
    // pantalon déchiré : franges
    for (const side of ['L', 'R']) for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 4), pants); const a = i / 6 * Math.PI * 2; f.position.set(Math.cos(a) * 0.06, -0.42, Math.sin(a) * 0.06); f.rotation.x = Math.PI; r['thigh' + side].add(f); }
    return r;
  }
  constructor(G, def) { super(G, def); this.r = 0.75; this.h = 2.6; this.armor = 0.35; this.charge = 0; this.rage = 0; this.cdPound = 0; this.cdClap = 0; this.st = 'ground'; }
  get powers() {
    const c = (t, m) => clamp(1 - t / m, 0, 1);
    return [{ k: 'Espace', name: 'Saut géant (maintenir)', ready: this.ground ? 1 : 0, on: this.charge > 0 }, { k: '1', name: 'Frappe au sol', ready: c(this.cdPound, 4) }, { k: '2', name: 'Applaudissement', ready: c(this.cdClap, 5) }, { k: '3', name: this.held ? 'Lancer (clic)' : 'Soulever une voiture', ready: 1, on: !!this.held }, { k: 'F', name: 'Rage', ready: this.rage > 0 ? 0 : 1, on: this.rage > 0 }];
  }
  onLeave() { if (this.held) this.throwCar(5); }
  hud() { const sp = this.vel.length(); return { speed: sp, speedLines: clamp((sp - 25) / 40, 0, 0.7), status: this.st === 'wall' ? 'Escalade' : this.charge > 0 ? `Saut ${Math.round(this.charge / 1.2 * 100)} %` : this.rage > 0 ? 'Rage' : '', cross: this.G.rig.fp ? 'dot' : '' }; }
  camInfo() { const sp = this.vel.length(); return { dist: 6.5 + clamp(sp / 25, 0, 4), height: 2.6, fovAdd: clamp((sp - 15) * 0.4, 0, 18), shoulder: 0.8, follow: 14 }; }
  eye(out) { return out.copy(this.pos).setY(this.pos.y + 2.45); }
  pow() { return (1 + (this.G.save.heroes.hulk?.up.power || 0) * 0.2) * (this.rage > 0 ? 2 : 1); }
  update(dt, I) {
    const G = this.G; this.t += dt; this.heal(dt * 1.5);
    this.cdPound = Math.max(0, this.cdPound - dt); this.cdClap = Math.max(0, this.cdClap - dt);
    if (this.rage > 0) { this.rage -= dt; this.speedMul = 1.3; this.armor = 0.6; if (Math.random() < 0.3) G.fx.sparks(t1.copy(this.pos).setY(this.pos.y + 1.5), 1, [0.4, 1, 0.3], 3, 0.3, 0.2); if (this.rage <= 0) { this.speedMul = 1; this.armor = 0.35; this.rageCd = 15; } }
    this.rageCd = Math.max(0, (this.rageCd || 0) - dt);
    if (I.hit.special && this.rage <= 0 && !this.rageCd) { this.rage = 8; G.audio.play('smash'); G.hud.bigText('Rage'); G.rig.shake(0.8); }
    if (I.hit.p3) { if (this.held) this.throwCar(55); else if (!this.grabCar(7)) G.hud.toast('Aucune voiture à portée'); }
    if (I.hit.attack) { if (this.held) this.throwCar(55); else this.smash(); }
    if (I.hit.p1 && !this.cdPound && this.ground) this.pound();
    if (I.hit.p2 && !this.cdClap) this.clap();
    this['st_' + this.st](dt, I);
    this.carry();
    if (this.held) { this.rig.armL.rotation.x = -3; this.rig.armR.rotation.x = -3; }
  }
  st_ground(dt, I) {
    const hs = this.walk(dt, I, 11, 21, 30);
    if (I.down.jump && this.ground) this.charge = Math.min(1.2, this.charge + dt); // charge du saut
    if (I.up.jump && this.charge > 0) {
      const k = this.charge / 1.2, f = this.camFwd(t1).setY(0).normalize();
      this.vel.copy(f).multiplyScalar(14 + 46 * k).setY(14 + 30 * k); this.ground = false; this.charge = 0;
      G_dust(this, 14); this.G.audio.play('smash'); this.G.rig.shake(0.4); this.st = 'air'; this.G.world.react?.(this.pos, 4, 15, this);
    }
    this.integrate(dt);
    if (!this.ground && this.st === 'ground') this.st = 'air';
    if (this.wall.b && I.ay > 0 && this.wall.b.tag !== 'tree' && this.wall.b.maxy - this.pos.y > 3) { this.toWall(); return; }
    this.animate(dt, { mode: this.charge > 0 ? 'land' : hs > 0.6 ? 'run' : 'idle', cadence: 1.6 + hs * 0.7 });
  }
  st_air(dt, I) {
    const w = this.wish(I); this.vel.x += w.x * 6 * dt; this.vel.z += w.z * 6 * dt;
    const hs = Math.hypot(this.vel.x, this.vel.z); if (hs > 1) this.yaw = dampA(this.yaw, Math.atan2(this.vel.x, this.vel.z), 4, dt);
    this.integrate(dt, GRAV * 0.85);
    if (this.wall.b && this.wall.b.tag !== 'tree' && this.wall.b.maxy - this.pos.y > 3) { this.toWall(); return; }
    if (this.ground) { this.st = 'ground'; return; }
    this.animate(dt, { mode: 'air' });
  }
  onLand(v) { // atterrissage : fissure, onde, tout vole
    if (v < 14) return; const G = this.G, k = clamp(v / 40, 0.4, 1.6);
    G.fx.ring(this.pos, 10 * k + 4, 0.6, [0.8, 0.75, 0.6]); G_dust(this, 24 * k); G.fx.debris(this.pos, Math.round(18 * k), [0.45, 0.43, 0.4], 12 * k, 0.6);
    G.audio.play('smash'); G.rig.shake(Math.min(1.5, k)); this.landT = 0.5;
    G.combat.hit(t1.copy(this.pos).setY(this.pos.y + 1), 6 * k + 2, 50 * k * this.pow(), V(0, 14 * k, 0), this, 'explosion'); G.world.react?.(this.pos, 7 * k + 2, 25 * k, this);
  }
  toWall() { this.wn = V(this.wall.x, 0, this.wall.z); this.wb = this.wall.b; this.st = 'wall'; this.vel.set(0, 0, 0); this.G.fx.debris(this.pos.clone().setY(this.pos.y + 1.5), 6, [0.5, 0.5, 0.5], 4, 0.3); this.G.audio.play('punch'); }
  st_wall(dt, I) {
    const b = this.wb, n = this.wn, side = t1.set(-n.z, 0, n.x);
    if (I.hit.jump) { this.vel.copy(n).multiplyScalar(16).setY(14); this.st = 'air'; this.yaw = Math.atan2(n.x, n.z); return; }
    const sp = I.down.boost ? 9 : 5.5, camR = t2.set(Math.cos(this.G.camYaw), 0, -Math.sin(this.G.camYaw)), sx = I.ax * Math.sign(camR.dot(side) || 1);
    this.pos.addScaledVector(side, sx * sp * dt); this.pos.y += I.ay * sp * dt;
    if (n.x) this.pos.x = (n.x > 0 ? b.maxx : b.minx) + n.x * this.r; else this.pos.z = (n.z > 0 ? b.maxz : b.minz) + n.z * this.r;
    if (this.pos.y + 1.6 > b.maxy) { this.pos.y = b.maxy + 0.05; this.pos.addScaledVector(n, -1.5); this.st = 'ground'; this.vel.set(0, 3, 0); return; }
    const fl = this.G.world.floor(this.pos.x, this.pos.z, this.pos.y); if (this.pos.y <= fl && I.ay < 0) { this.pos.y = fl; this.st = 'ground'; return; }
    if ((I.ay || I.ax) && Math.random() < 0.15) this.G.fx.debris(t2.copy(this.pos).setY(this.pos.y + 1.8), 2, [0.5, 0.5, 0.5], 3, 0.2);
    this.yaw = Math.atan2(-n.x, -n.z); this.vel.set(0, 0, 0);
    this.animate(dt, { mode: 'crawl', cadence: (I.ay || I.ax) ? 3 : 0.5 });
    this.root.position.addScaledVector(n, -0.2);
  }
  smash() { const G = this.G, n = this.melee(70 * this.pow(), 3.2, 30); G.world.react?.(t1.copy(this.pos).add(t2.set(Math.sin(this.yaw), 1, Math.cos(this.yaw)).multiplyScalar(2.5)), 2.5, 35, this); if (n) G.rig.shake(0.5); }
  pound() { const G = this.G; this.cdPound = 4; this.landT = 0.5; this.onLand(42); G.fx.ring(this.pos, 16, 0.7, [1, 0.8, 0.5]); }
  clap() { // onde en cône devant
    const G = this.G; this.cdClap = 5; G.audio.play('boom', 0.8); G.rig.shake(0.7); this.punchT = 0.001;
    const f = t1.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), at = t2.copy(this.pos).addScaledVector(f, 8).setY(this.pos.y + 1.5);
    G.fx.ring(at, 12, 0.5, [0.9, 0.95, 1]); for (let i = 0; i < 40; i++) G.fx.smoke.emit(at.x, at.y, at.z, f.x * 20 + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 6, f.z * 20 + (Math.random() - 0.5) * 10, 0.8, 1, 4, 0.8, 0.85, 0.9, 0.4, 0, 2);
    G.combat.hit(at, 9, 45 * this.pow(), f.clone().multiplyScalar(30).setY(8), this, 'wind'); G.world.react?.(at, 10, 35, this); G.world.extinguish?.(at, 16, 1);
  }
}
function G_dust(h, n) { h.G.fx.dust(h.pos, n, 8, 3); }
