/* Doctor Strange : lévitation grâce à la cape (Espace : s'élever, vol lent et précis), rayons mystiques (clic),
   portail (1 : ouvre un anneau d'étincelles vers le point visé, jusqu'à 400 m, et le traverse), bouclier de mandala
   (2 maintenu : bloque et renvoie les tirs), liens de Cyttorak (3 : ligote les ennemis visés), Œil d'Agamotto (F : retour
   5 secondes en arrière, santé rendue). */
import * as THREE from 'three';
import { Hero } from './Hero.js';
import { makeBody, mats, paintTex, weaveTex, face } from './body.js';
import { Cape } from './cape.js';
import { V, clamp, damp, canvas } from '../core/util.js';

const t1 = V(), t2 = V(), t3 = V();
// tunique : tissu bleu nuit, bandes croisées sur la poitrine, liseré doré, broderies (u = 0,5 devant ; haut du dessin = taille)
const tunicTex = () => paintTex(512, 256, (g, W, H, bump) => {
  if (!bump) { g.fillStyle = '#1b2a5a'; g.fillRect(0, 0, W, H); g.globalAlpha = 0.12; for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? '#000' : '#4a5a9a'; g.fillRect(Math.random() * W, Math.random() * H, 3, 1); } g.globalAlpha = 1; }
  const band = (x0, x1, col, b) => { g.strokeStyle = bump ? b : col; g.lineWidth = bump ? 26 : 24; g.beginPath(); g.moveTo(x0 * W, H * 0.15); g.lineTo(x1 * W, H * 0.85); g.stroke(); };
  band(0.38, 0.62, '#16224a', '#c0c0c0'); band(0.62, 0.38, '#16224a', '#c0c0c0'); // bandes croisées
  if (!bump) { g.strokeStyle = '#c9a03a'; g.lineWidth = 2; for (const [a, b] of [[0.38, 0.62], [0.62, 0.38]]) for (const o of [-12, 12]) { g.beginPath(); g.moveTo(a * W + o, H * 0.15); g.lineTo(b * W + o, H * 0.85); g.stroke(); } }
  g.strokeStyle = bump ? '#d8d8d8' : 'rgba(201,160,58,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, H * 0.06); g.lineTo(W, H * 0.06); g.stroke(); // liseré de taille
});
const sleeveTex = () => paintTex(128, 256, (g, W, H, bump) => { if (!bump) { g.fillStyle = '#1b2a5a'; g.fillRect(0, 0, W, H); } g.strokeStyle = bump ? '#b0b0b0' : 'rgba(10,16,40,.6)'; g.lineWidth = 2; for (let y = 0; y < H; y += 18) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + 6, W * 0.7, y - 6, W, y); g.stroke(); } }, [2, 1]);
const wrapTex = (base) => paintTex(64, 256, (g, W, H, bump) => { if (!bump) { g.fillStyle = base; g.fillRect(0, 0, W, H); } g.strokeStyle = bump ? '#262626' : 'rgba(10,6,2,.6)'; g.lineWidth = 3; for (let y = -W; y < H + W; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + 12); g.stroke(); } }, [2, 1]);
function mandalaTex() {
  const c = canvas(256, 256), g = c.getContext('2d'); g.translate(128, 128); g.strokeStyle = '#ffb347'; g.shadowColor = '#ff8a20'; g.shadowBlur = 10;
  for (const r of [120, 100, 70, 40]) { g.lineWidth = r === 120 ? 5 : 3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(40, 0); g.lineTo(100, 0); g.stroke(); g.beginPath(); g.moveTo(70, -20); g.lineTo(100, 0); g.lineTo(70, 20); g.stroke(); }
  for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.strokeRect(-60, -60, 120, 120); }
  g.font = '16px serif'; g.fillStyle = '#ffc070'; for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); g.fillText('ᚱᛟᛞᚨ'[i % 4], 104, 5); } // glyphes sur l'anneau extérieur
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Strange extends Hero {
  build() {
    // tenue (2026-12-15) : tunique à bandes croisées et liseré doré, manches plissées, avant-bras bandés, ceinture à médaillons, Œil d'Agamotto en relief
    const tt = tunicTex(), sl = sleeveTex(), wb = wrapTex('#3a2a20'), wk = wrapTex('#2a1c14');
    const tunic = mats.suit(0xffffff, { map: tt.map, bump: tt.bump, bumpScale: 1.5, r: 0.75, cc: 0.05 }), sleeve = mats.suit(0xffffff, { map: sl.map, bump: sl.bump, bumpScale: 1.2, r: 0.75, cc: 0.05 });
    const wrapA = mats.suit(0xffffff, { map: wb.map, bump: wb.bump, bumpScale: 2, r: 0.85, cc: 0 }), wrapL = mats.suit(0xffffff, { map: wk.map, bump: wk.bump, bumpScale: 2, r: 0.85, cc: 0 });
    const skin = mats.skin(0xe0b090), gold = mats.metal(0xc9a03a), pants = mats.cloth(0x14141a);
    const zone = { torso: tunic, pec: tunic, shoulder: sleeve, arm: sleeve, fore: wrapA, hand: skin, head: skin, jaw: skin, neck: skin, hips: pants, thigh: pants, shin: wrapL, foot: mats.cloth(0x2a1c14) };
    const r = makeBody((z) => zone[z]);
    face(r, skin, 0x222020);
    const hairM = mats.cloth(0x222020, { r: 0.6 }), grey = mats.cloth(0xb0a8a0, { r: 0.6 });
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12, 0, Math.PI * 2, 0, 1.3), hairM); hair.position.set(0, 0.118, -0.005); hair.scale.set(1, 1, 1.06); r.head.add(hair);
    const swept = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), hairM); swept.scale.set(1.7, 0.55, 1.2); swept.position.set(0, 0.2, 0.03); swept.rotation.x = 0.3; r.head.add(swept); // mèche relevée en arrière
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), grey); w.scale.set(0.5, 1.1, 1); w.position.set(s * 0.093, 0.13, 0.03); r.head.add(w); } // tempes grises
    const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 10), hairM); goatee.rotation.x = Math.PI; goatee.position.set(0, 0.02, 0.098); r.head.add(goatee);
    const mous = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 6, 12, Math.PI), hairM); mous.position.set(0, 0.066, 0.102); r.head.add(mous);
    // Œil d'Agamotto : amande dorée à paupières, pierre verte
    const eyeS = new THREE.Shape(); eyeS.moveTo(-0.045, 0); eyeS.quadraticCurveTo(0, 0.04, 0.045, 0); eyeS.quadraticCurveTo(0, -0.04, -0.045, 0);
    const eye = new THREE.Mesh(new THREE.ExtrudeGeometry(eyeS, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }), gold); eye.position.set(0, 0.36, 0.152); eye.rotation.x = -0.18; r.chest.add(eye);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 8, 20), gold); ring.position.z = 0.013; eye.add(ring);
    this.gem = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), mats.glow(0x30ff70, 2)); this.gem.position.z = 0.014; eye.add(this.gem);
    for (const s of [-1, 1]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.2, 6), gold); ch.position.set(s * 0.07, 0.43, 0.12); ch.rotation.z = s * 0.7; r.chest.add(ch); } // chaîne
    // ceinture : écharpe ocre en deux épaisseurs, médaillons dorés
    const sashM = mats.cloth(0x8a6a3a, { r: 0.8 });
    for (const [y, k] of [[0.15, 1], [0.1, 0.96]]) { const sash = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 28), sashM); sash.rotation.x = Math.PI / 2; sash.scale.set(1.25 * k, 0.85 * k, 1.4); sash.position.y = y; r.hips.add(sash); }
    for (const a of [-0.5, 0, 0.5]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 16).rotateX(Math.PI / 2), gold); m.position.set(Math.sin(a) * 0.19, 0.15, Math.cos(a) * 0.135); m.rotation.y = a; r.hips.add(m); }
    // col haut de la cape, agrafes dorées
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.17, 18, 1, true, Math.PI * 0.3, Math.PI * 1.4), mats.cloth(0x8a1a1a, { side: THREE.DoubleSide })); collar.position.set(0, 0.55, -0.02); r.chest.add(collar); // ouvert devant (θ = 0 : face avant)
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 14), gold); c.position.set(s * 0.12, 0.47, 0.1); r.chest.add(c); }
    // sceaux lumineux dans les mains pendant les sorts
    const mt = mandalaTex(); this.mandala = mt; this.sigils = [];
    for (const side of ['L', 'R']) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.22, 32), new THREE.MeshBasicMaterial({ map: mt, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); s.position.set(0, -0.1, 0.06); s.userData.noLod = true; r['hand' + side].add(s); this.sigils.push(s); }
    return r;
  }
  constructor(G, def) {
    super(G, def); this.capeObj = new Cape(G, 0x8a1a1a, { h: 1.55, w: 1.1, width: 0.42, rough: 0.65, bump: weaveTex('#808080', '#c0c0c0', 30, [3, 3]).bump }); this.castT = 0; this.castPose = 0; this.bound = []; this.flying = false; this.energy = 1; this.cdPortal = 0; this.cdBind = 0; this.cdEye = 0; this.hist = [];
    const sm = new THREE.MeshBasicMaterial({ map: this.mandala, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.shield = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), sm); this.shield.visible = false; this.shield.userData.noLod = true; G.scene.add(this.shield);
    this.portals = []; for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); p.visible = false; const disc = new THREE.Mesh(new THREE.CircleGeometry(1.75, 48), new THREE.MeshBasicMaterial({ map: this.mandala, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); disc.userData.noLod = true; p.add(disc); G.scene.add(p); this.portals.push(p); } // anneau d'étincelles et mandala tournant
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
    const shieldOn = !!I.down.p2 && this.energy > 0.02; // !! : visible = undefined serait dessiné (Three ne cache que false)
    if (shieldOn) { this.energy -= dt * 0.15; } else this.energy = Math.min(1, this.energy + dt * 0.12);
    this.shield.visible = shieldOn;
    if (I.down.attack && (this.boltCd = (this.boltCd || 0) - dt) <= 0) this.bolt();
    if (I.hit.p1 && !this.cdPortal) this.portal();
    if (I.hit.p3 && !this.cdBind) this.bind();
    if (I.hit.special && !this.cdEye) this.rewind();
    let mode;
    if (!this.flying && I.hit.jump) { this.flying = true; this.vel.y = 6; G.audio.play('magic'); }
    if (this.flying) { const hs = this.flyStep(dt, I, 22, 48, 2); mode = this.flyMode(hs, 10, 7) ? 'fly' : 'hover'; if (this.ground && !I.down.jump && (hs < 6 || I.down.descend)) this.flying = false; }
    else { const hs = this.walk(dt, I, 6.5, 10); this.integrate(dt); mode = this.ground ? (hs > 0.5 ? 'run' : 'idle') : 'air'; if (!this.ground && this.vel.y < -8) this.flying = true; }
    // lévitation immobile : en lotus ; ouverture d'un portail : les deux mains tracent un cercle
    if (mode === 'hover' && this.vel.length() < 2 && !shieldOn && !I.down.attack && this.castPose <= 0) mode = 'lotus';
    this.castPose = Math.max(0, this.castPose - dt); const cp = Math.sin(this.t * 9) * 0.35;
    const adj = this.castPose > 0 ? { armL: [-1.7 + cp, 0, -0.35 + cp], armR: [-1.7 - cp, 0, 0.35 + cp], foreL: [-0.5, 0, 0], foreR: [-0.5, 0, 0], handL: [-1, 0, 0], handR: [-1, 0, 0] } : null;
    this.animate(dt, { mode, flyK: 0.7, aimL: shieldOn ? 1 : 0, aimR: I.down.attack ? 1 : 0, palm: true, adj });
    // sceaux dans les mains : main droite pendant les sorts, main gauche avec le bouclier
    this.castT = Math.max(0, this.castT - dt);
    const sR = I.down.attack || this.castT > 0 || this.castPose > 0 ? 1 : 0, sL = shieldOn || this.castPose > 0 ? 1 : 0;
    this.sigils[0].material.opacity = damp(this.sigils[0].material.opacity, sL * 0.9, 12, dt); this.sigils[1].material.opacity = damp(this.sigils[1].material.opacity, sR * 0.9, 12, dt);
    this.sigils[0].rotation.z += dt * 3; this.sigils[1].rotation.z -= dt * 3;
    this.gem.material.emissiveIntensity = 2 + (this.cdEye > 17 ? 6 : 0) + Math.sin(this.t * 3) * 0.5;
    this.drawBinds(dt);
    if (shieldOn) { const f = this.camFwd(t1); this.shield.position.copy(this.pos).setY(this.pos.y + 1.3).addScaledVector(f, 1.1); this.shield.lookAt(t2.copy(this.shield.position).add(f)); this.shield.rotateZ(G.t * 2); }
    for (const p of this.portals) if (p.visible) { p.userData.t -= dt; p.rotation.z += dt * 4; p.scale.setScalar(Math.min(1, (1.2 - p.userData.t) * 3)); if (Math.random() < 0.6) { const a = Math.random() * 6.28; t1.set(Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0).applyQuaternion(p.quaternion).add(p.position); G.fx.add.emit(t1.x, t1.y, t1.z, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 0.4, 0.3, 0.05, 1, 0.6, 0.2, 1, 3, 0.5); } if (p.userData.t <= 0) p.visible = false; }
    this.capeObj.update(dt, this.rig.chest, this.vel, this.yaw, this.flying ? 'fly' : 'normal');
  }
  // liens de Cyttorak : trois bandes lumineuses qui tournent autour de chaque ennemi ligoté
  drawBinds(dt) {
    const G = this.G;
    for (let i = this.bound.length - 1; i >= 0; i--) {
      const b = this.bound[i]; b.left -= dt; if (b.left <= 0 || b.t.dead) { this.bound.splice(i, 1); continue; }
      const c = b.t.center(t1);
      for (let k = 0; k < 3; k++) { const y = c.y - 0.6 + k * 0.55, R = 0.75, a0 = this.t * (k % 2 ? 3 : -3); let px = c.x + Math.cos(a0) * R, pz = c.z + Math.sin(a0) * R;
        for (let j = 1; j <= 12; j++) { const a = a0 + j / 12 * Math.PI * 2, x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R; G.fx.bolt(t2.set(px, y, pz), t3.set(x, y, z), [1, 0.6, 0.2], 1, 0); px = x; pz = z; } }
    }
  }
  aim(max) { const G = this.G, d = G.cam.getWorldDirection(t1), h = G.world.col.ray(G.cam.position, d, max, true); return h ? V(h.x + h.nx * 1.5, h.y + Math.max(0, h.ny) * 0.2, h.z + h.nz * 1.5) : V().copy(G.cam.position).addScaledVector(d, max); }
  bolt() {
    const G = this.G; this.boltCd = 0.3; const from = this.wpos(this.rig.handR, V()), to = this.aim(120);
    G.fx.arc(from, to, [1, 0.55, 0.15], 12, 0.6, 0.5); G.fx.beam(from, to, 0.025, 0xffb050, 0.08, this.pos); G.fx.sparks(to, 12, [1, 0.6, 0.2], 6, 0.3, 0.3); G.fx.ring(to, 1.2, 0.25, [1, 0.6, 0.2], t2.subVectors(to, from).normalize().clone()); G.audio.play('magic', 0.6); this.castT = 0.4;
    G.combat.hit(to, 2, 28, V(0, 4, 0), this, 'energy');
  }
  portal() {
    const G = this.G; this.cdPortal = 3; const to = this.aim(400); to.y = Math.max(to.y, G.world.floor(to.x, to.z, to.y + 1));
    const f = this.camFwd(t1).setY(0).normalize(), a = this.portals[0], b = this.portals[1];
    a.position.copy(this.pos).setY(this.pos.y + 1.6).addScaledVector(f, 1.5); a.lookAt(t2.copy(a.position).add(f)); b.position.copy(to).setY(to.y + 1.6); b.quaternion.copy(a.quaternion);
    for (const p of [a, b]) { p.visible = true; p.userData.t = 1.2; }
    this.castPose = 0.7; G.audio.play('magic'); setTimeout(() => { this.pos.copy(to); this.vel.set(0, 0, 0); G.rig.first = true; G.fx.sparks(t2.copy(to).setY(to.y + 1), 30, [1, 0.6, 0.2], 6, 0.6, 0.3); }, 350);
  }
  bind() {
    const G = this.G; this.cdBind = 5; const o = G.cam.position, d = G.cam.getWorldDirection(t1).clone(); let n = 0;
    for (const t of G.combat.targets) { if (t.dead || t.friendly) continue; const c = t.center(V()); const v = c.clone().sub(o); if (v.length() < 70 && v.normalize().dot(d) > 0.85) { t.stun?.(6); t.web?.(6); this.bound.push({ t, left: 6 }); G.fx.arc(this.wpos(this.rig.handR, V()), c, [1, 0.6, 0.2], 10, 0.8, 0.5); n++; } }
    this.castT = 0.6;
    G.audio.play('magic'); if (!n) G.hud.toast('Aucun ennemi visé');
  }
  rewind() {
    const G = this.G, k = this.hist[0]; this.cdEye = 20; if (!k) return;
    G.fx.sparks(t1.copy(this.pos).setY(this.pos.y + 1), 30, [0.3, 1, 0.5], 5, 0.6, 0.3); for (let j = 0; j < 4; j++) { G.fx.ring(t1.copy(this.pos).setY(this.pos.y + 0.3 + j * 0.5), 2 + j * 0.4, 0.8, [0.3, 1, 0.5]); G.fx.ring(t1.copy(k.p).setY(k.p.y + 0.3 + j * 0.5), 2 + j * 0.4, 0.8, [0.3, 1, 0.5]); } this.castT = 0.8; this.castPose = 0.6; /* anneaux verts au départ et à l'arrivée */
    this.pos.copy(k.p); this.vel.set(0, 0, 0); this.hp = Math.min(this.maxHp, Math.max(k.hp, this.hp) + this.maxHp * 0.5); this.hist.length = 0; G.rig.first = true;
    G.slow(0.3, 1.2); G.audio.play('magic'); G.hud.bigText('Œil d’Agamotto');
  }
}
