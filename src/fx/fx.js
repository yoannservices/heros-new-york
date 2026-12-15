/* Effets : particules (étincelles, éclairs, feu, fumée, eau, poussière), débris solides (verre, béton, métal),
   ondes de choc, traits (toile, câbles, rayons), éclairs en zigzag, flashs lumineux. Tout est en réserves de taille fixe. */
import * as THREE from 'three';
import { V, glow } from '../core/util.js';

const UP = new THREE.Vector3(0, 1, 0);
const PV = `attribute float size; attribute vec4 col; varying vec4 vC; void main(){ vC = col; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = size * (420. / -mv.z); gl_Position = projectionMatrix * mv; }`;
const PF = `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); if (gl_FragColor.a < .01) discard; }`;

class Pool {
  constructor(scene, n, additive) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.g = new Float32Array(n); this.drag = new Float32Array(n); this.c0 = new Float32Array(n * 4);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); geo.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); geo.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.mesh = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { map: { value: glow() } }, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.mesh.frustumCulled = false; this.mesh.userData.noLod = true; this.mesh.renderOrder = additive ? 5 : 4; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, grav = 0, drag = 0) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.life[i] = life; this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.c0.set([r, g, b, a], i * 4); this.g[i] = grav; this.drag[i] = drag;
  }
  update(dt) {
    const { p, v, c, s } = this;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { if (s[i]) { s[i] = 0; c[i * 4 + 3] = 0; } continue; }
      this.life[i] -= dt; const k = Math.max(0, this.life[i] / this.max[i]), d = Math.exp(-this.drag[i] * dt);
      v[i * 3] *= d; v[i * 3 + 1] = v[i * 3 + 1] * d - this.g[i] * dt; v[i * 3 + 2] *= d;
      p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      s[i] = this.s1[i] + (this.s0[i] - this.s1[i]) * k;
      c[i * 4] = this.c0[i * 4]; c[i * 4 + 1] = this.c0[i * 4 + 1]; c[i * 4 + 2] = this.c0[i * 4 + 2]; c[i * 4 + 3] = this.c0[i * 4 + 3] * Math.min(1, k * 1.6);
    }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = true; g.attributes.col.needsUpdate = true; g.attributes.size.needsUpdate = true;
  }
}

// fissures rayonnantes (dessinées une fois)
function crackTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256); g.lineCap = g.lineJoin = 'round';
  const cr = (a, len, w, n = 10) => { let x = 0, y = 0; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); for (let k = 0; k < n; k++) { a += (Math.random() - 0.5) * 0.9; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; g.lineTo(x, y); } g.stroke(); };
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 70); gr.addColorStop(0, 'rgba(30,26,22,.55)'); gr.addColorStop(1, 'rgba(30,26,22,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 70, 0, 7); g.fill(); // cratère assombri
  for (let i = 0; i < 13; i++) {
    const a = i / 13 * 6.28 + Math.random() * 0.4, L = 140 + Math.random() * 110;
    g.strokeStyle = 'rgba(150,145,138,.35)'; g.save(); g.translate(1, 1); cr(a, L, 3.2); g.restore(); // bord clair de la fente
    g.strokeStyle = 'rgba(16,14,12,.75)'; cr(a, L, 2.2);
    for (let k = 0; k < 2; k++) { g.save(); g.rotate(a); g.translate(50 + Math.random() * 90, 0); cr((Math.random() - 0.5) * 1.8, 40 + Math.random() * 40, 1.1, 6); g.restore(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.noLod = true; return t;
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.add = new Pool(scene, 3000, true);   // lumineux : étincelles, éclairs, feu, réacteurs
    this.smoke = new Pool(scene, 1400, false); // fumée, poussière, eau
    // débris solides
    const n = 260; this.deb = { n, i: 0, p: [], v: [], r: [], w: [], life: new Float32Array(n) };
    this.debM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.3 }), n);
    this.debM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.debM.frustumCulled = false; this.debM.castShadow = true; scene.add(this.debM);
    for (let i = 0; i < n; i++) { this.deb.p.push(V()); this.deb.v.push(V()); this.deb.r.push(new THREE.Euler()); this.deb.w.push(V()); this.deb.s = this.deb.s || []; this.deb.s.push(V(1, 1, 1)); this.debM.setColorAt(i, new THREE.Color(1, 1, 1)); }
    this.debM.count = n; this.dm = new THREE.Object3D(); this.dm.scale.setScalar(0); this.dm.updateMatrix(); for (let i = 0; i < n; i++) this.debM.setMatrixAt(i, this.dm.matrix);
    // ondes de choc (anneaux au sol ou sphères)
    this.rings = [];
    const rg = new THREE.RingGeometry(0.8, 1, 48); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.visible = false; m.userData.noLod = true; scene.add(m); this.rings.push({ m, t: 0, d: 1, r: 1 }); }
    // traits : un LineSegments réutilisé (toiles, câbles), reconstruit à chaque image
    this.lineN = 400; this.lineP = new Float32Array(this.lineN * 6); this.lineC = new Float32Array(this.lineN * 6); this.lineI = 0;
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(this.lineP, 3)); lg.setAttribute('color', new THREE.BufferAttribute(this.lineC, 3));
    this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 })); this.lines.frustumCulled = false; this.lines.userData.noLod = true; scene.add(this.lines);
    this.glowLines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.glowN = 600;
    this.gP = new Float32Array(this.glowN * 6); this.gC = new Float32Array(this.glowN * 6); this.gI = 0;
    this.glowLines.geometry.setAttribute('position', new THREE.BufferAttribute(this.gP, 3)); this.glowLines.geometry.setAttribute('color', new THREE.BufferAttribute(this.gC, 3)); this.glowLines.frustumCulled = false; this.glowLines.userData.noLod = true; scene.add(this.glowLines);
    // rayons épais (répulseurs, laser, rayon de poitrine) : cylindres lumineux
    this.beams = [];
    const bg = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); bg.translate(0, 0.5, 0); bg.rotateX(Math.PI / 2);
    for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.userData.noLod = true; scene.add(m); this.beams.push({ m, t: 0, d: 0 }); }
    // fissures au sol (atterrissage de Hulk, frappes) : décalques qui s'effacent
    this.cracks = []; const cm = crackTex();
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: cm, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.visible = false; m.userData.noLod = true; m.renderOrder = 2; scene.add(m); this.cracks.push({ m, t: 0 }); }
    // lumière ponctuelle pour les explosions (une seule, réutilisée)
    this.flash = new THREE.PointLight(0xffaa55, 0, 60, 2); scene.add(this.flash); this.flashT = 0;
  }
  // gerbes
  sparks(p, n, col = [1, 0.8, 0.4], sp = 8, life = 0.5, size = 0.25) { for (let i = 0; i < n; i++) this.add.emit(p.x, p.y, p.z, (Math.random() - 0.5) * sp, Math.random() * sp * 0.8, (Math.random() - 0.5) * sp, life * (0.5 + Math.random()), size, 0.02, col[0], col[1], col[2], 1, 12, 1); }
  dust(p, n, sp = 4, size = 2, col = [0.55, 0.52, 0.48]) { for (let i = 0; i < n; i++) this.smoke.emit(p.x + (Math.random() - 0.5) * 2, p.y + Math.random(), p.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * sp, Math.random() * sp * 0.4, (Math.random() - 0.5) * sp, 1.2 + Math.random(), size * 0.4, size * 1.6, col[0], col[1], col[2], 0.55, -0.4, 1.5); }
  fire(p, k = 1) {
    this.add.emit(p.x + (Math.random() - 0.5) * k, p.y, p.z + (Math.random() - 0.5) * k, (Math.random() - 0.5) * 0.6, 2 + Math.random() * 2, (Math.random() - 0.5) * 0.6, 0.7 + Math.random() * 0.4, 1.4 * k, 0.3 * k, 1, 0.45 + Math.random() * 0.3, 0.12, 0.9, -1.5, 0.5);
    if (Math.random() < 0.35) this.smoke.emit(p.x, p.y + 1.5 * k, p.z, (Math.random() - 0.5), 2.5 + Math.random(), (Math.random() - 0.5), 3 + Math.random() * 2, 1.5 * k, 6 * k, 0.12, 0.11, 0.1, 0.6, -0.3, 0.3);
  }
  water(p, dir, n = 6) { for (let i = 0; i < n; i++) this.smoke.emit(p.x, p.y, p.z, dir.x + (Math.random() - 0.5) * 2, dir.y + (Math.random() - 0.5) * 2, dir.z + (Math.random() - 0.5) * 2, 0.8, 0.3, 1.2, 0.75, 0.85, 0.95, 0.6, 9.8, 0.4); }
  explosion(p, k = 1) {
    for (let i = 0; i < 50 * k; i++) { const a = Math.random() * 6.28, b = Math.random() * 3.14, s = (6 + Math.random() * 10) * k; this.add.emit(p.x, p.y, p.z, Math.cos(a) * Math.sin(b) * s, Math.cos(b) * s, Math.sin(a) * Math.sin(b) * s, 0.4 + Math.random() * 0.4, 3 * k, 0.5, 1, 0.55 + Math.random() * 0.3, 0.15, 1, 2, 3); }
    for (let i = 0; i < 24 * k; i++) this.smoke.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 8 * k, Math.random() * 6 * k, (Math.random() - 0.5) * 8 * k, 2 + Math.random() * 2, 3 * k, 9 * k, 0.15, 0.14, 0.13, 0.7, -0.6, 1.2);
    this.debris(p, 10 * k, [0.25, 0.25, 0.27], 12 * k, 0.4);
    this.ring(p, 14 * k, 0.6, [1, 0.6, 0.3]); this.light(p, 0xffa050, 40 * k, 0.35);
  }
  debris(p, n, col = [0.6, 0.6, 0.6], sp = 10, size = 0.3, glass = false) {
    const D = this.deb, c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const j = D.i; D.i = (j + 1) % D.n; D.p[j].copy(p); D.v[j].set((Math.random() - 0.5) * sp, Math.random() * sp * 0.8, (Math.random() - 0.5) * sp);
      D.w[j].set(Math.random() * 12, Math.random() * 12, Math.random() * 12); D.life[j] = 3 + Math.random() * 2;
      const s = size * (0.4 + Math.random()); D.s[j].set(s, glass ? s * 0.08 : s * (0.4 + Math.random() * 0.8), s * (0.5 + Math.random()));
      this.debM.setColorAt(j, glass ? c.setRGB(0.6, 0.8, 0.95) : c.setRGB(col[0], col[1], col[2]));
    }
    this.debM.instanceColor.needsUpdate = true;
  }
  // onde de choc ; dir : axe de l'anneau (défaut : à plat au sol ; ex. vers l'avant pour un applaudissement)
  ring(p, r, d = 0.5, col = [1, 1, 1], dir = null) { const R = this.rings.find((x) => x.t <= 0) || this.rings[0]; R.m.position.copy(p); if (dir) R.m.quaternion.setFromUnitVectors(UP, dir); else { R.m.quaternion.identity(); R.m.position.y += 0.2; } R.t = d; R.d = d; R.r = r; R.m.material.color.setRGB(...col); R.m.visible = true; }
  light(p, color, I, d) { this.flash.position.copy(p); this.flash.color.set(color); this.flash.intensity = I * 30; this.flashT = d; this.flashD = d; this.flashI = I * 30; }
  crack(p, r) { const C = this.cracks.reduce((a, b) => (b.t < a.t ? b : a)); C.m.position.set(p.x, p.y + 0.04, p.z); C.m.scale.setScalar(r); C.m.rotation.y = Math.random() * 6.28; C.t = 6; C.m.visible = true; }
  // éclair épais : zigzag + halos le long du tracé (foudre de Thor, éclair de Flash)
  arc(a, b, col, seg = 10, jit = 1, size = 0.6) {
    this.bolt(a, b, col, seg, jit); this.bolt(a, b, [1, 1, 1], seg, jit * 0.5);
    const n = Math.min(14, 2 + Math.round(a.distanceTo(b) / 6));
    for (let i = 0; i <= n; i++) { const t = i / n; this.add.emit(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, 0, 0, 0, 0.07, size, size * 0.6, col[0], col[1], col[2], 0.8, 0, 0); }
  }
  // trait de l'image courante (toile, grappin)
  line(a, b, col = [1, 1, 1]) { const i = this.lineI++; if (i >= this.lineN) return; this.lineP.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6); this.lineC.set([...col, ...col], i * 6); }
  // éclair en zigzag entre a et b (lumineux)
  bolt(a, b, col = [1, 0.85, 0.3], seg = 8, jit = 0.6) {
    let px = a.x, py = a.y, pz = a.z;
    for (let k = 1; k <= seg; k++) {
      const t = k / seg, j = k === seg ? 0 : jit;
      const x = a.x + (b.x - a.x) * t + (Math.random() - 0.5) * j, y = a.y + (b.y - a.y) * t + (Math.random() - 0.5) * j, z = a.z + (b.z - a.z) * t + (Math.random() - 0.5) * j;
      const i = this.gI++; if (i >= this.glowN) return; this.gP.set([px, py, pz, x, y, z], i * 6); this.gC.set([...col, ...col], i * 6); px = x; py = y; pz = z;
    }
  }
  /* rayon de a à b ; ref (vecteur vivant, ex. la position du héros) : le départ reste accroché à lui pendant que le rayon s'efface
     (sinon, en vol rapide, le rayon reste en l'air là où il a été tiré) */
  beam(a, b, rad, col, d = 0.12, ref = null) {
    const B = this.beams.find((x) => x.t <= 0) || this.beams[0], L = a.distanceTo(b);
    B.m.position.copy(a); B.m.lookAt(b); B.m.scale.set(rad, rad, L); B.m.material.color.set(col); B.t = d; B.d = d; B.m.visible = true;
    B.ref = ref; if (ref) { (B.rel ||= V()).subVectors(a, ref); (B.b ||= V()).copy(b); }
    return B;
  }
  update(dt) {
    this.add.update(dt); this.smoke.update(dt);
    const D = this.deb, dm = this.dm;
    for (let i = 0; i < D.n; i++) {
      if (D.life[i] <= 0) continue;
      D.life[i] -= dt; const p = D.p[i], v = D.v[i];
      v.y -= 22 * dt; p.addScaledVector(v, dt); if (p.y < 0.1) { p.y = 0.1; v.y *= -0.3; v.x *= 0.6; v.z *= 0.6; D.w[i].multiplyScalar(0.6); }
      D.r[i].x += D.w[i].x * dt; D.r[i].y += D.w[i].y * dt; D.r[i].z += D.w[i].z * dt;
      dm.position.copy(p); dm.rotation.copy(D.r[i]); dm.scale.copy(D.s[i]).multiplyScalar(Math.min(1, D.life[i])); dm.updateMatrix(); this.debM.setMatrixAt(i, dm.matrix);
    }
    this.debM.instanceMatrix.needsUpdate = true;
    for (const R of this.rings) { if (R.t <= 0) continue; R.t -= dt; const k = 1 - R.t / R.d; R.m.scale.setScalar(0.5 + k * R.r); R.m.material.opacity = (1 - k) * 0.9; if (R.t <= 0) R.m.visible = false; }
    for (const B of this.beams) { if (B.t <= 0) continue; B.t -= dt; B.m.material.opacity = Math.max(0, B.t / B.d); if (B.t <= 0) B.m.visible = false; else if (B.ref) { B.m.position.copy(B.ref).add(B.rel); B.m.lookAt(B.b); B.m.scale.z = B.m.position.distanceTo(B.b); } }
    for (const C of this.cracks) { if (C.t <= 0) continue; C.t -= dt; C.m.material.opacity = Math.min(1, C.t / 2); if (C.t <= 0) C.m.visible = false; }
    if (this.flashT > 0) { this.flashT -= dt; this.flash.intensity = this.flashI * Math.max(0, this.flashT / this.flashD); }
    // traits : vidés après chaque image (redessinés par les héros)
    const lg = this.lines.geometry; lg.setDrawRange(0, this.lineI * 2); lg.attributes.position.needsUpdate = true; lg.attributes.color.needsUpdate = true;
    const gg = this.glowLines.geometry; gg.setDrawRange(0, this.gI * 2); gg.attributes.position.needsUpdate = true; gg.attributes.color.needsUpdate = true;
  }
  clearLines() { this.lineI = 0; this.gI = 0; }
}
