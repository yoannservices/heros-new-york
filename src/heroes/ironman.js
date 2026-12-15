/* Iron Man : Tony Stark à pied, armure qui s'assemble pièce par pièce (G), vol fluide (stationnaire, croisière, boost
   supersonique, inclinaison, freinage), répulseurs (clic), mini-missiles à verrouillage multiple (1), rayon de poitrine (2),
   laser (3), atterrissage en force (F). HUD complet dans le casque en 1re personne. */
import * as THREE from 'three';
import { Hero, GRAV } from './Hero.js';
import { makeBody, mats, paintTex, face } from './body.js';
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
    const reactor = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), mats.glow(0x9fe8ff, 1.8)); reactor.position.set(0, 0.33, 0.142); r.chest.add(reactor);
    const faceM = face(r, skin, 0x2a1d14);
    /* armure (2026-12-14) : coques sur chaque segment (copies agrandies des formes du corps) peintes de lignes de plaques
       en creux et de rivets ; inserts dorés (avant-bras, cuisses), casque à masque doré et arêtes, plastron, dos à volets. */
    const plates = paintTex(256, 256, (g, W, H, bump) => {
      if (!bump) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#a3171a'); gr.addColorStop(1, '#7e1013'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      g.strokeStyle = bump ? '#262626' : 'rgba(25,0,0,.85)'; g.lineWidth = bump ? 5 : 2.2;
      for (const v of [0.18, 0.5, 0.82]) { g.beginPath(); g.moveTo(0, v * H); g.lineTo(W, v * H); g.stroke(); }
      for (const u of [0.12, 0.38, 0.62, 0.88]) { g.beginPath(); g.moveTo(u * W, 0.18 * H); g.lineTo(u * W, 0.82 * H); g.stroke(); }
      g.fillStyle = bump ? '#e0e0e0' : 'rgba(255,200,170,.35)';
      for (const v of [0.24, 0.76]) for (let u = 0.05; u < 1; u += 0.125) { g.beginPath(); g.arc(u * W, v * H, 2.6, 0, 7); g.fill(); }
    });
    const red = mats.metal(0xffffff, { r: 0.3, map: plates.map, bump: plates.bump, bumpScale: 2.5 });
    const goldT = paintTex(128, 128, (g, W, H, bump) => { if (!bump) { g.fillStyle = '#d7a640'; g.fillRect(0, 0, W, H); } g.strokeStyle = bump ? '#303030' : 'rgba(70,40,0,.7)'; g.lineWidth = bump ? 4 : 2; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); });
    const gold = mats.metal(0xffffff, { r: 0.22, map: goldT.map, bump: goldT.bump, bumpScale: 2 }), dark = mats.metal(0x3a3c40, { r: 0.4 }), glow = mats.glow(0xbff2ff, 2.4);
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
    const add = (parent, mesh, x, y, z, last) => { mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); pieces.push({ m: mesh, j: parent, last }); return mesh; };
    // casque : coque rouge, masque doré (posé en dernier), arêtes des joues, disques des oreilles, fentes des yeux lumineuses
    const helm = new THREE.SphereGeometry(0.122, 24, 18); helm.scale(0.92, 1.12, 1.05); add(r.head, new THREE.Mesh(helm, red), 0, 0.105, 0);
    const faceG = new THREE.SphereGeometry(0.118, 22, 16, Math.PI / 2 - 0.9, 1.8, 0.55, 1.9); /* phi = pi/2 : devant (+z) */ faceG.scale(0.92, 1.12, 1.08); const mask = add(r.head, new THREE.Mesh(faceG, gold), 0, 0.1, 0.014, true);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.009, 0.01), glow); e.position.set(s * 0.035, 0.03, 0.118); e.rotation.set(0, s * 0.3, s * -0.12); mask.add(e);
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.06, 0.006), dark); cheek.position.set(s * 0.05, -0.03, 0.105); cheek.rotation.z = s * 0.35; mask.add(cheek);
      const ear = add(r.head, new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.014, 18), dark), s * 0.11, 0.105, 0); ear.rotation.z = Math.PI / 2;
    }
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.003, 0.01), dark); mouth.position.set(0, -0.055, 0.115); mask.add(mouth);
    const crest = add(r.head, new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.2), red), 0, 0.235, 0); crest.rotation.x = 0.1;
    // plastron, pectoraux, col, réacteur ; abdominaux ; dos à volets ; épaulettes ; propulseurs des mains et des pieds
    const plate = new THREE.CylinderGeometry(0.15, 0.17, 0.2, 18, 1, false, -1.2, 2.4); add(r.chest, new THREE.Mesh(plate, red), 0, 0.33, 0.06).scale.set(1.25, 1, 0.75); // posé sur la coque du buste (x 1,1)
    for (const s of [-1, 1]) { const pc = new THREE.SphereGeometry(0.07, 14, 10, 0, Math.PI * 2, 0, 1.3); pc.rotateX(Math.PI / 2); add(r.chest, new THREE.Mesh(pc, red), s * 0.078, 0.37, 0.155).scale.set(1.25, 0.8, 0.45); }
    add(r.chest, new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 24), dark), 0, 0.47, 0.0).rotation.x = Math.PI / 2;
    add(r.chest, new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 24), dark), 0, 0.33, 0.188);
    const uni = add(r.chest, new THREE.Mesh(new THREE.CircleGeometry(0.04, 24), glow), 0, 0.33, 0.194);
    this.uni = uni;
    for (let k = 0; k < 3; k++) add(r.chest, new THREE.Mesh(new THREE.BoxGeometry(0.11 - k * 0.012, 0.03, 0.02), gold), 0, 0.2 - k * 0.042, 0.158 - k * 0.006);
    for (const s of [-1, 1]) {
      const sh = r[s < 0 ? 'shL' : 'shR'], pg = new THREE.SphereGeometry(0.1, 16, 10, 0, Math.PI * 2, 0, 1.4); add(sh, new THREE.Mesh(pg, gold), 0, 0.02, 0).scale.set(1.15, 0.9, 1.1);
      const hand = r[s < 0 ? 'handL' : 'handR'], palm = add(hand, new THREE.Mesh(new THREE.CircleGeometry(0.026, 16), glow), 0, -0.05, -0.017); palm.rotation.y = Math.PI;
      add(hand, new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.02, 0.03), red), 0, -0.088, 0.012);
      const foot = r[s < 0 ? 'footL' : 'footR'], th = add(foot, new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), glow), 0, -0.084, 0.04); th.rotation.x = Math.PI / 2;
      add(foot, new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 18), dark), 0, -0.082, 0.04).rotation.x = Math.PI / 2;
      const back = add(r.chest, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.03), red), s * 0.08, 0.3, -0.168); back.rotation.z = s * 0.1;
      add(r.chest, new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.04), glow), s * 0.08, 0.2, -0.17);
      // inserts dorés : avant-bras (dessus), cuisses (devant)
      add(r[s < 0 ? 'foreL' : 'foreR'], new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.056, 0.16, 12, 1, true, -0.7, 1.4), gold), 0, -0.12, 0);
      add(r[s < 0 ? 'thighL' : 'thighR'], new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.098, 0.22, 14, 1, true, -0.6, 1.2), gold), 0, -0.2, 0);
      add(r[s < 0 ? 'shinL' : 'shinR'], new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, 0, 1.2), red), 0, 0, 0.04).rotation.x = 1.3; // genouillère
    }
    // lumières des propulseurs (halos), visibles en vol
    this.jets = [];
    for (const [j, y] of [['footL', -0.09], ['footR', -0.09], ['handL', -0.06], ['handR', -0.06]]) { const s = glowSprite(0xbff2ff, 0.34, 0); s.position.y = y; r[j].add(s); this.jets.push(s); }
    // départ de chaque pièce pour l'assemblage : décalée vers l'extérieur et le dos
    // assemblage : bottes, tibias, cuisses, bassin, gants, avant-bras, bras, épaules, buste, cou, casque, masque en dernier.
    // Chaque pièce part d'un point à 10-22 m autour de Tony (au-dessus et derrière) et vole jusqu'à sa place.
    const ORDER = { footL: 0, footR: 0, shinL: 1, shinR: 1, thighL: 2, thighR: 2, hips: 3, handL: 4, handR: 4, foreL: 5, foreR: 5, armL: 6, armR: 6, shoulderL: 7, shoulderR: 7, chest: 8, spine: 8, neck: 9, head: 10 };
    pieces.forEach((p) => {
      p.home = p.m.position.clone(); p.homeS = p.m.scale.clone(); p.homeQ = p.m.quaternion.clone(); p.grp = p.last ? 11 : ORDER[p.j.name] ?? 8;
      const a = Math.PI * (0.35 + Math.random() * 1.3), d = 10 + Math.random() * 12; // demi-cercle arrière (repère du héros)
      p.off = V(Math.cos(a) * d, 4 + Math.random() * 10, -Math.sin(a) * d * 0.9 - 2); p.axis = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      p.delay = p.grp * 0.17 + Math.random() * 0.06;
    });
    this.pieces = pieces; this.tonyMeshes = [];
    r.root.traverse((m) => { if (m.isMesh && !pieces.some((p) => p.m === m) && m !== reactor && m !== hair && m !== goatee) this.tonyMeshes.push(m); });
    this.hairM = [hair, goatee, ...faceM]; // cachés sous le casque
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
    if (instant) for (const p of this.pieces) { p.m.visible = on; p.m.position.copy(p.home); p.m.scale.copy(p.homeS); p.m.quaternion.copy(p.homeQ); }
  }
  toggleSuit() {
    if (this.suitAnim) return;
    this.suitTarget = this.suit > 0.5 ? 0 : 1; this.suitAnim = 0; this.G.audio.play('armor');
    this.G.hud.toast(this.suitTarget ? 'Armure : assemblage' : 'Armure retirée');
  }
  /* appelée après animate() et updateMatrixWorld : départ et arrivée en coordonnées monde (départ = Tony + décalage tourné
     avec son cap, arrivée = place de la pièce sur l'articulation), reconvertis dans le repère de l'articulation */
  animSuit(dt) {
    if (this.suitAnim === undefined || this.suitAnim === null) return;
    const G = this.G, on = this.suitTarget, F = on ? 0.55 : 0.45; this.suitAnim += dt;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw); let left = 0;
    for (const p of this.pieces) {
      let k = on ? clamp((this.suitAnim - p.delay) / F, 0, 1) : 1 - clamp((this.suitAnim - (11 - p.grp) * 0.08) / F, 0, 1);
      if (on ? k < 1 : k > 0) left++;
      if (on && k <= 0) { p.m.visible = false; continue; }
      if (!on && k <= 0) { p.m.visible = false; continue; }
      p.m.visible = true;
      const e = on ? 1 - (1 - k) ** 3 : k * k; // arrivée : rapide puis freinée ; départ : accélère
      const sw = t1.set(this.pos.x + p.off.x * cy + p.off.z * sy, this.pos.y + p.off.y, this.pos.z - p.off.x * sy + p.off.z * cy);
      const tw = p.j.localToWorld(t2.copy(p.home));
      const wp = t3.copy(sw).lerp(tw, e); wp.y += Math.sin(Math.PI * e) * 2.5;
      p.m.position.copy(p.j.worldToLocal(wp)); p.m.quaternion.copy(p.homeQ).multiply(Q.setFromAxisAngle(p.axis, (1 - e) * 7));
      if (k > 0 && k < 1) G.fx.add.emit(wp.x, wp.y, wp.z, 0, 0, 0, 0.25, 0.35, 0.05, 1, 0.75, 0.45, 0.8, 0, 2); // propulsion de la pièce
      if (on && k >= 1 && !p.docked) { p.docked = true; p.m.position.copy(p.home); p.m.quaternion.copy(p.homeQ); if (!this.dockedGrp?.has(p.grp)) { (this.dockedGrp ||= new Set()).add(p.grp); G.fx.sparks(tw, 6, [1, 0.85, 0.5], 3, 0.25, 0.12); G.audio.play('webhit', 0.6); } }
    }
    if (!left) { this.suit = on; this.suitAnim = null; this.dockedGrp = null; for (const p of this.pieces) p.docked = false; this.applySuit(true); this.flying = !!on && !this.ground; this.G.hud.toast(on ? 'Armure en ligne' : 'Mode Stark'); }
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
  palm(side, out) { return this.wpos(this.rig['hand' + side], out); }
  update(dt, I) {
    const G = this.G; this.t += dt; this.heal(dt);
    for (const k of ['cdMis', 'cdLaser', 'cdSlam', 'repCd']) this[k] = Math.max(0, this[k] - dt);
    if (I.hit.armor) this.toggleSuit();
    const on = this.suit > 0.5 && this.suitAnim == null;
    if (!(this.beamT > 0 || this.laserT > 0)) this.energy = Math.min(1, this.energy + dt * 0.07 * this.enMul());
    const jet = G.audio.loop('jet');
    if (!on) { // Tony à pied, ou en chute libre (armure retirée en vol : il garde sa trajectoire, Hero.walk ne freine pas en l'air)
      jet.set(0); const hs = this.walk(dt, I, 5.5, 8.5); if (I.hit.jump) this.jump(7); if (I.hit.attack) this.melee(8, 1.9, 4); this.integrate(dt);
      this.animate(dt, { mode: this.ground ? (hs > 0.5 ? 'run' : 'idle') : 'air' }); this.jetGlow(0); this.root.updateMatrixWorld(true); this.animSuit(dt); return;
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
    // décollage depuis le sol (2026-12-15) : 0,3 s accroupi, réacteurs des bottes qui montent en puissance et soulèvent la poussière, puis poussée verticale
    if (!this.flying && !this.takeoffT && this.ground && I.hit.jump) { this.takeoffT = 0.3; G.audio.play('repulsor'); }
    if (this.takeoffT > 0) {
      this.takeoffT -= dt; const k = clamp(1 - this.takeoffT / 0.3, 0, 1);
      this.vel.x = damp(this.vel.x, 0, 8, dt); this.vel.z = damp(this.vel.z, 0, 8, dt); this.integrate(dt);
      jet.set(0.25 + k * 0.6, 0.5 + k); this.jetGlow(0.1 + k * 0.5);
      G.fx.dust(this.pos, 2, 3 + k * 6, 1.2); G.fx.sparks(this.pos, 2, [0.7, 0.9, 1], 4 + k * 6, 0.3, 0.2);
      if (this.takeoffT <= 0) {
        this.takeoffT = 0; this.flying = true; this.ground = false; this.vel.y = 26;
        G.fx.ring(V().copy(this.pos).setY(this.pos.y + 0.1), 7, 0.5, [0.8, 0.92, 1]); G.fx.dust(this.pos, 16, 9, 2.2); G.rig.shake(0.5); G.audio.play('whoosh', 0.8);
      }
      this.animate(dt, { mode: 'land' }); this.root.updateMatrixWorld(true); this.animSuit(dt); return;
    }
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
    this.root.updateMatrixWorld(true); this.animSuit(dt);
  }
  enMul() { return 1; }
  fly(dt, I, jet) {
    const G = this.G, f = this.camFwd(t1), boost = I.down.boost && this.energy > 0.02;
    const top = (boost ? 170 : 55) * this.speedMul;
    const wish = t2.set(0, 0, 0);
    const brake = I.ay < 0; if (I.ay > 0) wish.addScaledVector(f, I.ay); // S : freinage seulement
    if (I.ax) wish.add(t3.set(Math.cos(G.camYaw), 0, -Math.sin(G.camYaw)).multiplyScalar(I.ax));
    if (I.down.jump) wish.y += 1; if (I.down.descend) wish.y -= 1;
    if (wish.lengthSq() > 1) wish.normalize();
    const target = wish.multiplyScalar(top);
    const k = wish.lengthSq() > 0.01 ? (boost ? 1.4 : 1.8) : 1.2; // inertie : l'armure prend de la vitesse en ~1 s, freine en ~1,5 s
    const prevYaw = Math.atan2(this.vel.x, this.vel.z);
    if (brake) this.steerVel(target.set(0, 0, 0), 0, 2.2, dt); else this.steerVel(target, wish.lengthSq() > 0.01 ? k * 1.5 : 0, k, dt);
    if (boost) this.energy = Math.max(0, this.energy - dt * 0.035);
    this.integrate(dt, 0, { noGrav: true });
    const sp = this.vel.length();
    if (this.wallHit > 25) { G.fx.sparks(this.pos, 30, [1, 0.8, 0.5], 10, 0.5, 0.3); G.rig.shake(0.8); G.audio.play('crash'); this.damage(this.wallHit * 0.3); this.vel.multiplyScalar(0.3); }
    this.wallHit = 0;
    // supersonique : bang et onde
    if (sp > 120 && !this.boomed) { this.boomed = true; G.audio.play('sonic'); G.fx.ring(V().copy(this.pos).setY(this.pos.y + 1), 25, 0.7, [0.8, 0.9, 1]); G.rig.shake(0.6); G.hud.bigText('Mach 1'); }
    if (sp < 100) this.boomed = false;
    // cap : le corps suit la vitesse (vol) ou la caméra (stationnaire)
    const hs = Math.hypot(this.vel.x, this.vel.z), cr = this.flyMode(hs);
    this.yawVel = this.yawVel ? hs > 5 : hs > 9; // hystérésis : cap de la vitesse ou de la caméra
    const yawT = this.yawVel ? Math.atan2(this.vel.x, this.vel.z) : G.camYaw + Math.PI;
    let dy = Math.atan2(Math.sin(yawT - this.yaw), Math.cos(yawT - this.yaw));
    this.yaw = dampA(this.yaw, yawT, hs > 8 ? 5 : 6, dt);
    const turn = hs > 8 ? Math.atan2(Math.sin(Math.atan2(this.vel.x, this.vel.z) - prevYaw), Math.cos(Math.atan2(this.vel.x, this.vel.z) - prevYaw)) / dt : 0;
    this.bank = damp(this.bank, clamp(turn * 0.35 * clamp(hs / 30, 0, 1), -1, 1), 4, dt); void dy;
    jet.set(0.15 + clamp(sp / 170, 0, 1) * 0.5 + (boost ? 0.15 : 0), 0.4 + sp / 120);
    this.jetGlow(0.3 + clamp(sp / 100, 0, 1) * 0.35); // halos des réacteurs atténués (2026-12-15)
    // traînées des propulseurs
    // traînées des propulseurs : les particules gardent 90 % de la vitesse du héros (elles restent collées aux réacteurs au lieu
    // d'être semées tous les 5 m à Mach 1) et sortent vers l'arrière ; une par réacteur et par image, étalées sur le trajet de l'image
    const back = t1.copy(this.vel).multiplyScalar(-1 / Math.max(sp, 1));
    for (let i = 0; i < 4; i++) { const j = this.jets[i]; this.wpos(j, t3); for (let k = 0; k < 1; k++) { const a = k * 0.5 * dt; G.fx.add.emit(t3.x - this.vel.x * a, t3.y - this.vel.y * a, t3.z - this.vel.z * a, this.vel.x * 0.9 + back.x * 6 + (Math.random() - 0.5), this.vel.y * 0.9 + back.y * 6 - (i < 2 ? 2 : 0.6), this.vel.z * 0.9 + back.z * 6 + (Math.random() - 0.5), 0.16, i < 2 ? 0.3 : 0.18, 0.03, 0.75, 0.93, 1, 0.5, 0, 0); } }
    if (sp > 110) for (let i = 0; i < 2; i++) G.fx.smoke.emit(this.pos.x + (Math.random() - 0.5) * 1.5, this.pos.y + 1 + (Math.random() - 0.5) * 1.5, this.pos.z + (Math.random() - 0.5) * 1.5, this.vel.x * 0.75, this.vel.y * 0.75, this.vel.z * 0.75, 0.35, 0.8, 2.6, 0.9, 0.93, 1, 0.14, 0, 0); // cône de vapeur qui accompagne
    // atterrissage : au sol, lent, sans monter
    if (this.ground && !I.down.jump && (sp < 14 || I.down.descend)) { this.flying = false; if (sp > 18) this.onLand(sp); return 'idle'; }
    return cr ? 'fly' : 'hover';
  }
  onLand(v) { if (this.suit < 0.5 || this.suitAnim != null) return super.onLand(v); // Tony sans armure : roulade ou réception
    if (v > 18) { this.G.fx.ring(this.pos, 6 + v * 0.1, 0.5, [1, 0.9, 0.7]); this.G.fx.dust(this.pos, 12, 8, 3); this.G.audio.play('land', 1); this.G.rig.shake(0.5); this.landT = 0.6; } }
  jetGlow(k) { for (const j of this.jets) j.material.opacity = damp(j.material.opacity, k, 10, 1 / 60); }
  repulsor(precise) {
    const G = this.G; this.repCd = precise ? 0.28 : 0.2; this.repT = 0.35; this.energy = Math.max(0, this.energy - 0.025);
    const from = this.palm(this.repSide = this.repSide === 'R' ? 'L' : 'R', V()), to = this.aimPoint(220);
    G.fx.beam(from, to, 0.1, 0x8fb8c8, 0.1, this.pos); G.fx.sparks(to, 8, [0.5, 0.62, 0.68], 8, 0.35, 0.2); G.audio.play('repulsor');
    G.combat.hit(to, 2.2, 32 * this.dmgMul(), t1.subVectors(to, from).normalize().multiplyScalar(14), this, 'energy');
    G.world.react?.(to, 2.2, 14);
  }
  dmgMul() { return 1; }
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
      const from = this.wpos(this.uni, t1).clone(), to = this.aimPoint(260);
      G.fx.beam(from, to, 0.34 + Math.random() * 0.06, 0x9ab8c4, 0.07, this.pos); G.fx.sparks(to, 4, [0.55, 0.65, 0.7], 10, 0.3, 0.3); G.rig.shake(0.05);
      G.combat.hit(to, 3, 140 * dt * this.dmgMul(), t2.subVectors(to, from).normalize().multiplyScalar(6), this, 'energy');
      G.world.react?.(to, 3, 18);
    }
    if (this.laserT > 0) { // laser du poignet : balaye en suivant la visée
      this.laserT -= dt; this.energy = Math.max(0, this.energy - dt * 0.05);
      const from = this.palm('L', V()), to = this.aimPoint(120);
      G.fx.beam(from, to, 0.04, 0xff5a3a, 0.07, this.pos); G.fx.sparks(to, 3, [1, 0.5, 0.3], 4, 0.3, 0.2);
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
