/* Doctor Strange : lévitation grâce à la cape (Espace : s'élever, vol lent et précis), rayons mystiques (clic),
   portail (1 : ouvre un anneau d'étincelles vers le point visé, jusqu'à 400 m, et le traverse), bouclier de mandala
   (2 maintenu : bloque et renvoie les tirs), liens de Cyttorak (3 : ligote les ennemis visés), Œil d'Agamotto (F : retour
   5 secondes en arrière, santé rendue). */
import * as THREE from 'three';
import { Hero } from './Hero.js';
import { makeBody, mats } from './body.js';
import { Cape } from './cape.js';
import { V, clamp, canvas } from '../core/util.js';

const t1 = V(), t2 = V();
function mandalaTex() {
  const c = canvas(256, 256), g = c.getContext('2d'); g.translate(128, 128); g.strokeStyle = '#ffb347'; g.shadowColor = '#ff8a20'; g.shadowBlur = 10;
  for (const r of [120, 100, 70, 40]) { g.lineWidth = r === 120 ? 5 : 3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(40, 0); g.lineTo(100, 0); g.stroke(); g.beginPath(); g.moveTo(70, -20); g.lineTo(100, 0); g.lineTo(70, 20); g.stroke(); }
  for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.strokeRect(-60, -60, 120, 120); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Strange extends Hero {
  build() {
    const tunic = mats.suit(0x1b2a5a, { r: 0.7 }), cloth = mats.cloth(0x3a2a20), skin = mats.skin(0xe0b090), gold = mats.metal(0xc9a03a);
    const zone = { torso: tunic, shoulder: tunic, arm: tunic, fore: cloth, hand: skin, head: skin, neck: skin, hips: mats.cloth(0x14141a), thigh: mats.cloth(0x14141a), shin: mats.cloth(0x2a1c14), foot: mats.cloth(0x2a1c14) };
    const r = makeBody((z) => zone[z]);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, 1.3), mats.cloth(0x222020)); hair.position.y = 0.115; r.head.add(hair);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), mats.cloth(0xb0a8a0)); w.position.set(s * 0.09, 0.12, 0.05); r.head.add(w); } // tempes grises
    const goatee = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.02), mats.cloth(0x222020)); goatee.position.set(0, 0.02, 0.098); r.head.add(goatee);
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 16), gold); eye.position.set(0, 0.36, 0.14); r.chest.add(eye); // amulette
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), mats.glow(0x30ff70, 2)); gem.position.copy(eye.position); r.chest.add(gem);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 24), mats.cloth(0x8a6a3a)); sash.rotation.x = Math.PI / 2; sash.scale.set(1.25, 0.85, 1); sash.position.y = 0.15; r.hips.add(sash);
    // col haut de la cape
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.16, 16, 1, true, Math.PI * 0.6, Math.PI * 1.8), mats.cloth(0x8a1a1a, { side: THREE.DoubleSide })); collar.position.set(0, 0.55, -0.02); r.chest.add(collar);
    return r;
  }
  constructor(G, def) {
    super(G, def); this.capeObj = new Cape(G, 0x8a1a1a, { h: 1.55, w: 1.1, width: 0.42 }); this.flying = false; this.energy = 1; this.cdPortal = 0; this.cdBind = 0; this.cdEye = 0; this.hist = [];
    const sm = new THREE.MeshBasicMaterial({ map: mandalaTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.shield = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), sm); this.shield.visible = false; this.shield.userData.noLod = true; G.scene.add(this.shield);
    this.portals = []; for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); p.visible = false; G.scene.add(p); this.portals.push(p); }
  }
  get powers() {
    const c = (t, m) => clamp(1 - t / m, 0, 1);
    return [{ k: '1', name: 'Portail', ready: c(this.cdPortal, 3) }, { k: '2', name: 'Bouclier de mandala', ready: this.energy, on: this.shield.visible }, { k: '3', name: 'Liens de Cyttorak', ready: c(this.cdBind, 5) }, { k: 'F', name: 'Œil d’Agamotto', ready: c(this.cdEye, 20) }];
  }
  onEnter() { this.capeObj.show(true); }
  onLeave() { this.capeObj.show(false); this.shield.visible = false; }
  hud() { const sp = this.vel.length(); return { energy: this.energy, energyName: 'MAGIE', speed: sp, status: this.flying ? 'Lévitation' : '', cross: 'dot' }; }
  camInfo() { return { dist: 4.6, height: 1.6, fovAdd: 0, shoulder: 0.6, follow: 16 }; }
  damage(n, from) { // le bouclier bloque et renvoie
    if (this.shield.visible && from && from.center) { const c = from.center(t1); if (t2.subVectors(c, this.pos).normalize().dot(this.camFwd(V())) > 0.2) { this.G.fx.beam(this.shield.position.clone(), c.clone(), 0.06, 0xffa040, 0.1); from.hurt?.(n * 2, V(), this, 'energy', c); this.G.audio.play('shield'); return; } }
    super.damage(n, from);
  }
  update(dt, I) {
    const G = this.G; this.t += dt; this.heal(dt);
    for (const k of ['cdPortal', 'cdBind', 'cdEye']) this[k] = Math.max(0, this[k] - dt);
    // historique pour l'Œil d'Agamotto (5 s)
    this.hist.push({ p: this.pos.clone(), hp: this.hp }); if (this.hist.length > 150) this.hist.shift();
    const shieldOn = I.down.p2 && this.energy > 0.02;
    if (shieldOn) { this.energy -= dt * 0.15; } else this.energy = Math.min(1, this.energy + dt * 0.12);
    this.shield.visible = shieldOn;
    if (I.down.attack && (this.boltCd = (this.boltCd || 0) - dt) <= 0) this.bolt();
    if (I.hit.p1 && !this.cdPortal) this.portal();
    if (I.hit.p3 && !this.cdBind) this.bind();
    if (I.hit.special && !this.cdEye) this.rewind();
    let mode;
    if (!this.flying && I.hit.jump) { this.flying = true; this.vel.y = 6; G.audio.play('magic'); }
    if (this.flying) { const hs = this.flyStep(dt, I, 22, 48, 2); mode = hs > 10 ? 'fly' : 'hover'; if (this.ground && !I.down.jump && (hs < 6 || I.down.descend)) this.flying = false; }
    else { const hs = this.walk(dt, I, 6.5, 10); this.integrate(dt); mode = this.ground ? (hs > 0.5 ? 'run' : 'idle') : 'air'; if (!this.ground && this.vel.y < -8) this.flying = true; }
    this.animate(dt, { mode, flyK: 0.7, aimL: shieldOn ? 1 : 0, aimR: I.down.attack ? 1 : 0, palm: true });
    if (shieldOn) { const f = this.camFwd(t1); this.shield.position.copy(this.pos).setY(this.pos.y + 1.3).addScaledVector(f, 1.1); this.shield.lookAt(t2.copy(this.shield.position).add(f)); this.shield.rotateZ(G.t * 2); }
    for (const p of this.portals) if (p.visible) { p.userData.t -= dt; p.rotation.z += dt * 4; p.scale.setScalar(Math.min(1, (1.2 - p.userData.t) * 3)); if (Math.random() < 0.6) { const a = Math.random() * 6.28; t1.set(Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0).applyQuaternion(p.quaternion).add(p.position); G.fx.add.emit(t1.x, t1.y, t1.z, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 0.4, 0.3, 0.05, 1, 0.6, 0.2, 1, 3, 0.5); } if (p.userData.t <= 0) p.visible = false; }
    this.capeObj.update(dt, this.rig.chest, this.vel, this.yaw, this.flying ? 'fly' : 'normal');
  }
  aim(max) { const G = this.G, d = G.cam.getWorldDirection(t1), h = G.world.col.ray(G.cam.position, d, max, true); return h ? V(h.x + h.nx * 1.5, h.y + Math.max(0, h.ny) * 0.2, h.z + h.nz * 1.5) : V().copy(G.cam.position).addScaledVector(d, max); }
  bolt() {
    const G = this.G; this.boltCd = 0.3; const from = V().setFromMatrixPosition(this.rig.handR.matrixWorld), to = this.aim(120);
    G.fx.bolt(from, to, [1, 0.6, 0.2], 10, 0.5); G.fx.sparks(to, 10, [1, 0.6, 0.2], 6, 0.3, 0.3); G.audio.play('magic', 0.6);
    G.combat.hit(to, 2, 28 * (1 + (G.save.heroes.strange?.up.power || 0) * 0.2), V(0, 4, 0), this, 'energy'); G.world.extinguish?.(to, 4, 0.4);
  }
  portal() {
    const G = this.G; this.cdPortal = 3; const to = this.aim(400); to.y = Math.max(to.y, G.world.floor(to.x, to.z, to.y + 1));
    const f = this.camFwd(t1).setY(0).normalize(), a = this.portals[0], b = this.portals[1];
    a.position.copy(this.pos).setY(this.pos.y + 1.6).addScaledVector(f, 1.5); a.lookAt(t2.copy(a.position).add(f)); b.position.copy(to).setY(to.y + 1.6); b.quaternion.copy(a.quaternion);
    for (const p of [a, b]) { p.visible = true; p.userData.t = 1.2; }
    G.audio.play('magic'); setTimeout(() => { this.pos.copy(to); this.vel.set(0, 0, 0); G.rig.first = true; G.fx.sparks(t2.copy(to).setY(to.y + 1), 30, [1, 0.6, 0.2], 6, 0.6, 0.3); }, 350);
  }
  bind() {
    const G = this.G; this.cdBind = 5; const o = G.cam.position, d = G.cam.getWorldDirection(t1).clone(); let n = 0;
    for (const t of G.combat.targets) { if (t.dead || t.friendly) continue; const c = t.center(V()); const v = c.clone().sub(o); if (v.length() < 70 && v.normalize().dot(d) > 0.85) { t.stun?.(6); t.web?.(6); for (let k = 0; k < 3; k++) G.fx.ring(c.clone().setY(c.y - 0.6 + k * 0.5), 1.6, 1.5, [1, 0.6, 0.2]); n++; } }
    G.audio.play('magic'); if (!n) G.hud.toast('Aucun ennemi visé');
  }
  rewind() {
    const G = this.G, k = this.hist[0]; this.cdEye = 20; if (!k) return;
    G.fx.sparks(t1.copy(this.pos).setY(this.pos.y + 1), 30, [0.3, 1, 0.5], 5, 0.6, 0.3);
    this.pos.copy(k.p); this.vel.set(0, 0, 0); this.hp = Math.min(this.maxHp, Math.max(k.hp, this.hp) + this.maxHp * 0.5); this.hist.length = 0; G.rig.first = true;
    G.slow(0.3, 1.2); G.audio.play('magic'); G.hud.bigText('Œil d’Agamotto');
  }
}
