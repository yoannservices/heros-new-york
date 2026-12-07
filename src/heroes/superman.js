/* Superman : décollage (Espace), vol très rapide (Maj : jusqu'à ~900 km/h, bang), poing en avant en vol, frappe puissante (clic),
   vision laser (1, maintenu), souffle glacé (2, maintenu : éteint les feux, gèle les ennemis), soulever et lancer une voiture (3),
   charge supersonique (F). Cape rouge simulée. */
import * as THREE from 'three';
import { Hero } from './Hero.js';
import { makeBody, mats } from './body.js';
import { Cape } from './cape.js';
import { V, clamp, damp, canvas } from '../core/util.js';

const t1 = V(), t2 = V();
function shieldTex() {
  const c = canvas(128, 128), g = c.getContext('2d'); g.fillStyle = '#d4202a'; g.beginPath(); g.moveTo(64, 120); g.lineTo(6, 44); g.lineTo(30, 10); g.lineTo(98, 10); g.lineTo(122, 44); g.closePath(); g.fill();
  g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(64, 108); g.lineTo(16, 45); g.lineTo(34, 18); g.lineTo(94, 18); g.lineTo(112, 45); g.closePath(); g.fill();
  g.fillStyle = '#d4202a'; g.font = '900 72px Georgia, serif'; g.textAlign = 'center'; g.fillText('S', 64, 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Superman extends Hero {
  build() {
    const blue = mats.suit(0x1f4fb8, { r: 0.45, cc: 0.3 }), red = mats.suit(0xc81e26, { r: 0.5 }), skin = mats.skin(0xe0b090);
    const zone = { torso: blue, head: skin, neck: skin, hips: red, thigh: blue, shin: red, foot: red, shoulder: blue, arm: blue, fore: blue, hand: blue };
    const r = makeBody((z) => zone[z], { bulk: 1.08 });
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, 1.25), mats.cloth(0x111318)); hair.position.y = 0.118; r.head.add(hair);
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.005, 6, 10, 4), mats.cloth(0x111318)); curl.position.set(0.02, 0.19, 0.095); r.head.add(curl);
    const em = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.15), new THREE.MeshStandardMaterial({ map: shieldTex(), transparent: true, roughness: 0.4 })); em.position.set(0, 0.34, 0.147); r.chest.add(em);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 6, 24), mats.metal(0xe0b030)); belt.rotation.x = Math.PI / 2; belt.scale.set(1.25, 0.85, 1); belt.position.y = 0.13; r.hips.add(belt);
    this.eyes = []; for (const s of [-1, 1]) { const e = new THREE.Object3D(); e.position.set(s * 0.035, 0.125, 0.095); r.head.add(e); this.eyes.push(e); }
    return r;
  }
  constructor(G, def) { super(G, def); this.capeObj = new Cape(G, 0xb01a22, { h: 1.35 }); this.flying = false; this.energy = 1; this.cdCharge = 0; this.boomed = false; }
  get powers() {
    return [{ k: '1', name: 'Vision laser', ready: this.energy, on: this.laser }, { k: '2', name: 'Souffle glacé', ready: this.energy, on: this.breath }, { k: '3', name: this.held ? 'Lancer (clic)' : 'Soulever une voiture', ready: 1, on: !!this.held }, { k: 'F', name: 'Charge supersonique', ready: clamp(1 - this.cdCharge / 4, 0, 1) }];
  }
  onEnter() { this.capeObj.show(true); }
  onLeave() { this.capeObj.show(false); if (this.held) this.throwCar(5); }
  hud() { const sp = this.vel.length(); return { energy: this.energy, energyName: 'ÉNERGIE SOLAIRE', speed: sp, speedLines: clamp((sp - 50) / 120, 0, 1), status: this.flying ? (sp > 150 ? 'Supersonique' : sp > 15 ? 'Vol' : 'Stationnaire') : '', cross: this.laser || this.G.rig.fp ? 'dot' : '' }; }
  camInfo() { const sp = this.vel.length(); return { dist: this.flying ? 5.5 + clamp(sp / 50, 0, 4) : 4.4, height: this.flying ? 1.2 : 1.6, fovAdd: clamp((sp - 30) * 0.1, 0, 26), shoulder: 0.5, follow: 15 }; }
  update(dt, I) {
    const G = this.G; this.t += dt; this.heal(dt); this.cdCharge = Math.max(0, this.cdCharge - dt);
    this.laser = I.down.p1 && this.energy > 0.02; this.breath = I.down.p2 && this.energy > 0.02 && !this.laser;
    if (this.laser || this.breath) this.energy = Math.max(0, this.energy - dt * 0.12); else this.energy = Math.min(1, this.energy + dt * 0.1);
    if (I.hit.p3) { if (this.held) this.throwCar(60); else if (!this.grabCar(7)) G.hud.toast('Aucune voiture à portée'); }
    if (I.hit.attack) { if (this.held) this.throwCar(60); else { this.melee(55 * (1 + (G.save.heroes.superman?.up.power || 0) * 0.2), 2.5, 30); G.world.react?.(t1.copy(this.pos).add(t2.set(Math.sin(this.yaw), 1, Math.cos(this.yaw)).multiplyScalar(2)), 2, 30); } }
    if (I.hit.special && !this.cdCharge) { this.cdCharge = 4; this.vel.copy(this.camFwd(t1)).multiplyScalar(160); this.flying = true; this.chargeT = 0.6; G.audio.play('sonic'); }
    if (this.chargeT > 0) { this.chargeT -= dt; G.combat.hit(t1.copy(this.pos).setY(this.pos.y + 1), 3, 80, t2.copy(this.vel).multiplyScalar(0.3), this); G.world.react?.(this.pos, 4, 40, this); }
    let mode;
    if (!this.flying && I.hit.jump) { this.flying = true; this.vel.y = 16; G.audio.play('whoosh'); G.fx.dust(this.pos, 10, 6, 2); G.fx.ring(this.pos, 6, 0.4); }
    if (this.flying) {
      const hs = this.flyStep(dt, I, 60, 250, 1.6), sp = this.vel.length();
      if (sp > 150 && !this.boomed) { this.boomed = true; G.audio.play('sonic'); G.fx.ring(t1.copy(this.pos).setY(this.pos.y + 1), 30, 0.7, [0.8, 0.9, 1]); G.rig.shake(0.6); }
      if (sp < 120) this.boomed = false;
      if (this.ground && !I.down.jump && (sp < 12 || I.down.descend)) { this.flying = false; this.onLand(Math.max(14, sp)); }
      mode = hs > 12 ? 'fly' : 'hover';
      G.audio.loop('speed').set(clamp(sp / 250, 0, 0.6), 0.4 + sp / 150);
    } else { const hs = this.walk(dt, I, 8, 14); this.integrate(dt); mode = this.ground ? (hs > 0.5 ? 'run' : 'idle') : 'air'; if (!this.ground && this.vel.y < -10) this.flying = true; }
    this.carry();
    this.powersFx(dt);
    this.animate(dt, { mode, superman: mode === 'fly', flyK: clamp(this.vel.length() / 30, 0.2, 1), aimR: this.held ? 0 : 0, aimL: 0 });
    if (this.held) { this.rig.armL.rotation.x = -3; this.rig.armR.rotation.x = -3; }
    this.capeObj.update(dt, this.rig.chest, this.vel, this.yaw, this.flying ? 'fly' : 'normal');
  }
  aim(max = 200) { const G = this.G, d = G.cam.getWorldDirection(t1), h = G.world.col.ray(G.cam.position, d, max, true); return h ? V(h.x, h.y, h.z) : V().copy(G.cam.position).addScaledVector(d, max); }
  powersFx(dt) {
    const G = this.G;
    if (this.laser) {
      const to = this.aim(220);
      for (const e of this.eyes) { const from = V().setFromMatrixPosition(e.matrixWorld); G.fx.beam(from, to, 0.05, 0xff2a18, 0.05); }
      G.fx.sparks(to, 5, [1, 0.4, 0.2], 6, 0.3, 0.3); G.fx.fire(to, 0.5);
      G.combat.hit(to, 1.5, 110 * dt, V(), this, 'energy'); G.world.react?.(to, 1.5, 10);
      if (Math.random() < 0.2) G.audio.play('zap', 0.5);
    }
    if (this.breath) { // cône de givre devant la bouche
      const from = V().setFromMatrixPosition(this.rig.head.matrixWorld).add(V(0, 0.05, 0)), d = G.cam.getWorldDirection(t1).clone();
      for (let i = 0; i < 6; i++) G.fx.smoke.emit(from.x, from.y, from.z, d.x * 18 + (Math.random() - 0.5) * 4, d.y * 18 + (Math.random() - 0.5) * 4, d.z * 18 + (Math.random() - 0.5) * 4, 0.9, 0.3, 2.5, 0.8, 0.92, 1, 0.6, 0, 1.2);
      const at = from.clone().addScaledVector(d, 9);
      for (const t of G.combat.near(at, 6)) { t.stun?.(3); t.hurt(15 * dt, d.clone().multiplyScalar(4), this, 'cold', at); }
      G.world.extinguish?.(at, 9, dt * 1.5);
      if (Math.random() < 0.1) G.audio.play('whoosh', 0.4);
    }
  }
}
