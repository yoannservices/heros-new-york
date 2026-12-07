/* Cape simulée : grille de points accrochée aux épaules (chaîne par colonne, gravité, traînée de la vitesse),
   ouverte en ailes pendant le vol plané (Batman), flottante en vol (Superman), cape de lévitation (Doctor Strange). */
import * as THREE from 'three';
import { V } from '../core/util.js';

const t1 = V(), t2 = V(), t3 = V();
export class Cape {
  constructor(G, color, { w = 0.9, h = 1.25, cols = 7, rows = 9, width = 0.36, rough = 0.7 } = {}) {
    this.G = G; this.CW = cols; this.CH = rows; this.len = h; this.width = width;
    const geo = new THREE.PlaneGeometry(w, h, cols - 1, rows - 1);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide }));
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; G.scene.add(this.mesh);
    this.P = []; this.V = []; for (let i = 0; i < cols * rows; i++) { this.P.push(V()); this.V.push(V()); }
    this.init = false;
  }
  show(on) { this.mesh.visible = on; if (on) this.init = false; }
  // chest = articulation du buste ; mode : 'normal' | 'wings' | 'fly'
  update(dt, chest, vel, yaw, mode = 'normal') {
    if (!this.mesh.visible) return;
    const { CW, CH, P } = this, Vv = this.V, seg = this.len / (CH - 1), wings = mode === 'wings', fly = mode === 'fly';
    chest.updateMatrixWorld();
    const side = t2.set(Math.cos(yaw), 0, -Math.sin(yaw)), back = t3.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    for (let c = 0; c < CW; c++) {
      const u = c / (CW - 1) - 0.5;
      const top = t1.set(u * this.width, 0.44, -0.12).applyMatrix4(chest.matrixWorld);
      if (!this.init) for (let r = 0; r < CH; r++) P[r * CW + c].copy(top).y -= r * seg;
      P[c].copy(top);
      for (let r = 1; r < CH; r++) {
        const i = r * CW + c, p = P[i], v = Vv[i];
        v.y -= 9.8 * dt * (wings ? 0.1 : fly ? 0.3 : 1); if (!wings) v.addScaledVector(vel, -dt * 0.9); v.multiplyScalar(Math.exp(-3 * dt));
        if (fly) { v.x += Math.sin(this.G.t * 9 + r * 0.8 + c) * dt * 3; v.y += Math.cos(this.G.t * 7 + r) * dt * 2; }
        p.addScaledVector(v, dt);
        if (wings) { const want = V().addScaledVector(side, u * 1.9 * (0.4 + r / CH)).addScaledVector(back, r * seg * 0.9).add(P[c]); want.y = P[c].y - r * 0.02; p.lerp(want, 1 - Math.exp(-14 * dt)); }
        const q = P[i - CW], d = V().subVectors(p, q), L = d.length(); if (L > seg) p.copy(q).addScaledVector(d, seg / L);
        const fl = this.G.world.floor(p.x, p.z, p.y) + 0.05; if (p.y < fl) p.y = fl;
      }
    }
    this.init = true;
    const pos = this.mesh.geometry.attributes.position;
    for (let i = 0; i < CW * CH; i++) pos.setXYZ(i, P[i].x, P[i].y, P[i].z);
    pos.needsUpdate = true; this.mesh.geometry.computeVertexNormals(); this.mesh.geometry.computeBoundingSphere();
  }
}
