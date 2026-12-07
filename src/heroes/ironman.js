/* Iron Man : Tony Stark à pied, armure qui s'assemble pièce par pièce (G), vol fluide (stationnaire, croisière, boost
   supersonique, inclinaison, freinage), répulseurs (clic), mini-missiles à verrouillage multiple (1), rayon de poitrine (2),
   laser (3), atterrissage en force (F). HUD complet dans le casque en 1re personne. */
import * as THREE from 'three';
import { Hero, GRAV } from './Hero.js';
import { makeBody, mats } from './body.js';
import { V, clamp, damp, dampA, dampV, kmh, glowSprite } from '../core/util.js';

const t1 = V(), t2 = V(), t3 = V(), up = V(0, 1, 0), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion();

export class IronMan extends Hero {
  build() {
    const skin = mats.skin(0xd2a07e), shirt = mats.cloth(0x1b1c20), jeans = mats.cloth(0x2c3a55), shoe = mats.cloth(0x222222, { r: 0.6 });
    const zone = { torso: shirt, hips: jeans, thigh: jeans, shin: jeans, foot: shoe, shoulder: shirt, arm: skin, fore: skin, hand: skin, head: skin, neck: skin };
    const r = makeBody((z) => zone[z], { bulk: 0.95 });
    // cheveux, bouc, réacteur sous le t-shirt
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.108, 16, 10, 0, Math.PI * 2, 0, 1.3), mats.cloth(0x2a1d14)); hair.position.y = 0.115; hair.scale.set(0.95, 1, 1.05); r.head.add(hair);
    const goatee = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), mats.cloth(0x2a1d14)); goatee.position.set(0, 0.02, 0.098); r.head.add(goatee);
    const reactor = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), mats.glow(0x9fe8ff, 2.5)); reactor.position.set(0, 0.33, 0.142); r.chest.add(reactor);
    // armure : coques sur chaque segment (copies agrandies des formes du corps), casque, plastron, propulseurs
    const red = mats.metal(0x9a1414, { r: 0.3 }), gold = mats.metal(0xd7a640, { r: 0.25 }), dark = mats.metal(0x3a3c40, { r: 0.4 }), glow = mats.glow(0xbff2ff, 3.5);
    const shellOf = { torso: red, hips: dark, thigh: red, shin: red, foot: red, shoulder: gold, arm: red, fore: red, hand: red, head: red, neck: dark };
    const pieces = [];
    const shell = (joint, zoneName, sc = 1.13) => {
      for (const m of [...joint.children]) {
        if (!m.isMesh) continue;
        const s = m.clone(); s.material = shellOf[zoneName]; s.scale.multiplyScalar(sc); joint.add(s); pieces.push({ m: s, j: joint });
      }
    };
    const zMap = { chest: 'torso', hips: 'hips', thighL: 'thigh', thighR: 'thigh', shinL: 'shin', shinR: 'shin', footL: 'foot', footR: 'foot', shL: 'shoulder', shR: 'shoulder', armL: 'arm', armR: 'arm', foreL: 'fore', foreR: 'fore', handL: 'hand', handR: 'hand', neck: 'neck' };
    for (const j in zMap) shell(r[j], zMap[j], j.startsWith('hand') ? 1.18 : j === 'chest' ? 1.1 : 1.13);
    const add = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); pieces.push({ m: mesh, j: parent }); return mesh; };
    // casque : coque rouge, masque doré, fentes des yeux lumineuses
    const helm = new THREE.SphereGeometry(0.122, 22, 16); helm.scale(0.92, 1.12, 1.05); add(r.head, new THREE.Mesh(helm, red), 0, 0.105, 0);
    const face = new THREE.SphereGeometry(0.118, 20, 14, -0.9, 1.8, 0.55, 1.9); face.scale(0.92, 1.12, 1.08); add(r.head, new THREE.Mesh(face, gold), 0, 0.1, 0.006);
    for (const s of [-1, 1]) { const e = add(r.head, new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.009, 0.01), glow), s * 0.035, 0.13, 0.122); e.rotation.set(0, s * 0.3, s * -0.12); }
    const mouth = add(r.head, new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.003, 0.01), dark), 0, 0.045, 0.118);
    void mouth;
    // plastron, réacteur, épaulettes, propulseurs des mains et des pieds
    const plate = new THREE.CylinderGeometry(0.15, 0.17, 0.2, 18, 1, false, -1.2, 2.4); add(r.chest, new THREE.Mesh(plate, red), 0, 0.33, 0.02).scale.set(1.25, 1, 0.75);
    const ring = add(r.chest, new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 24), dark), 0, 0.33, 0.15); void ring;
    const uni = add(r.chest, new THREE.Mesh(new THREE.CircleGeometry(0.04, 24), glow), 0, 0.33, 0.156);
    this.uni = uni;
    for (const s of [-1, 1]) {
      const sh = r[s < 0 ? 'shL' : 'shR'], p = new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, 1.4); add(sh, new THREE.Mesh(p, gold), 0, 0.02, 0).scale.set(1.15, 0.9, 1.1);
      const hand = r[s < 0 ? 'handL' : 'handR'], palm = add(hand, new THREE.Mesh(new THREE.CircleGeometry(0.026, 16), glow), 0, -0.05, -0.017); palm.rotation.y = Math.PI;
      const foot = r[s < 0 ? 'footL' : 'footR'], th = add(foot, new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), glow), 0, -0.084, 0.04); th.rotation.x = Math.PI / 2;
      const back = add(r.chest, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.03), red), s * 0.08, 0.3, -0.125); back.rotation.z = s * 0.1;
    }
    // lumières des propulseurs (halos), visibles en vol
    this.jets = [];
    for (const [j, y] of [['footL', -0.09], ['footR', -0.09], ['handL', -0.06], ['handR', -0.06]]) { const s = glowSprite(0xbff2ff, 0.5, 0); s.position.y = y; r[j].add(s); this.jets.push(s); }
    // départ de chaque pièce pour l'assemblage : décalée vers l'extérieur et le dos
    pieces.forEach((p, i) => { p.home = p.m.position.clone(); p.homeS = p.m.scale.clone(); p.off = V((Math.random() - 0.5) * 1.6, (Math.random() - 0.2) * 1.2, -0.8 - Math.random() * 1.2); p.delay = (i / pieces.length) * 0.9; });
    this.pieces = pieces; this.tonyMeshes = [];
    r.root.traverse((m) => { if (m.isMesh && !pieces.some((p) => p.m === m) && m !== reactor && m !== hair && m !== goatee) this.tonyMeshes.push(m); });
    this.hairM = [hair, goatee];
    return r;
  }
  constructor(G, def) {
    super(G, def);
    this.suit = 1; this.suitT = 1; this.flying = false; this.energy = 1; this.missiles = []; this.cdMis = 0; this.beamT = 0; this.beamCharge = 0; this.laserT = 0; this.cdLaser = 0; this.cdSlam = 0; this.repCd = 0; this.boomed = false; this.bank = 0;
    this.applySuit(true);
    this.missM = new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.8, roughness: 0.3 });
  }
  get powers() {
    const c = (t, m) => clamp(1 - t / m, 0, 1), on = this.suit > 0.5;
    if (!on) return [{ k: 'G', name: 'Appeler l’armure', ready: 1 }];
    return [{ k: '1', name: 'Mini-missiles', ready: c(this.cdMis, 5) }, { k: '2', name: 'Rayon de poitrine', ready: this.energy > 0.3 ? 1 : this.energy / 0.3, on: this.beamT > 0 || this.beamCharge > 0 }, { k: '3', name: 'Laser', ready: c(this.cdLaser, 6), on: this.laserT > 0 }, { k: 'F', name: 'Atterrissage en force', ready: c(this.cdSlam, 4) }, { k: 'G', name: 'Retirer l’armure', ready: 1 }];
  }
  applySuit(instant) {
    const on = this.suit > 0.5;
    this.armor = on ? 0.55 : 0; this.speedMul = on ? 1 : 0.85;
    if (instant) for (const p of this.pieces) { p.m.visible = on; p.m.position.copy(p.home); p.m.scale.copy(p.homeS); }
  }
  toggleSuit() {
    if (this.suitAnim) return;
    this.suitTarget = this.suit > 0.5 ? 0 : 1; this.suitAnim = 0; this.G.audio.play('armor');
    if (this.suitTarget) for (const p of this.pieces) p.m.visible = true;
    this.G.hud.toast(this.suitTarget ? 'Armure : assemblage' : 'Armure retirée');
  }
  animSuit(dt) {
    if (this.suitAnim === undefined || this.suitAnim === null) return;
    this.suitAnim += dt; const T = 1.6, on = this.suitTarget;
    for (const p of this.pieces) {
      let k = clamp((this.suitAnim - p.delay) / 0.55, 0, 1); k = k * k * (3 - 2 * k); if (!on) k = 1 - k;
      p.m.position.copy(p.home).addScaledVector(p.off, 1 - k); p.m.scale.copy(p.homeS).multiplyScalar(0.3 + 0.7 * k);
      if (!on && k <= 0.01) p.m.visible = false;
      if (on && k > 0.9 && k < 0.99 && Math.random() < 0.1) this.G.fx.sparks(t1.setFromMatrixPosition(p.m.matrixWorld), 2, [1, 0.8, 0.4], 2, 0.2, 0.1);
    }
    if (this.suitAnim > T) { this.suit = on; this.suitAnim = null; this.applySuit(true); this.flying = !!on && !this.ground; this.G.hud.toast(on ? 'Armure en ligne' : 'Mode Stark'); }
  }
  hud() {
    const sp = this.vel.length(), on = this.suit > 0.5;
    return { energy: on ? this.energy : undefined, energyName: 'RÉACTEUR', speed: sp, speedLines: clamp((sp - 60) / 90, 0, 0.9), lineColor: 'rgba(200,240,255,1)',
      status: !on ? (this.suitAnim != null ? 'Assemblage…' : 'Sans armure') : this.flying ? (sp > 120 ? 'Supersonique' : sp > 15 ? 'Croisière' : 'Stationnaire') : '',
      cross: this.G.input.down.aim && on ? 'aim' : this.lock?.length ? 'lock' : this.G.rig.fp ? 'dot' : '' };
  }
  camInfo() {
    const sp = this.vel.length(), aim = this.G.input.down.aim;
    return { dist: aim ? 3 : this.flying ? 5.5 + clamp(sp / 40, 0, 3.5) : 4.2, height: this.flying ? 1.1 : 1.55, fovAdd: clamp((sp - 30) * 0.12, 0, 22), shoulder: aim ? 0.8 : 0.55, follow: this.flying ? 14 : 20, roll: this.flying ? -this.bank * 0.25 : 0 };
  }
  aimPoint(max = 300) {
    const G = this.G, o = G.cam.position, d = G.cam.getWorldDirection(t3), h = G.world.col.ray(o, d, max, true);
    return h ? V(h.x, h.y, h.z) : V().copy(o).addScaledVector(d, max);
  }
  palm(side, out) { return out.setFromMatrixPosition(this.rig['hand' + side].matrixWorld); }
  update(dt, I) {
    const G = this.G; this.t += dt; this.heal(dt);
    for (const k of ['cdMis', 'cdLaser', 'cdSlam', 'repCd']) this[k] = Math.max(0, this[k] - dt);
    if (I.hit.armor) this.toggleSuit();
    this.animSuit(dt);
    const on = this.suit > 0.5 && this.suitAnim == null;
    if (!(this.beamT > 0 || this.laserT > 0)) this.energy = Math.min(1, this.energy + dt * 0.07 * this.enMul());
    const jet = G.audio.loop('jet');
    if (!on) { // Tony à pied, ou en chute libre (armure retirée en vol : il garde sa trajectoire, Hero.walk ne freine pas en l'air)
      jet.set(0); const hs = this.walk(dt, I, 5.5, 8.5); if (I.hit.jump) this.jump(7); if (I.hit.attack) this.melee(8, 1.9, 4); this.integrate(dt);
      this.animate(dt, { mode: this.ground ? (hs > 0.5 ? 'run' : 'idle') : 'air' }); this.jetGlow(0); return;
    }
    // armes
    const aiming = I.down.aim;
    if (I.down.attack && !this.repCd && this.beamT <= 0) this.repulsor(aiming);
    if (I.hit.p1 && !this.cdMis) this.fireMissiles();
    if (I.down.p2 && this.energy > 0.05 && this.beamT <= 0) { this.beamCharge += dt; if (this.beamCharge > 0.7) { this.beamT = 2.2; this.beamCharge = 0; G.audio.play('beam'); } } else if (!I.down.p2) this.beamCharge = 0;
    if (I.hit.p3 && !this.cdLaser && this.energy > 0.15) { this.laserT = 1.6; this.cdLaser = 6; G.audio.play('zap'); }
    if (I.hit.special && !this.cdSlam && !this.ground) { this.slamming = true; this.cdSlam = 4; }
    this.updateWeapons(dt);
    // vol
    if (!this.flying && I.hit.jump) { this.flying = true; this.vel.y = Math.max(this.vel.y, 9); G.audio.play('repulsor'); G.fx.dust(this.pos, 8, 6, 2); }
    let mode;
    if (this.flying) mode = this.fly(dt, I, jet);
    else { jet.set(0); const hs = this.walk(dt, I, 7, 11); this.integrate(dt); if (!this.ground && this.vel.y < -6) this.flying = true; mode = this.ground ? (hs > 0.5 ? 'run' : 'idle') : 'air'; }
    if (this.slamming) { this.vel.set(this.vel.x * 0.9, -70, this.vel.z * 0.9); if (this.ground) this.slam(); }
    const s = mode === 'fly' ? { mode, flyK: clamp(this.vel.length() / 25, 0.15, 1), bodyRoll: 0 } : { mode }; // roulis porté par le corps entier (rotateZ plus bas)
    if (aiming || this.repT > 0) { s.aimR = 1; s.palm = true; } if (this.beamT > 0 || this.beamCharge > 0) { s.aimL = 0; s.aimR = 0; }
    if (this.laserT > 0) s.aimL = 1;
    this.repT = Math.max(0, (this.repT || 0) - dt);
    this.animate(dt, s);
    if (this.flying && mode === 'fly') { // inclinaison dans les virages et tangage selon la vitesse verticale
      this.root.rotateZ(-this.bank * 0.9);
    }
    if (aiming) this.yaw = dampA(this.yaw, G.camYaw + Math.PI, 20, dt);
  }
  enMul() { return 1 + (this.G.save.heroes.ironman?.up.energy || 0) * 0.2; }
  fly(dt, I, jet) {
    const G = this.G, f = this.camFwd(t1), boost = I.down.boost && this.energy > 0.02;
    const top = (boost ? 170 : 55) * this.speedMul;
    const wish = t2.set(0, 0, 0);
    if (I.ay) wish.addScaledVector(f, I.ay);
    if (I.ax) wish.add(t3.set(Math.cos(G.camYaw), 0, -Math.sin(G.camYaw)).multiplyScalar(I.ax));
    if (I.down.jump) wish.y += 1; if (I.down.descend) wish.y -= 1;
    if (wish.lengthSq() > 1) wish.normalize();
    const target = wish.multiplyScalar(top);
    const k = wish.lengthSq() > 0.01 ? (boost ? 1.4 : 1.8) : 1.2; // inertie : l'armure prend de la vitesse en ~1 s, freine en ~1,5 s
    const prevYaw = Math.atan2(this.vel.x, this.vel.z);
    dampV(this.vel, target, k, dt);
    if (boost) this.energy = Math.max(0, this.energy - dt * 0.035);
    this.integrate(dt, 0, { noGrav: true });
    const sp = this.vel.length();
    if (this.wallHit > 25) { G.fx.sparks(this.pos, 30, [1, 0.8, 0.5], 10, 0.5, 0.3); G.rig.shake(0.8); G.audio.play('crash'); this.damage(this.wallHit * 0.3); this.vel.multiplyScalar(0.3); }
    this.wallHit = 0;
    // supersonique : bang et onde
    if (sp > 120 && !this.boomed) { this.boomed = true; G.audio.play('sonic'); G.fx.ring(V().copy(this.pos).setY(this.pos.y + 1), 25, 0.7, [0.8, 0.9, 1]); G.rig.shake(0.6); G.hud.bigText('Mach 1'); }
    if (sp < 100) this.boomed = false;
    // cap : le corps suit la vitesse (vol) ou la caméra (stationnaire)
    const hs = Math.hypot(this.vel.x, this.vel.z);
    const yawT = hs > 8 ? Math.atan2(this.vel.x, this.vel.z) : G.camYaw + Math.PI;
    let dy = Math.atan2(Math.sin(yawT - this.yaw), Math.cos(yawT - this.yaw));
    this.yaw = dampA(this.yaw, yawT, hs > 8 ? 5 : 6, dt);
    const turn = hs > 8 ? Math.atan2(Math.sin(Math.atan2(this.vel.x, this.vel.z) - prevYaw), Math.cos(Math.atan2(this.vel.x, this.vel.z) - prevYaw)) / dt : 0;
    this.bank = damp(this.bank, clamp(turn * 0.35 * clamp(hs / 30, 0, 1), -1, 1), 4, dt); void dy;
    jet.set(0.15 + clamp(sp / 170, 0, 1) * 0.5 + (boost ? 0.15 : 0), 0.4 + sp / 120);
    this.jetGlow(0.6 + clamp(sp / 100, 0, 1));
    // traînées des propulseurs
    for (let i = 0; i < 4; i++) { const j = this.jets[i]; j.getWorldPosition(t3); G.fx.add.emit(t3.x, t3.y, t3.z, -this.vel.x * 0.1 + (Math.random() - 0.5), -this.vel.y * 0.1 - (i < 2 ? 3 : 1), -this.vel.z * 0.1 + (Math.random() - 0.5), 0.25, i < 2 ? 0.55 : 0.3, 0.05, 0.75, 0.93, 1, 0.9, 0, 2); }
    if (sp > 110) for (let i = 0; i < 3; i++) G.fx.smoke.emit(this.pos.x + (Math.random() - 0.5) * 2, this.pos.y + 1 + (Math.random() - 0.5) * 2, this.pos.z + (Math.random() - 0.5) * 2, 0, 0, 0, 0.4, 1, 3, 0.9, 0.93, 1, 0.25, 0, 0);
    // atterrissage : au sol, lent, sans monter
    if (this.ground && !I.down.jump && (sp < 14 || I.down.descend)) { this.flying = false; if (sp > 18) this.onLand(sp); return 'idle'; }
    return hs > 12 ? 'fly' : 'hover';
  }
  onLand(v) { if (this.suit < 0.5 || this.suitAnim != null) return super.onLand(v); // Tony sans armure : roulade ou réception
    if (v > 18) { this.G.fx.ring(this.pos, 6 + v * 0.1, 0.5, [1, 0.9, 0.7]); this.G.fx.dust(this.pos, 12, 8, 3); this.G.audio.play('land', 1); this.G.rig.shake(0.5); this.landT = 0.6; } }
  jetGlow(k) { for (const j of this.jets) j.material.opacity = damp(j.material.opacity, k, 10, 1 / 60); }
  repulsor(precise) {
    const G = this.G; this.repCd = precise ? 0.28 : 0.2; this.repT = 0.35; this.energy = Math.max(0, this.energy - 0.025);
    const from = this.palm(this.repSide = this.repSide === 'R' ? 'L' : 'R', V()), to = this.aimPoint(220);
    G.fx.beam(from, to, 0.18, 0xbff2ff, 0.12); G.fx.sparks(to, 14, [0.75, 0.93, 1], 8, 0.4, 0.3); G.audio.play('repulsor');
    G.combat.hit(to, 2.2, 32 * this.dmgMul(), t1.subVectors(to, from).normalize().multiplyScalar(14), this, 'energy');
    G.world.react?.(to, 2.2, 14);
  }
  dmgMul() { return 1 + (this.G.save.heroes.ironman?.up.power || 0) * 0.2; }
  fireMissiles() {
    const G = this.G, o = G.cam.position, d = G.cam.getWorldDirection(t1).clone(), targets = [];
    for (const t of G.combat.targets) { if (t.dead || t.friendly) continue; const c = t.center(V()), v = c.clone().sub(o), L = v.length(); if (L < 220 && v.normalize().dot(d) > 0.9) targets.push(t); }
    targets.sort((a, b) => a.center(t2).distanceTo(o) - b.center(t3).distanceTo(o));
    this.cdMis = 5; G.audio.play('missile');
    const aim = this.aimPoint(250);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6).rotateX(Math.PI / 2), this.missM); const gs = glowSprite(0xffb060, 0.8); gs.position.z = -0.3; m.add(gs);
      const p = V().copy(this.pos).setY(this.pos.y + 1.45).add(t2.set((i % 2 ? 0.25 : -0.25), (i % 3) * 0.08, 0).applyAxisAngle(up, this.yaw));
      const v = V((Math.random() - 0.5) * 10, 6 + Math.random() * 4, (Math.random() - 0.5) * 10).add(d.clone().multiplyScalar(20));
      m.position.copy(p); G.scene.add(m);
      this.missiles.push({ m, p, v, t: targets[i % Math.max(1, targets.length)] || null, aim: aim.clone().add(V((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 6)), life: 4 });
    }
    this.lock = targets.slice(0, 6); setTimeout(() => { this.lock = []; }, 600);
  }
  updateWeapons(dt) {
    const G = this.G, wdt = dt * G.timeScale;
    for (const s of this.missiles) {
      s.life -= wdt; const goal = s.t && !s.t.dead ? s.t.center(t1) : s.aim;
      const want = t2.subVectors(goal, s.p).normalize().multiplyScalar(70);
      s.v.lerp(want, 1 - Math.exp(-4 * wdt)); s.p.addScaledVector(s.v, wdt); s.m.position.copy(s.p); s.m.lookAt(t3.copy(s.p).add(s.v));
      G.fx.smoke.emit(s.p.x, s.p.y, s.p.z, 0, 0.3, 0, 1.2, 0.3, 1.4, 0.75, 0.75, 0.78, 0.5, -0.2, 1);
      const hitW = G.world.col.inside(s.p.x, s.p.y, s.p.z) || s.p.y < G.world.floor(s.p.x, s.p.z, s.p.y);
      if (s.p.distanceTo(goal) < 1.5 || hitW || s.life <= 0) { s.dead = true; G.fx.explosion(s.p, 0.7); G.audio.play('boom', 0.6); G.combat.hit(s.p, 4.5, 55 * this.dmgMul(), V(0, 10, 0), this, 'explosion'); G.world.react?.(s.p, 5, 25); G.scene.remove(s.m); }
    }
    this.missiles = this.missiles.filter((s) => !s.dead);
    // rayon de poitrine : rayon continu épais
    if (this.beamT > 0) {
      this.beamT -= dt; this.energy = Math.max(0, this.energy - dt * 0.14); if (this.energy <= 0) this.beamT = 0;
      const from = t1.setFromMatrixPosition(this.uni.matrixWorld).clone(), to = this.aimPoint(260);
      G.fx.beam(from, to, 0.55 + Math.random() * 0.1, 0xdffaff, 0.05); G.fx.sparks(to, 6, [0.8, 0.95, 1], 10, 0.3, 0.4); G.rig.shake(0.05);
      G.combat.hit(to, 3, 140 * dt * this.dmgMul(), t2.subVectors(to, from).normalize().multiplyScalar(6), this, 'energy');
      G.world.react?.(to, 3, 18);
    }
    if (this.laserT > 0) { // laser du poignet : balaye en suivant la visée
      this.laserT -= dt; this.energy = Math.max(0, this.energy - dt * 0.05);
      const from = this.palm('L', V()), to = this.aimPoint(120);
      G.fx.beam(from, to, 0.04, 0xff5a3a, 0.05); G.fx.sparks(to, 3, [1, 0.5, 0.3], 4, 0.3, 0.2);
      G.combat.hit(to, 1.2, 120 * dt * this.dmgMul(), V(), this, 'energy');
    }
  }
  slam() {
    const G = this.G; this.slamming = false; this.flying = false; this.landT = 0.9;
    G.fx.ring(this.pos, 22, 0.6, [0.8, 0.95, 1]); G.fx.dust(this.pos, 30, 14, 4); G.fx.debris(this.pos, 20, [0.5, 0.5, 0.5], 12, 0.5); G.audio.play('smash'); G.rig.shake(1.2);
    G.combat.hit(V().copy(this.pos).setY(this.pos.y + 1), 10, 70 * this.dmgMul(), V(0, 16, 0), this, 'explosion');
    G.world.react?.(this.pos, 10, 30);
  }
  animate(dt, s) {
    super.animate(dt, s);
    this.hairM.forEach((m) => { m.visible = this.suit < 0.5 || this.suitAnim != null; });
  }
  // HUD du casque : verre teinté sur les bords, horizon, cap, altitude, vitesse, énergie, cibles
  drawMask(g, W, H, s, t) {
    if (this.suit < 0.5) return;
    const G = this.G, cx = W / 2, cy = H / 2, cyan = 'rgba(150,235,255,', amber = 'rgba(255,190,90,';
    g.save();
    const vg = g.createRadialGradient(cx, cy, Math.min(W, H) * 0.42, cx, cy, Math.max(W, H) * 0.72); vg.addColorStop(0, 'rgba(10,20,30,0)'); vg.addColorStop(1, 'rgba(8,14,22,.92)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    g.strokeStyle = cyan + '.55)'; g.lineWidth = 1.5 * s; g.font = `600 ${14 * s}px Rajdhani, sans-serif`; g.fillStyle = cyan + '.9)'; g.textAlign = 'center';
    // horizon artificiel et échelle de tangage
    const pitch = G.camPitch, roll = G.rig.roll || 0, pxr = H * 0.9;
    g.save(); g.translate(cx, cy); g.rotate(-roll);
    for (let a = -60; a <= 60; a += 10) {
      const y = (pitch - a * Math.PI / 180) * pxr; if (Math.abs(y) > H * 0.32) continue; const w = a === 0 ? 260 * s : 70 * s;
      g.globalAlpha = a === 0 ? 0.8 : 0.45; g.beginPath(); g.moveTo(-w, y); g.lineTo(-w * 0.35, y); g.moveTo(w * 0.35, y); g.lineTo(w, y); g.stroke(); if (a) { g.fillText(String(a), -w - 16 * s, y + 5 * s); }
    }
    g.restore(); g.globalAlpha = 1;
    // cap
    const hd = ((-G.camYaw * 180 / Math.PI) % 360 + 360) % 360; // 0 = nord (-z)
    g.beginPath(); g.moveTo(cx - 200 * s, 40 * s); g.lineTo(cx + 200 * s, 40 * s); g.stroke();
    for (let k = -40; k <= 40; k += 5) { const v = (Math.round(hd / 5) * 5 + k + 360) % 360, x = cx + (v - hd + (v - hd > 180 ? -360 : v - hd < -180 ? 360 : 0)) * 5 * s; if (Math.abs(x - cx) > 200 * s) continue; g.beginPath(); g.moveTo(x, 40 * s); g.lineTo(x, (v % 15 ? 46 : 52) * s); g.stroke(); if (!(v % 45)) g.fillText(['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][v / 45], x, 68 * s); }
    g.fillText(String(Math.round(hd)).padStart(3, '0') + '°', cx, 28 * s);
    // vitesse (gauche) et altitude (droite)
    const box = (x, label, val, unit) => { g.strokeRect(x - 60 * s, cy - 22 * s, 120 * s, 44 * s); g.font = `700 ${22 * s}px "Saira Condensed", sans-serif`; g.fillText(val, x, cy + 8 * s); g.font = `600 ${12 * s}px Rajdhani, sans-serif`; g.fillText(label + ' · ' + unit, x, cy - 30 * s); };
    box(cx - W * 0.3, 'VITESSE', String(kmh(this.vel.length())), 'km/h'); box(cx + W * 0.3, 'ALTITUDE', String(Math.round(this.pos.y)), 'm');
    // énergie du réacteur : arc
    g.lineWidth = 6 * s; g.strokeStyle = cyan + '.25)'; g.beginPath(); g.arc(cx, H - 90 * s, 50 * s, Math.PI * 0.8, Math.PI * 2.2); g.stroke();
    g.strokeStyle = this.energy < 0.25 ? amber + '.95)' : cyan + '.9)'; g.beginPath(); g.arc(cx, H - 90 * s, 50 * s, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * this.energy)); g.stroke();
    g.font = `700 ${18 * s}px "Saira Condensed", sans-serif`; g.fillText(Math.round(this.energy * 100) + '%', cx, H - 86 * s); g.font = `600 ${11 * s}px Rajdhani, sans-serif`; g.fillText('RÉACTEUR', cx, H - 68 * s);
    // armure
    g.textAlign = 'left'; g.fillStyle = cyan + '.85)'; g.fillText(`ARMURE ${Math.round(this.hp / this.maxHp * 100)}%`, 40 * s, H - 60 * s); g.fillText(this.flying ? 'PROPULSEURS : ACTIFS' : 'PROPULSEURS : VEILLE', 40 * s, H - 42 * s);
    if (this.hp / this.maxHp < 0.3 && Math.sin(t * 8) > 0) { g.fillStyle = amber + '.95)'; g.textAlign = 'center'; g.font = `700 ${20 * s}px "Saira Condensed", sans-serif`; g.fillText('ALERTE : INTÉGRITÉ CRITIQUE', cx, cy - H * 0.22); }
    // cibles : losanges projetés
    g.lineWidth = 1.5 * s; let n = 0;
    for (const tg of G.combat.targets) {
      if (tg.dead || tg.friendly || n > 12) continue; const c = tg.center(t1); if (c.distanceTo(this.pos) > 160) continue;
      c.project(G.cam); if (c.z > 1 || Math.abs(c.x) > 1 || Math.abs(c.y) > 1) continue; n++;
      const x = (c.x + 1) / 2 * W, y = (1 - c.y) / 2 * H, r = 14 * s, locked = this.lock?.includes(tg);
      g.strokeStyle = locked ? 'rgba(255,80,60,.95)' : amber + '.8)'; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.stroke();
    }
    g.restore();
  }
}
