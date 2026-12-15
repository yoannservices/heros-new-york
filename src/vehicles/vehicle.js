/* Batmobile et Batmoto : modèles détaillés (carrosserie extrudée, pneus tournés, jantes à branches, habitacle avec
   écran en CanvasTexture), arrivée en pilote automatique quand Batman appelle (B), conduite arcade : accélération,
   boost à postcombustion (Maj), frein à main et dérapage (Espace), saut (1, Batmobile), canons (clic, Batmobile). */
import * as THREE from 'three';
import { V, clamp, damp, dampA, kmh, canvas, glowSprite } from '../core/util.js';

const t1 = V(), t2 = V(), t3 = V();
const DEFS = {
  batmobile: { name: 'Batmobile', r: 1.5, len: 5.6, max: 72, boostMax: 100, acc: 20, eye: [0, 1.24, -0.55], seat: [0, 0.42, -0.25], dist: 8, height: 2.4 },
  batmoto: { name: 'Batmoto', r: 0.8, len: 2.8, max: 68, boostMax: 92, acc: 24, eye: [0, 1.45, -0.35], seat: [0, 0.62, -0.25], dist: 5.5, height: 1.9 },
};
const paint = () => new THREE.MeshPhysicalMaterial({ color: 0x1c1d21, metalness: 0.6, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.5 });
const armorM = () => new THREE.MeshPhysicalMaterial({ color: 0x2b2d32, metalness: 0.55, roughness: 0.55 });

function tire(R, W) { // pneu tourné (bandes de roulement), axe x
  const pts = []; const n = 14;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI; pts.push(new THREE.Vector2(R * 0.72 + Math.cos(a) * R * 0.28 + (i % 2 ? 0.012 : 0), Math.sin(a) * W / 2)); }
  const g = new THREE.LatheGeometry(pts, 28); g.rotateZ(Math.PI / 2); return g;
}
function wheel(R, W, spokes, rimC) {
  const g = new THREE.Group(), rub = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92 }), rim = new THREE.MeshPhysicalMaterial({ color: rimC, metalness: 0.9, roughness: 0.3, clearcoat: 0.6 });
  g.add(new THREE.Mesh(tire(R, W), rub));
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.7, W * 0.85, 24, 1, true).rotateZ(Math.PI / 2), rim); g.add(barrel);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.16, R * 0.16, W * 0.9, 12).rotateZ(Math.PI / 2), rim); g.add(hub);
  for (let i = 0; i < spokes; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(W * 0.3, R * 0.56, R * 0.09), rim); s.position.y = R * 0.36; const p = new THREE.Group(); p.rotation.x = (i / spokes) * Math.PI * 2; p.add(s); s.rotation.x = 0.25; g.add(p); }
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.45, R * 0.45, 0.03, 20).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.8, roughness: 0.35 })); g.add(disc);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(0.08, R * 0.3, R * 0.22), new THREE.MeshStandardMaterial({ color: 0xb02020, roughness: 0.4 })); cal.position.set(0, R * 0.32, 0); g.add(cal);
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return g;
}
// profil latéral extrudé (x = longueur vers l'avant, y = hauteur), centré sur la largeur
function extrude(pts, width, mat, bevel = 0.04) {
  const sh = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); // profil le long de +z
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}

function batmobile(V0) {
  const g = new THREE.Group(), P = paint(), A = armorM(), dark = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.6 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0e14, metalness: 0.2, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false });
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfefff, emissiveIntensity: 2.5 }), tail = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2020, emissiveIntensity: 2 });
  head.userData.noLod = tail.userData.noLod = true;
  // coque basse : nez plongeant, capot, habitacle, pont arrière (profil z/y)
  g.add(extrude([[-2.7, 0.35], [2.75, 0.32], [2.85, 0.55], [1.4, 0.8], [0.45, 0.95], [-0.2, 1.0], [-1.05, 1.0], [-1.9, 1.02], [-2.75, 0.95]], 1.7, P)); // habitacle sous la verrière : l'œil du pilote est au-dessus de la coque
  // flancs blindés inclinés et ailes au-dessus des roues
  for (const s of [-1, 1]) {
    const side = extrude([[-2.6, 0.3], [2.4, 0.3], [2.1, 0.75], [-2.2, 0.85]], 0.35, A); side.position.x = s * 1.0; side.rotation.z = s * 0.12; g.add(side);
    const fend = extrude([[1.0, 0.55], [2.6, 0.5], [2.4, 0.85], [1.3, 0.95]], 0.5, P); fend.position.set(s * 1.05, 0.05, 0); g.add(fend);
    const rf = extrude([[-2.75, 0.62], [-0.9, 0.62], [-1.1, 1.18], [-2.6, 1.12]], 0.62, A); rf.position.set(s * 1.05, 0, 0); g.add(rf);
    const fin = extrude([[-2.9, 1.05], [-1.6, 1.1], [-2.6, 1.65], [-3.05, 1.6]], 0.08, P); fin.position.set(s * 0.72, 0, 0); g.add(fin); // ailerons arrière
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.9), A); blade.position.set(s * 0.6, 0.45, 2.75); blade.rotation.y = s * 0.2; g.add(blade);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.05), head); hl.position.set(s * 0.6, 0.6, 2.68); hl.rotation.y = s * -0.15; g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.05), tail); tl.position.set(s * 0.9, 0.95, -2.8); g.add(tl);
  }
  const hatch = new THREE.Group(); hatch.position.set(0, 1.0, -1.4); g.add(hatch); // charnière à l'arrière : la verrière se lève par l'avant
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass); canopy.scale.set(0.85, 0.5, 1.5); canopy.position.set(0, 0, 1.1); hatch.add(canopy);
  // turbine arrière + postcombustion
  const turb = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.6, 18, 1, true).rotateX(Math.PI / 2), A); turb.position.set(0, 0.85, -2.85); g.add(turb);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.28, 18), new THREE.MeshStandardMaterial({ color: 0x331100, emissive: 0xff7020, emissiveIntensity: 1.5 })); core.position.set(0, 0.85, -3.1); core.rotation.y = Math.PI; core.material.userData.noLod = true; g.add(core);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.2, 14, 1, true).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); flame.position.set(0, 0.85, -4.2); g.add(flame);
  // canons sous le nez
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 10).rotateX(Math.PI / 2), dark); c.position.set(s * 0.35, 0.42, 2.6); g.add(c); }
  // habitacle : siège, volant, écran
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.55), dark); seat.position.set(0, 0.5, -0.35); g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.1), dark); back.position.set(0, 0.85, -0.65); back.rotation.x = -0.25; g.add(back);
  const wheelS = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 20), dark); wheelS.position.set(0, 0.86, 0.05); wheelS.rotation.x = -1.0; g.add(wheelS);
  const dc = canvas(256, 128), dTex = new THREE.CanvasTexture(dc); dTex.colorSpace = THREE.SRGBColorSpace;
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.3), new THREE.MeshBasicMaterial({ map: dTex, polygonOffset: true, polygonOffsetFactor: -2 })); dash.position.set(0, 0.97, 0.42); dash.rotation.x = -1.0; g.add(dash);
  const wheels = [];
  for (const [x, z, R, W] of [[-1.15, 1.85, 0.5, 0.42], [1.15, 1.85, 0.5, 0.42], [-1.2, -1.75, 0.66, 0.6], [1.2, -1.75, 0.66, 0.6]]) { const w = wheel(R, W, 6, 0x2c2e33); const piv = new THREE.Group(); piv.position.set(x, R, z); piv.add(w); g.add(piv); wheels.push({ piv, w, R, front: z > 0 }); }
  g.traverse((m) => { if (m.isMesh && m.material !== glass) m.castShadow = true; });
  return { g, wheels, flame, dash: { c: dc, t: dTex }, wheelS, hatch };
}

function batmoto() {
  const g = new THREE.Group(), P = paint(), A = armorM(), dark = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.6 });
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfefff, emissiveIntensity: 2.5 }); head.userData.noLod = true;
  // nacelle avant (couvre la roue avant), corps central, selle, coque arrière
  g.add(extrude([[0.3, 0.35], [1.45, 0.4], [1.5, 0.75], [1.2, 1.05], [0.5, 0.95]], 0.5, A));
  g.add(extrude([[-0.9, 0.5], [0.5, 0.45], [0.6, 0.85], [-0.2, 0.92], [-0.8, 0.82]], 0.36, P));
  g.add(extrude([[-1.45, 0.6], [-0.75, 0.55], [-0.75, 0.92], [-1.25, 0.95]], 0.42, A));
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.6), dark); seat.position.set(0, 0.95, -0.35); g.add(seat);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.04), dark); bar.position.set(0, 1.0, 0.75); g.add(bar);
  for (const s of [-1, 1]) { const gr = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8).rotateZ(Math.PI / 2), dark); gr.position.set(s * 0.42, 1.0, 0.75); g.add(gr); }
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.04), head); hl.position.set(0, 0.8, 1.52); g.add(hl);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1, 10, 1, true).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); flame.position.set(0, 0.65, -1.95); g.add(flame);
  const dc = canvas(256, 128), dTex = new THREE.CanvasTexture(dc); dTex.colorSpace = THREE.SRGBColorSpace;
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), new THREE.MeshBasicMaterial({ map: dTex, polygonOffset: true, polygonOffsetFactor: -2 })); dash.position.set(0, 1.08, 0.62); dash.rotation.x = -0.9; g.add(dash);
  const wheels = [];
  for (const [z, R, W] of [[1.0, 0.5, 0.36], [-1.0, 0.52, 0.42]]) { const w = wheel(R, W, 5, 0x2c2e33); const piv = new THREE.Group(); piv.position.set(0, R, z); piv.add(w); g.add(piv); wheels.push({ piv, w, R, front: z > 0 }); }
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return { g, wheels, flame, dash: { c: dc, t: dTex } };
}

export class Vehicle {
  constructor(G, kind) {
    this.G = G; this.kind = kind; this.def = DEFS[kind]; this.pos = V(); this.vel = V(); this.yaw = 0; this.spin = 0; this.steer = 0; this.lean = 0; this.pitch = 0;
    this.m = kind === 'batmobile' ? batmobile() : batmoto(); this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.body.add(this.m.g);
    this.root.visible = false; G.scene.add(this.root); this.ready = false; this.auto = false; this.driver = null; this.cdGun = 0; this.dashT = 0; this.ground = true; this.target = V(); this.open = 0; this.openTarget = 0; this.openTimer = 0;
  }
  get powers() {
    return this.kind === 'batmobile' ? [{ k: 'Clic', name: 'Canons', ready: clamp(1 - this.cdGun / 0.12, 0, 1) }, { k: '1', name: 'Saut', ready: this.ground ? 1 : 0 }, { k: 'Maj', name: 'Postcombustion', ready: 1 }, { k: 'E', name: 'Descendre', ready: 1 }]
      : [{ k: 'Maj', name: 'Postcombustion', ready: 1 }, { k: 'Espace', name: 'Frein à main', ready: 1 }, { k: 'E', name: 'Descendre', ready: 1 }];
  }
  hud() { const sp = Math.hypot(this.vel.x, this.vel.z); return { speed: sp, speedLines: clamp((sp - 40) / 50, 0, 0.7), status: this.def.name, cross: this.kind === 'batmobile' ? 'aim' : '' }; }
  camInfo() { const sp = Math.hypot(this.vel.x, this.vel.z); return { dist: this.def.dist + clamp(sp / 30, 0, 2.5), height: this.def.height, fovAdd: clamp(sp * 0.18, 0, 16), shoulder: 0, follow: 16, autoYaw: this.yaw + Math.PI }; }
  eye(out) { return out.set(...this.def.eye).applyAxisAngle(t3.set(0, 1, 0), this.yaw).add(this.pos); }
  hide() { this.root.visible = false; this.ready = false; this.auto = false; this.open = this.openTarget = 0; }
  /* appel : arrive par derrière en pilote automatique et suit Batman même s'il avance ; arrivée à sa hauteur, elle
     roule à côté de lui et Batman saute dedans tout seul (hero.board) */
  call(hero) {
    const G = this.G, p = hero.pos, back = t1.set(-Math.sin(hero.yaw), 0, -Math.cos(hero.yaw));
    if (!this.root.visible || this.pos.distanceTo(p) > 250) { // arrive par derrière, à 45 m ; déjà là : repart d'où elle est
      this.pos.copy(p).addScaledVector(back, 45); this.pos.y = G.world.floor(this.pos.x, this.pos.z, p.y + 1, 0.6);
      if (G.world.water(this.pos.x, this.pos.z)) { this.pos.copy(p).addScaledVector(back, 8); this.pos.y = G.world.floor(this.pos.x, this.pos.z, p.y + 1, 0.6); }
      this.yaw = hero.yaw; this.vel.set(0, 0, 0);
    }
    this.follow = hero; this.root.visible = true; this.auto = true; this.ready = false; this.boarding = false; this.openTarget = 0;
    this.G.audio.play('ok');
  }
  /* suivi (2026-12-15) : pile sous le héros (en l'air), à 3,2 m à sa droite (au sol), en douceur : vitesse voulue =
     celle du héros + rattrapage proportionnel à l'écart, puis lissée (pas d'à-coup). Quand il pique dessus, hero.board. */
  trail(dt) {
    const G = this.G, h = this.follow, hs = Math.hypot(h.vel.x, h.vel.z), d = this.def;
    if (this.boarding) { this.vel.multiplyScalar(Math.exp(-2.5 * dt)); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y = damp(this.pos.y, G.world.floor(this.pos.x, this.pos.z, this.pos.y + 1, 0.6), 8, dt); return; }
    const fwd = hs > 4 ? t1.set(h.vel.x / hs, 0, h.vel.z / hs) : t1.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)), tg = this.target;
    tg.set(h.pos.x, 0, h.pos.z); if (h.ground) { tg.x += fwd.z * 3.2; tg.z -= fwd.x * 3.2; }
    tg.y = G.world.floor(tg.x, tg.z, h.pos.y + 1, 0.6);
    const want = t2.set((tg.x - this.pos.x) * 3.2 + h.vel.x, 0, (tg.z - this.pos.z) * 3.2 + h.vel.z), ws = want.length(); if (ws > d.boostMax) want.multiplyScalar(d.boostMax / ws);
    this.vel.x = damp(this.vel.x, want.x, 5, dt); this.vel.z = damp(this.vel.z, want.z, 5, dt); this.vel.y = 0;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.pos.y = damp(this.pos.y, tg.y, 8, dt);
    G.world.col.push(this.pos, d.r, 1.4, 0.6); this.ground = true;
    const sp = Math.hypot(this.vel.x, this.vel.z); this.yaw = dampA(this.yaw, sp > 3 ? Math.atan2(this.vel.x, this.vel.z) : h.yaw, 6, dt);
    const hd = Math.hypot(h.pos.x - this.pos.x, h.pos.z - this.pos.z), dy = h.pos.y - this.pos.y;
    // au sol à côté d'elle : il monte d'un saut ; en l'air au-dessus d'elle et en descente (piqué ou chute) : il plonge dedans
    const walk = h.st === 'ground' && h.ground && hd < 4.2 && dy < 2.5, dive = (h.st === 'air' || h.st === 'glide') && !h.ground && hd < 5 && dy > 0.5 && dy < 16 && h.vel.y < -2;
    if (h.board && (walk || dive)) { this.boarding = true; this.ready = false; h.board(this, walk ? 'walk' : 'dive'); }
  }
  // place du pilote (repère monde)
  seatPos(out) { return out.set(...this.def.seat).applyAxisAngle(t3.set(0, 1, 0), this.yaw).add(this.pos); }
  enter(d) { this.driver = d; this.auto = false; this.ready = true; this.boarding = false; this.follow = null; }
  exit() { this.driver = null; this.vel.multiplyScalar(0.2); this.openTarget = 1; this.openTimer = 1.1; } // la verrière s'ouvre pour qu'il descende
  seat(hero) { // pilote assis
    hero.animate(1 / 60, { mode: 'sit', lean: this.kind === 'batmoto' ? -this.lean : 0 });
    hero.root.position.set(...this.def.seat).applyAxisAngle(t1.set(0, 1, 0), this.yaw).add(this.pos);
    hero.root.quaternion.copy(this.body.getWorldQuaternion(new THREE.Quaternion()));
    if (this.kind === 'batmoto') hero.rig.body.rotation.x = 0.55;
  }
  update(dt, I) {
    if (!this.root.visible) return;
    const G = this.G, d = this.def; this.cdGun = Math.max(0, this.cdGun - dt);
    this.open = damp(this.open, this.openTarget, 6, dt); if (this.m.hatch) this.m.hatch.rotation.x = -this.open * 1.1;
    if (this.openTimer > 0 && (this.openTimer -= dt) <= 0) this.openTarget = 0;
    let thr = 0, st = 0, hb = false, boost = false;
    const autoMove = this.auto && !this.driver;
    if (this.driver && I) { thr = I.ay; st = -I.ax; hb = I.down.jump; boost = I.down.boost; }
    else if (autoMove) this.trail(dt);
    else hb = true;
    const f = t1.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), r = t2.set(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    let vf = this.vel.dot(f), vr = this.vel.dot(r);
    const top = boost ? d.boostMax : d.max;
    if (!autoMove) {
    if (this.ground) {
      if (thr > 0) vf += (vf < top ? (boost ? d.acc * 1.9 : d.acc) * (1 - Math.max(0, vf) / (top * 1.15)) : -8) * thr * dt;
      else if (thr < 0) vf += (vf > 0 ? -38 : -10) * -thr * dt * (vf > -16 ? 1 : 0);
      vf *= Math.exp(-(thr ? 0.05 : 0.5) * dt); if (hb) vf = damp(vf, 0, 1.2, dt);
      const grip = hb ? 1.2 : this.kind === 'batmoto' ? 9 : 7; vr = damp(vr, 0, grip, dt);
      this.steer = damp(this.steer, st, 6, dt);
      const turn = this.steer * clamp(Math.abs(vf) / 6, 0, 1) * (this.kind === 'batmoto' ? 2.0 : 1.7) / (1 + Math.abs(vf) / 60) * Math.sign(vf || 1) * (hb ? 1.5 : 1);
      this.yaw += turn * dt;
      if (this.driver && I && I.hit.p1 && this.kind === 'batmobile') { this.vel.y = 11; this.ground = false; G.audio.play('repulsor'); }
    }
    this.vel.set(f.x * vf + r.x * vr, this.vel.y, f.z * vf + r.z * vr);
    this.vel.y -= 26 * dt;
    // déplacement par sous-pas, murs, sol
    const n = Math.min(20, Math.max(1, Math.ceil(this.vel.length() * dt / 1))), h = dt / n; this.ground = false;
    for (let i = 0; i < n; i++) {
      this.pos.addScaledVector(this.vel, h);
      const w = G.world.col.push(this.pos, d.r, 1.4, 0.6);
      if (w) { const into = this.vel.x * w.x + this.vel.z * w.z; if (into < 0) { this.vel.x -= w.x * into * 1.4; this.vel.z -= w.z * into * 1.4; if (-into > 12) { G.fx.sparks(t3.copy(this.pos).setY(this.pos.y + 0.8), 20, [1, 0.8, 0.4], 8, 0.4, 0.25); G.audio.play('crash'); G.rig.shake(Math.min(1, -into / 40)); } } }
      const fl = G.world.floor(this.pos.x, this.pos.z, this.pos.y, 0.6);
      if (this.pos.y <= fl + 0.02) { if (this.vel.y < -12) { G.rig.shake(0.4); G.audio.play('land', 0.6); } this.pos.y = fl; this.vel.y = Math.max(0, this.vel.y); this.ground = true; }
    }
    if (G.world.water(this.pos.x, this.pos.z) && this.pos.y < G.world.WATER_Y + 0.3) { this.pos.y = G.world.WATER_Y + 0.3; this.vel.multiplyScalar(Math.exp(-3 * dt)); }
    }
    // le véhicule bouscule le trafic, les passants, les ennemis
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (sp > 8) { G.world.react?.(this.pos, d.r + 1.2, sp * 0.6, this); if (this.driver) G.combat.hit(t3.copy(this.pos).setY(this.pos.y + 1), d.r + 0.8, sp * 0.8, t1.copy(this.vel).multiplyScalar(0.4).setY(6), this.driver, 'vehicle'); }
    // canons
    if (this.driver && I && I.down.attack && this.kind === 'batmobile' && !this.cdGun) this.fire();
    // pose : roues, carrosserie qui plonge et s'incline, flamme de postcombustion
    this.spin += vf * dt;
    for (const wh of this.m.wheels) { wh.w.rotation.x = this.spin / wh.R; if (wh.front) wh.piv.rotation.y = this.steer * 0.45; }
    const ax = (vf - (this.lastVf ?? vf)) / Math.max(dt, 1e-3); this.lastVf = vf;
    this.pitch = damp(this.pitch, clamp(-ax * 0.004, -0.06, 0.06), 6, dt);
    this.lean = damp(this.lean, this.kind === 'batmoto' ? clamp(this.steer * sp / 40, -0.7, 0.7) : clamp(this.steer * sp / 400, -0.05, 0.05), 6, dt);
    this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw, 0); this.body.rotation.set(this.pitch, 0, -this.lean);
    this.m.flame.material.opacity = damp(this.m.flame.material.opacity, boost && thr > 0 ? 0.85 : 0, 10, dt); this.m.flame.scale.setScalar(0.8 + Math.random() * 0.4);
    if (this.m.wheelS) this.m.wheelS.rotation.z = -this.steer * 1.2;
    if (boost && thr > 0) { const p = t3.set(0, this.kind === 'batmobile' ? 0.85 : 0.65, this.kind === 'batmobile' ? -3.3 : -2).applyAxisAngle(t1.set(0, 1, 0), this.yaw).add(this.pos); G.fx.add.emit(p.x, p.y, p.z, -f.x * 10, 0.5, -f.z * 10, 0.25, 1.2, 0.2, 0.5, 0.7, 1, 0.9, 0, 2); }
    if (hb && sp > 15 && this.ground) G.fx.dust(t3.copy(this.pos), 1, 2, 1.5, [0.35, 0.35, 0.37]);
    if (this.driver) { const eng = G.audio.loop('engine'); eng.set(0.12 + clamp(sp / 90, 0, 1) * 0.25, clamp(sp / 60, 0, 1.6)); }
    this.dashT -= dt; if (this.dashT <= 0 && this.driver) { this.dashT = 0.1; this.drawDash(sp, boost); }
  }
  fire() {
    const G = this.G; this.cdGun = 0.12; const o = G.cam.position, dir = G.cam.getWorldDirection(t1).clone();
    const h = G.world.col.ray(o, dir, 200, true), to = h ? V(h.x, h.y, h.z) : V().copy(o).addScaledVector(dir, 200);
    for (const s of [-1, 1]) { const from = t2.set(s * 0.35, 0.42, 3.0).applyAxisAngle(t3.set(0, 1, 0), this.yaw).add(this.pos); G.fx.beam(from.clone(), to, 0.06, 0xffb060, 0.06); }
    G.fx.sparks(to, 8, [1, 0.7, 0.3], 8, 0.3, 0.25); G.audio.play('shot');
    G.combat.hit(to, 2, 22, dir.multiplyScalar(6), this.driver, 'bullet'); G.world.react?.(to, 2, 12);
  }
  drawDash(sp, boost) {
    const { c, t } = this.m.dash, g = c.getContext('2d');
    g.fillStyle = '#05080c'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#2a6f8a'; g.lineWidth = 2; g.strokeRect(4, 4, 248, 120);
    g.fillStyle = '#9fe8ff'; g.font = '700 56px "Saira Condensed", sans-serif'; g.textAlign = 'center'; g.fillText(String(kmh(sp)), 90, 78); g.font = '600 16px Rajdhani, sans-serif'; g.fillText('KM/H', 90, 100);
    g.fillStyle = '#1b3440'; g.fillRect(170, 20, 60, 90); g.fillStyle = boost ? '#ff9a40' : '#39d5ff'; const k = clamp(sp / this.def.boostMax, 0, 1); g.fillRect(172, 108 - 86 * k, 56, 86 * k);
    g.fillStyle = '#9fe8ff'; g.font = '600 13px Rajdhani, sans-serif'; g.fillText(boost ? 'POSTCOMB.' : 'PUISSANCE', 200, 122);
    t.needsUpdate = true;
  }
}
