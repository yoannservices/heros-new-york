/* Cape simulée : grille de points accrochée aux épaules (chaîne par colonne, gravité, traînée de la vitesse),
   ouverte en ailes pendant le vol plané (Batman), flottante en vol (Superman), cape de lévitation (Doctor Strange). */
import * as THREE from 'three';
import { V } from '../core/util.js';

const t1 = V(), t2 = V(), t3 = V(), t4 = V();
export class Cape {
  constructor(G, color, { w = 0.9, h = 1.25, cols = 7, rows = 9, width = 0.36, rough = 0.7, alpha = null, bump = null } = {}) {
    this.G = G; this.CW = cols; this.CH = rows; this.len = h; this.width = width;
    const geo = new THREE.PlaneGeometry(w, h, cols - 1, rows - 1);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide, alphaMap: alpha, alphaTest: alpha ? 0.5 : 0, bumpMap: bump, bumpScale: 1 })); // alpha : bord découpé (festons de Batman)
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; G.scene.add(this.mesh);
    this.P = []; this.V = []; for (let i = 0; i < cols * rows; i++) { this.P.push(V()); this.V.push(V()); }
    this.init = false;
  }
  show(on) { this.mesh.visible = on; if (on) this.init = false; }
  // chest = articulation du buste ; mode : 'normal' | 'wings' | 'fly'
  update(dt, chest, vel, yaw, mode = 'normal') {
    if (!this.mesh.visible) return;
    const { CW, CH, P } = this, Vv = this.V, seg = this.len / (CH - 1), wings = mode === 'wings', fly = mode === 'fly';
    chest.updateWorldMatrix(true, false); // parents compris : sinon le haut de la cape garde la position de l'image d'avant (8 m de retard à 250 m/s)
    const side = t2.set(Math.cos(yaw), 0, -Math.sin(yaw)), back = t3.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    for (let c = 0; c < CW; c++) {
      const u = c / (CW - 1) - 0.5;
      const top = t1.set(u * this.width, 0.44, -0.12).applyMatrix4(chest.matrixWorld);
      const sh = t4.subVectors(top, P[c]), jump = this.init && sh.lengthSq() >= 400; // saut de plus de 20 m : téléportation (portail, QG, changement de héros)
      if (!this.init || jump) { for (let r = 0; r < CH; r++) { P[r * CW + c].copy(top).y -= r * seg; Vv[r * CW + c].set(0, 0, 0); } }
      else for (let r = 1; r < CH; r++) P[r * CW + c].addScaledVector(sh, 0.9); // le tissu suit le corps (sinon il traîne à grande vitesse)
      P[c].copy(top);
      for (let r = 1; r < CH; r++) {
        const i = r * CW + c, p = P[i], v = Vv[i];
        v.y -= 9.8 * dt * (wings ? 0.1 : fly ? 0.3 : 1); if (!wings) v.addScaledVector(vel, -dt * 0.9); v.multiplyScalar(Math.exp(-3 * dt));
        if (fly) { v.x += Math.sin(this.G.t * 9 + r * 0.8 + c) * dt * 3; v.y += Math.cos(this.G.t * 7 + r) * dt * 2; }
        if (!wings) { const fk = Math.min(1, vel.length() / 40) * (r / CH); v.y += Math.sin(this.G.t * 16 - r * 1.3 + c * 0.4) * dt * 14 * fk; } // le tissu claque au vent, plus fort vers le bas
        p.addScaledVector(v, dt);
        if (wings) { const want = V().addScaledVector(side, u * 1.9 * (0.4 + r / CH)).addScaledVector(back, r * seg * 0.9).add(P[c]); want.y = P[c].y - r * 0.02; p.lerp(want, 1 - Math.exp(-14 * dt)); }
        const q = P[i - CW], d = V().subVectors(p, q), L = d.length(); if (L > seg) p.copy(q).addScaledVector(d, seg / L);
        const fl = this.G.world.floor(p.x, p.z, p.y) + 0.05; if (p.y < fl) p.y = fl;
      }
    }
    // évasement : la cape s'élargit vers le bas (largeur du haut x 2,4), dans le sens des épaules
    if (!wings) for (let r = 1; r < CH; r++) {
      let cx = 0, cy = 0, cz = 0; for (let c = 0; c < CW; c++) { const p = P[r * CW + c]; cx += p.x; cy += p.y; cz += p.z; } cx /= CW; cy /= CW; cz /= CW;
      const wide = this.width * (1 + 1.4 * r / (CH - 1)), k = 1 - Math.exp(-18 * dt);
      for (let c = 0; c < CW; c++) { const p = P[r * CW + c], u = c / (CW - 1) - 0.5, cur = (p.x - cx) * side.x + (p.z - cz) * side.z, dd = (u * wide - cur) * k; p.x += side.x * dd; p.z += side.z * dd; }
    }
    this.init = true;
    const pos = this.mesh.geometry.attributes.position;
    for (let i = 0; i < CW * CH; i++) pos.setXYZ(i, P[i].x, P[i].y, P[i].z);
    pos.needsUpdate = true; this.mesh.geometry.computeVertexNormals(); this.mesh.geometry.computeBoundingSphere();
  }
}
