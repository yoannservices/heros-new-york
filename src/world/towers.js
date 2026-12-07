/* Fûts des immeubles au-dessus du rez-de-chaussée : façades texturées (mur-rideau, bandeaux, pierre, brique) dont les
   fenêtres s'allument la nuit (carte émissive), fusionnées par zone de 240 m et par style. Le rez-de-chaussée (vitrines,
   entrées, auvents) reste fait par le kit commun : les tours du kit à 80 étages faisaient planter le navigateur. */
import * as THREE from 'three';
import { canvas } from '../core/util.js';

export const BAY = 3.2, FLOOR = 3.6, TW = 8, TH = 8; // une tuile de texture = 8 travées x 8 étages
const PXB = 64, PXF = 64; // pixels par travée / par étage

function draw(style, lit) {
  const c = canvas(TW * PXB, TH * PXF), g = c.getContext('2d'), W = c.width, H = c.height;
  const rnd = Math.random;
  g.fillStyle = lit ? '#000' : style.wall; g.fillRect(0, 0, W, H);
  if (!lit) for (let i = 0; i < 9000; i++) { const v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.07})`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
  if (!lit && style.kind === 'brick') { g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < H; y += 6) { g.fillRect(0, y, W, 1); for (let x = (y / 6) % 2 ? 0 : 7; x < W; x += 14) g.fillRect(x, y, 1, 6); } }
  const warm = ['#ffd38a', '#ffe2b0', '#ffc977', '#fff0d0'], cool = ['#cfe6ff', '#bfe0ff', '#e8f4ff'], tv = ['#7fb8ff', '#9a7bff'];
  for (let f = 0; f < TH; f++) for (let b = 0; b < TW; b++) {
    const x = b * PXB, y = f * PXF;
    let wx, wy, ww, wh;
    if (style.kind === 'glass') { wx = x + 2; wy = y + 12; ww = PXB - 4; wh = PXF - 18; }
    else if (style.kind === 'ribbon') { wx = x; wy = y + 22; ww = PXB; wh = PXF - 30; }
    else { wx = x + 16; wy = y + 12; ww = PXB - 32; wh = PXF - 22; }
    if (lit) {
      const on = rnd() < style.lit;
      if (!on) continue;
      const pal = rnd() < 0.72 ? warm : rnd() < 0.93 ? cool : tv, k = 0.45 + rnd() * 0.55;
      g.globalAlpha = k; g.fillStyle = pal[Math.floor(rnd() * pal.length)]; g.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      if (rnd() < 0.3) { g.globalAlpha = k * 0.5; g.fillStyle = '#000'; g.fillRect(wx + 2, wy + 2, ww - 4, (wh - 4) * (0.3 + rnd() * 0.5)); } // store baissé
      g.globalAlpha = 1; continue;
    }
    // vitre : dégradé de reflet de ciel
    const gr = g.createLinearGradient(wx, wy, wx + ww * 0.6, wy + wh);
    gr.addColorStop(0, style.glassHi); gr.addColorStop(1, style.glass); g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    if (rnd() < 0.18) { g.fillStyle = 'rgba(230,220,200,.35)'; g.fillRect(wx + 2, wy + 2, ww - 4, wh * (0.2 + rnd() * 0.5)); } // rideaux
    g.fillStyle = style.frame;
    if (style.kind === 'glass') { g.fillRect(x, y, 3, PXF); g.fillRect(x + PXB / 2 - 1, y + 12, 2, PXF - 18); g.fillRect(x, y + 6, PXB, 6); }
    else if (style.kind === 'ribbon') { g.fillRect(x, wy, 2, wh); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, wy - 3, PXB, 3); }
    else { // fenêtre percée : encadrement, meneau, appui
      g.strokeStyle = style.frame; g.lineWidth = 3; g.strokeRect(wx, wy, ww, wh); g.fillRect(wx + ww / 2 - 1, wy, 2, wh); g.fillRect(wx, wy + wh * 0.42, ww, 2);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(wx - 3, wy + wh, ww + 6, 4); g.fillStyle = style.sill || 'rgba(255,255,255,.25)'; g.fillRect(wx - 4, wy + wh + 1, ww + 8, 3);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(wx, wy, ww, 4);
    }
  }
  if (!lit && style.kind !== 'glass') { g.fillStyle = 'rgba(0,0,0,.12)'; for (let f = 0; f < TH; f++) g.fillRect(0, f * PXF, W, 3); } // corniches d'étage
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

export const STYLES = {
  glassA: { kind: 'glass', wall: '#3a4654', glass: '#2b4560', glassHi: '#6c8fb0', frame: '#9aa6b2', lit: 0.4, r: 0.2, m: 0.4 },
  glassB: { kind: 'glass', wall: '#2a2f36', glass: '#1d2c3a', glassHi: '#4d6880', frame: '#2a3038', lit: 0.36, r: 0.18, m: 0.45 },
  glassC: { kind: 'glass', wall: '#56636e', glass: '#3d5a6e', glassHi: '#9cc0d6', frame: '#c8d0d6', lit: 0.42, r: 0.2, m: 0.4 },
  ribbon: { kind: 'ribbon', wall: '#b8b2a6', glass: '#22323f', glassHi: '#5a7488', frame: '#3a4248', lit: 0.4, r: 0.5, m: 0.2 },
  stone: { kind: 'stone', wall: '#b9ab94', glass: '#1f2c38', glassHi: '#4b6378', frame: '#e8e2d4', lit: 0.45, r: 0.85, m: 0 },
  stoneD: { kind: 'stone', wall: '#8f8070', glass: '#1c2833', glassHi: '#45596b', frame: '#d6cdbb', lit: 0.45, r: 0.85, m: 0 },
  brick: { kind: 'brick', wall: '#93533f', glass: '#1d262e', glassHi: '#3f5262', frame: '#e6e1d6', lit: 0.5, r: 0.9, m: 0 },
  brickD: { kind: 'brick', wall: '#6e3e30', glass: '#1b232b', glassHi: '#3a4b59', frame: '#d9d2c4', lit: 0.5, r: 0.9, m: 0 },
  brickL: { kind: 'brick', wall: '#b88566', glass: '#1e272f', glassHi: '#42566a', frame: '#f0ece2', lit: 0.5, r: 0.9, m: 0 },
};

export class Shafts {
  constructor() { this.buckets = new Map(); this.mats = {}; }
  mat(style) {
    if (this.mats[style]) return this.mats[style];
    const s = STYLES[style], map = draw(s, false), em = draw(s, true);
    const m = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 0, roughness: s.r, metalness: s.m, vertexColors: true });
    return (this.mats[style] = m);
  }
  bucket(style, x, z) {
    const k = style + '|' + Math.floor(x / 240) + ',' + Math.floor(z / 240);
    let b = this.buckets.get(k); if (!b) this.buckets.set(k, b = { style, p: [], n: [], uv: [], c: [], i: [] });
    return b;
  }
  /* pavé texturé : centre (x, z), base y0, taille w x d, hauteur h ; décalage de texture (u, v) et teinte */
  box(style, x, y0, z, w, d, h, u0 = 0, v0 = 0, tint = 1, top = true) {
    const b = this.bucket(style, x, z), x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y0 + h;
    const su = BAY * TW, sv = FLOOR * TH, vA = v0, vB = v0 + h / sv;
    const face = (ax, az, bx, bz, nx, nz, L) => {
      const k = b.p.length / 3;
      b.p.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
      for (let i = 0; i < 4; i++) { b.n.push(nx, 0, nz); b.c.push(tint, tint, tint); }
      b.uv.push(u0, vA, u0 + L / su, vA, u0 + L / su, vB, u0, vB);
      b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    face(x0, z1, x1, z1, 0, 1, w); face(x1, z0, x0, z0, 0, -1, w); face(x1, z1, x1, z0, 1, 0, d); face(x0, z0, x0, z1, -1, 0, d);
    if (top) { // toit : coin de texture sombre (rempli de mur), assombri
      const k = b.p.length / 3; b.p.push(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0);
      for (let i = 0; i < 4; i++) { b.n.push(0, 1, 0); b.c.push(0.35, 0.35, 0.36); }
      b.uv.push(0.01, 0.01, 0.02, 0.01, 0.02, 0.02, 0.01, 0.02); b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  build(parent) {
    for (const b of this.buckets.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.mat(b.style)); m.castShadow = true; m.receiveShadow = true; parent.add(m);
    }
    this.buckets.clear();
  }
  setNight(n) { for (const k in this.mats) this.mats[k].emissiveIntensity = 1.25 * n; }
}
