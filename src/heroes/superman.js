/* Superman : décollage (Espace), vol très rapide (Maj : jusqu'à ~900 km/h, bang), poing en avant en vol, frappe puissante (clic),
   vision laser (1, maintenu), souffle glacé (2, maintenu : gèle les ennemis), soulever et lancer une voiture (3),
   charge supersonique (F). Cape rouge simulée. */
import * as THREE from 'three';
import { Hero } from './Hero.js';
import { makeBody, mats, weaveTex, paintTex, face } from './body.js';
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
    // costume (2026-12-14) : tissu à losanges en relief (bleu), rouge texturé, emblème en relief, bottes à revers, ceinture à boucle
    const bw = weaveTex('#2050b8', 'rgba(8,20,60,.55)', 28, [2, 2]), rw = weaveTex('#c81e26', 'rgba(60,0,0,.4)', 20, [2, 2]);
    const blue = mats.suit(0xffffff, { map: bw.map, bump: bw.bump, bumpScale: 1.2, r: 0.42, cc: 0.35, sheen: 0.3, sheenColor: 0x3a70e0 });
    const red = mats.suit(0xffffff, { map: rw.map, bump: rw.bump, bumpScale: 0.8, r: 0.45, cc: 0.3 }), skin = mats.skin(0xe0b090);
    // buste : lignes de coutures sous les pectoraux et sur les flancs (u = 0,5 devant)
    const tt = paintTex(512, 256, (g, W, H, bump) => {
      if (!bump) { g.fillStyle = '#2050b8'; g.fillRect(0, 0, W, H); }
      g.strokeStyle = bump ? '#c8c8c8' : 'rgba(8,20,60,.5)'; g.lineWidth = bump ? 2 : 1.2; const s = W / 56;
      for (let i = -56; i <= 112; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s + H, H); g.moveTo(i * s, 0); g.lineTo(i * s - H, H); g.stroke(); }
      g.strokeStyle = bump ? '#e8e8e8' : 'rgba(6,14,40,.8)'; g.lineWidth = bump ? 5 : 3;
      for (const c of [0.27, 0.73]) { g.beginPath(); g.moveTo(c * W, 0); g.lineTo(c * W, H); g.stroke(); } // coutures des flancs
      g.beginPath(); g.moveTo(0.36 * W, 0.45 * H); g.quadraticCurveTo(0.5 * W, 0.62 * H, 0.64 * W, 0.45 * H); g.stroke(); // bas des pectoraux
    });
    const torso = mats.suit(0xffffff, { map: tt.map, bump: tt.bump, bumpScale: 1.2, r: 0.42, cc: 0.35, sheen: 0.3, sheenColor: 0x3a70e0 });
    const zone = { torso, pec: blue, head: skin, neck: skin, jaw: skin, hips: red, thigh: blue, shin: red, foot: red, shoulder: blue, arm: blue, fore: blue, hand: skin };
    const r = makeBody((z) => zone[z], { bulk: 1.08 });
    face(r, skin, 0x111318);
    const hairM = mats.cloth(0x111318, { r: 0.55 });
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 12, 0, Math.PI * 2, 0, 1.2), hairM); hair.position.y = 0.118; hair.scale.set(1, 1, 1.04); r.head.add(hair);
    const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), hairM); quiff.scale.set(1.6, 0.6, 1); quiff.position.set(0, 0.205, 0.05); quiff.rotation.x = -0.4; r.head.add(quiff);
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.005, 6, 12, 4.2), hairM); curl.position.set(0.018, 0.185, 0.1); curl.rotation.set(0.2, 0, 0.6); r.head.add(curl);
    // emblème en relief : pentagone extrudé, texture du S dessus
    const shape = new THREE.Shape(); [[0, -0.09], [-0.085, 0.004], [-0.05, 0.05], [0.05, 0.05], [0.085, 0.004]].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y))); shape.closePath();
    const eg = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
    const pos = eg.attributes.position, uv = eg.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 0.09) / 0.18, (pos.getY(i) + 0.094) / 0.15);
    const em = new THREE.Mesh(eg, [new THREE.MeshPhysicalMaterial({ map: shieldTex(), roughness: 0.35, clearcoat: 0.8 }), red]); em.position.set(0, 0.35, 0.152); em.scale.set(1.05, 1.05, 1); em.rotation.x = -0.18; r.chest.add(em);
    // ceinture jaune et boucle ovale
    const gold = mats.metal(0xe8b530, { r: 0.3 });
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.016, 8, 32), gold); belt.rotation.x = Math.PI / 2; belt.scale.set(1.27, 0.87, 1.4); belt.position.y = 0.14; r.hips.add(belt);
    const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 20), gold); buckle.rotation.x = Math.PI / 2; buckle.scale.set(1.3, 1, 0.85); buckle.position.set(0, 0.14, 0.135); r.hips.add(buckle);
    // bottes : revers en pointe sous le genou, semelle ; poignets
    for (const side of ['L', 'R']) {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.062, 0.06, 16, 1, true), red); cuff.position.y = -0.07; r['shin' + side].add(cuff);
      const v = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 3), red); v.position.set(0, -0.06, 0.066); v.rotation.set(Math.PI, 0, 0); v.scale.z = 0.3; r['shin' + side].add(v);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.25), mats.cloth(0x5a0c10)); sole.position.set(0, -0.084, 0.052); r['foot' + side].add(sole);
    }
    this.eyes = []; for (const s of [-1, 1]) { const e = new THREE.Object3D(); e.position.set(s * 0.035, 0.127, 0.1); r.head.add(e); this.eyes.push(e); }
    return r;
  }
  constructor(G, def) { super(G, def); this.capeObj = new Cape(G, 0xb01a22, { h: 1.35, rough: 0.55 }); this.flying = false; this.energy = 1; this.cdCharge = 0; this.boomed = false; }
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
    if (I.hit.attack) { if (this.held) this.throwCar(60); else { this.melee(55, 2.5, 30); G.world.react?.(t1.copy(this.pos).add(t2.set(Math.sin(this.yaw), 1, Math.cos(this.yaw)).multiplyScalar(2)), 2, 30); } }
    if (I.hit.special && !this.cdCharge) { this.cdCharge = 4; this.vel.copy(this.camFwd(t1)).multiplyScalar(160); this.flying = true; this.chargeT = 0.6; G.audio.play('sonic'); }
    if (this.chargeT > 0) { this.chargeT -= dt; G.combat.hit(t1.copy(this.pos).setY(this.pos.y + 1), 3, 80, t2.copy(this.vel).multiplyScalar(0.3), this); G.world.react?.(this.pos, 4, 40, this); }
    let mode;
    if (!this.flying && I.hit.jump) { this.flying = true; this.vel.y = 16; G.audio.play('whoosh'); G.fx.dust(this.pos, 10, 6, 2); G.fx.ring(this.pos, 6, 0.4); }
    if (this.flying) {
      const hs = this.flyStep(dt, I, 60, 250, 1.6), sp = this.vel.length();
      if (sp > 150 && !this.boomed) { this.boomed = true; G.audio.play('sonic'); G.fx.ring(t1.copy(this.pos).setY(this.pos.y + 1), 30, 0.7, [0.8, 0.9, 1]); G.rig.shake(0.6); }
      if (sp < 120) this.boomed = false;
      if (this.ground && !I.down.jump && (sp < 12 || I.down.descend)) { this.flying = false; this.onLand(Math.max(14, sp)); }
      mode = this.flyMode(hs) ? 'fly' : 'hover';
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
      for (const e of this.eyes) { const from = this.wpos(e, V()); G.fx.beam(from, to, 0.05, 0xff2a18, 0.07, this.pos); G.fx.beam(from, to, 0.018, 0xffd0c0, 0.07, this.pos); } // rayon rouge + cœur blanc
      G.fx.sparks(to, 4, [1, 0.45, 0.2], 7, 0.25, 0.18); G.fx.add.emit(to.x, to.y, to.z, 0, 0.5, 0, 0.12, 1.1, 0.4, 1, 0.35, 0.15, 0.9, 0, 0); if (Math.random() < 0.3) G.fx.smoke.emit(to.x, to.y, to.z, 0, 1.5, 0, 1.2, 0.4, 1.6, 0.15, 0.14, 0.13, 0.4, -0.3, 0.5); // point d'impact brûlant, un peu de fumée
      G.combat.hit(to, 1.5, 110 * dt, V(), this, 'energy'); G.world.react?.(to, 1.5, 10);
      if (Math.random() < 0.2) G.audio.play('zap', 0.5);
    }
    if (this.breath) { // cône de givre devant la bouche
      const from = this.wpos(this.rig.head, V()).add(V(0, 0.05, 0)), d = G.cam.getWorldDirection(t1).clone();
      for (let i = 0; i < 6; i++) G.fx.smoke.emit(from.x, from.y, from.z, d.x * 18 + (Math.random() - 0.5) * 4, d.y * 18 + (Math.random() - 0.5) * 4, d.z * 18 + (Math.random() - 0.5) * 4, 0.9, 0.3, 2.5, 0.8, 0.92, 1, 0.6, 0, 1.2);
      const at = from.clone().addScaledVector(d, 9);
      for (const t of G.combat.near(at, 6)) { t.stun?.(3); t.hurt(15 * dt, d.clone().multiplyScalar(4), this, 'cold', at); }
      if (Math.random() < 0.1) G.audio.play('whoosh', 0.4);
    }
  }
}
