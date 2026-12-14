/* Construction de la ville en 3D : sol et rues, trottoirs, bâtiments du kit commun (par zones, détaillés de près),
   monuments, grande place aux écrans, parc, quais, pont suspendu, rive d'en face, île à la statue, lampadaires.
   Chaque volume solide est aussi écrit dans Collide (boîtes 3D) : toile, grappin, murs, toits. */
import * as THREE from 'three';
import '../../../../assets/building-kit.js';
import { Collide } from './collide.js';
import { Shafts } from './towers.js';
import { rng, canvas, glow } from '../core/util.js';
import { ISLAND, AV, ST, PX, PZ, SIDE, FOOT, PARK_IN, DOCKS, PLAZA, BRIDGE, FAR, STATUE, LANE_AV, blocks, onLand, inRect } from './layout.js';

const K = BuildingKit(THREE);
const WATER_Y = -1.2;

function tex(c, rep = 1) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t; }
function noise(g, w, h, n, a) { for (let i = 0; i < n; i++) { const v = Math.random() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }

// sol des rues : une tuile = un pas de grille (PX x PZ), avenue centrée sur u = 0, rue centrée sur v = 0
function roadTexture() {
  const S = 8, W = PX * S, H = PZ * S, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#2b2d31'; g.fillRect(0, 0, W, H); noise(g, W, H, 26000, 0.12);
  const a = (AV / 2) * S, s = (ST / 2) * S;
  // marquages d'avenue (le long de v) : double ligne jaune au centre, tirets blancs entre voies
  g.fillStyle = '#d9b23a'; g.fillRect(0, 0, 0.12 * S, H); g.fillRect(W - 0.12 * S, 0, 0.12 * S, H); g.fillRect(0.3 * S, 0, 0.12 * S, H); g.fillRect(W - 0.42 * S, 0, 0.12 * S, H);
  g.fillStyle = '#d8d8d2';
  const lw = (LANE_AV[0] + LANE_AV[1]) / 2; // entre les deux voies de chaque sens
  for (let y = s + 30; y < H - s - 30; y += 9 * S) { g.fillRect(lw * S, y, 0.14 * S, 3 * S); g.fillRect(W - (lw + 0.1) * S, y, 0.14 * S, 3 * S); }
  // rue (le long de u) : tirets au centre
  for (let x = a + 30; x < W - a - 30; x += 8 * S) { g.fillRect(x, 0, 3 * S, 0.12 * S); g.fillRect(x, H - 0.12 * S, 3 * S, 0.12 * S); }
  // passages piétons : en travers de l'avenue (juste hors de la rue) et en travers de la rue (juste hors de l'avenue)
  const zebraV = (x0, x1, y0) => { for (let x = x0; x < x1; x += 1.0 * S) g.fillRect(x, y0, 0.55 * S, 3 * S); };
  const zebraH = (y0, y1, x0) => { for (let y = y0; y < y1; y += 1.0 * S) g.fillRect(x0, y, 3 * S, 0.55 * S); };
  zebraV(0, a, s + 6); zebraV(W - a, W, s + 6); zebraV(0, a, H - s - 6 - 3 * S); zebraV(W - a, W, H - s - 6 - 3 * S);
  zebraH(0, s, a + 6); zebraH(H - s, H, a + 6); zebraH(0, s, W - a - 6 - 3 * S); zebraH(H - s, H, W - a - 6 - 3 * S);
  const t = tex(c); t.repeat.set(1, 1); return t;
}
function concreteTexture(base = '#8d8d88', lines = true) {
  const c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, 9000, 0.14);
  if (lines) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }
  return tex(c);
}
function grassTexture() {
  const c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#3f6a33'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14000; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? `rgba(30,60,22,${Math.random() * 0.5})` : `rgba(120,160,80,${Math.random() * 0.35})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 3); }
  return tex(c);
}
function waterTexture() {
  const c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = '#7f8c99'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(255,255,255,${Math.random() * 0.25})`; g.lineWidth = 1; const x = Math.random() * 256, y = Math.random() * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 2, x + 14, y); g.stroke(); }
  return tex(c);
}

// enseignes et écrans de la grande place : marques inventées, dessinées en néon
const ADS = [
  ['ORBITAL', '#19e3ff', '#071a2a', 'boissons énergie'], ['HÉLIOS', '#ffb321', '#2a1405', 'montres'], ['KAIRO', '#ff3fa4', '#24051a', 'musique'],
  ['NOVA ONE', '#7cff6b', '#06200a', 'téléphones'], ['VEGA', '#c58bff', '#160a2a', 'parfums'], ['ATLAS', '#ff5a3c', '#2a0a05', 'sport'],
  ['LUMEN', '#fff36b', '#222005', 'cinéma'], ['PULSE', '#3cc8ff', '#05162a', 'radio 24 h'], ['ZENITH', '#ff7ad9', '#2a0520', 'jeux'], ['CRUX', '#5affd1', '#052a20', 'auto'],
];
function adTexture(i) {
  const [name, col, bg, sub] = ADS[i % ADS.length], c = canvas(512, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 256); gr.addColorStop(0, bg); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = col; g.lineWidth = 6; g.shadowColor = col; g.shadowBlur = 18; g.strokeRect(14, 14, 484, 228);
  g.fillStyle = col; g.font = '800 96px "Saira Condensed", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.fillText(name, 256, 140);
  g.shadowBlur = 6; g.font = '600 30px Rajdhani, Arial, sans-serif'; g.fillStyle = '#ffffff'; g.fillText(sub.toUpperCase(), 256, 196);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.noLod = true; return t;
}

export function buildCity(scene) {
  const col = new Collide(), rand = rng(1971), night = [], lampPts = [], neon = [], blinkers = [];
  const crownMat = new THREE.MeshBasicMaterial({ color: 0x444444 }); crownMat.userData.noLod = true;
  const root = new THREE.Group(); scene.add(root);
  const add = (m, cast = false, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; root.add(m); return m; };

  /* ---------- sol, eau, quais ---------- */
  const roadT = roadTexture();
  const quad = (x0, z0, x1, z1, y, u0, v0, us, vs) => { // plan horizontal à UV en mètres / pas
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([(x0 - u0) / us, (z0 - v0) / vs, (x1 - u0) / us, (z0 - v0) / vs, (x1 - u0) / us, (z1 - v0) / vs, (x0 - u0) / us, (z1 - v0) / vs], 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); return g;
  };
  const asphalt = new THREE.MeshStandardMaterial({ map: roadT, roughness: 0.92 });
  add(new THREE.Mesh(quad(ISLAND.x0, ISLAND.z0, ISLAND.x1, ISLAND.z1, 0, -654, -1134, PX, PZ), asphalt));
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1b3346, map: waterTexture(), roughness: 0.18, metalness: 0.55 }); waterMat.map.repeat.set(220, 220);
  const sea = add(new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), waterMat), false, true); sea.rotation.x = -Math.PI / 2; sea.position.y = WATER_Y; sea.userData.noLod = true;
  const quayM = new THREE.MeshStandardMaterial({ map: concreteTexture('#6f6c66'), roughness: 0.95 }); quayM.map.repeat.set(30, 1);
  const quay = (x0, z0, x1, z1) => { const m = add(new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 6, z1 - z0), quayM)); m.position.set((x0 + x1) / 2, -3.02, (z0 + z1) / 2); };
  quay(ISLAND.x0 - 2, ISLAND.z0 - 2, ISLAND.x1 + 2, ISLAND.z1 + 2);
  // rambarde de quai (bord de l'île)
  const railM = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.5, metalness: 0.6 });
  for (const [x0, z0, x1, z1] of [[ISLAND.x0, ISLAND.z0, ISLAND.x1, ISLAND.z0], [ISLAND.x0, ISLAND.z1, ISLAND.x1, ISLAND.z1], [ISLAND.x0, ISLAND.z0, ISLAND.x0, ISLAND.z1], [ISLAND.x1, ISLAND.z0, ISLAND.x1, ISLAND.z1]]) {
    const L = Math.hypot(x1 - x0, z1 - z0), r = add(new THREE.Mesh(new THREE.BoxGeometry(x0 === x1 ? 0.12 : L, 0.08, z0 === z1 ? 0.12 : L), railM)); r.position.set((x0 + x1) / 2, 1.05, (z0 + z1) / 2);
  }

  /* ---------- trottoirs (un pavé par îlot, sauf parc) ---------- */
  const sideM = new THREE.MeshStandardMaterial({ map: concreteTexture('#9a9893'), roughness: 0.9 }); sideM.map.repeat.set(0.25, 0.25);
  const BL = blocks(), walk = BL.filter((b) => b.zone !== 'park');
  const sideI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.16, 1), sideM, walk.length), dm = new THREE.Object3D();
  walk.forEach((b, i) => { dm.position.set(b.cx, 0.08, b.cz); dm.scale.set(b.w, 1, b.d); dm.updateMatrix(); sideI.setMatrixAt(i, dm.matrix); });
  sideI.receiveShadow = true; root.add(sideI);
  // UV en mètres sur l'instance (texture répétée) : on se contente d'une échelle moyenne
  sideM.map.repeat.set(1, 1);

  /* ---------- bâtiments : rez-de-chaussée du kit (vitrines, entrées) + fûts texturés (towers.js) ---------- */
  const types = {}; // id -> { opts, mats, places } pour le kit
  const mats = (o) => { const m = K.materials(o); night.push(m); return m; };
  const T = (id, opts, m) => (types[id] ||= { opts: { ...opts, rand }, mats: mats(m), places: [] });
  const shafts = new Shafts();
  const podS = [
    { wall: '#6b6f72', style: 'concrete', frame: '#1f2327', glass: '#2c4257', awning: '#1f4a6b' }, { wall: '#b9ab94', style: 'stone', glass: '#2a3b4d', awning: '#7a1f24' },
    { wall: '#9a5a45', style: 'brick', glass: '#26313b', awning: '#2f6a3a' }, { wall: '#3c4148', style: 'concrete', frame: '#14171a', glass: '#243645', awning: '#a8641a' },
  ];
  const place = (id, opts, m, x, y, z, yaw, solid = true) => {
    T(id, opts, m).places.push([x, y, z, yaw]);
    if (!solid) return;
    const sw = yaw % Math.PI === 0 ? opts.w : opts.d, sd = yaw % Math.PI === 0 ? opts.d : opts.w;
    col.addC(x, y, z, sw, opts.h + (opts.roof === 'flat' ? 0.9 : (opts.rise || 0)), sd);
  };
  const POD = 5.5, tanks = [], acs = [], crowns = [], masts = [];
  // un immeuble : rez du kit (vitrines côté rue) puis fût, avec retraits en gradins pour les tours
  const building = (x, z, w, d, h, yaw, style, si, o = {}) => {
    place(`pod${w}x${d}s${si}`, { w, d, h: POD, fh: POD, gfh: POD, roof: 'flat', parapet: 0, equip: false, shop: ['+z'], door: '-z', doorType: 'block', win: [1.6, 2.4], bay: 3.4, lit: 0.6 }, podS[si % 4], x, 0, z, yaw, false);
    const sw = yaw % Math.PI === 0 ? w : d, sd = yaw % Math.PI === 0 ? d : w, tint = 0.86 + rand() * 0.2, u = Math.floor(rand() * 8) / 8, v = Math.floor(rand() * 8) / 8;
    shafts.box(style, x, 0, z, sw - 0.5, sd - 0.5, POD, u, v, tint * 0.85, false); // rez vu de loin
    const stages = h > 150 ? [[0.6, 0], [0.84, 4], [1, 9]] : h > 90 && rand() < 0.5 ? [[0.75, 0], [1, 5]] : [[1, 0]];
    let y = POD;
    for (const [f, inset] of stages) {
      const top = Math.max(y + 4, h * f), W = sw - inset * 2, D = sd - inset * 2;
      shafts.box(style, x, y, z, W, D, top - y, u, v, tint);
      shafts.box(o.cornice || 'stoneD', x, top - 0.9, z, W + 0.8, D + 0.8, 0.9, 0, 0, 0.7); // corniche
      col.addC(x, y - (y === POD ? POD : 0), z, W, top - y + (y === POD ? POD : 0) + 0.2, D);
      y = top;
    }
    const tw = sw - (stages.at(-1)[1]) * 2, td = sd - (stages.at(-1)[1]) * 2;
    if (o.tanks) for (let i = 0; i < 1 + (rand() < 0.4 ? 1 : 0); i++) tanks.push([x + (rand() - 0.5) * (tw - 8), y, z + (rand() - 0.5) * (td - 8), 0.8 + rand() * 0.5]);
    for (let i = 0; i < 2 + Math.floor(rand() * 4); i++) acs.push([x + (rand() - 0.5) * (tw - 4), y, z + (rand() - 0.5) * (td - 4)]);
    if (h > 160 && rand() < 0.6) crowns.push([x, y, z, tw, td, Math.floor(rand() * 4)]);
    if (h > 120 && rand() < 0.5) masts.push([x, y, z, 10 + rand() * 25]);
  };
  const LANDMARK = { empire: { cx: 72, cz: -108 }, deco: { cx: -192, cz: 108 }, bank: { cx: 204, cz: 756 } };
  const isBlock = (b, L) => Math.abs(b.cx - L.cx) < 60 && Math.abs(b.cz - L.cz) < 32;
  const plaza = (b) => Math.abs(b.cx - PLAZA.x) < 140 && Math.abs(b.cz - PLAZA.z) < 70;
  const GLASS = ['glassA', 'glassB', 'glassC'], BRICK = ['brick', 'brickD', 'brickL'];

  // emprises dérivées de l'îlot (rues élargies le 2026-12-14) : tours (midtown, finance) et immeubles bas (4 par îlot)
  const B0 = BL[0], { TW, TD, LW, LD } = FOOT, KD = TD / 52;
  for (const b of BL) {
    const { cx, cz, w, d, zone } = b, hw = w / 2, hd = d / 2;
    if (zone === 'park' || zone === 'docks') continue;
    if (isBlock(b, LANDMARK.empire) || isBlock(b, LANDMARK.deco) || isBlock(b, LANDMARK.bank)) continue;
    const r = rand();
    if (zone === 'finance' || zone === 'midtown') {
      const tall = zone === 'midtown' ? 1 : 0.85, pl = plaza(b);
      for (const sx of [-1, 1]) {
        const bw = TW, bd = TD, x = cx + sx * (hw - bw / 2 - SIDE), yaw = rand() < 0.5 ? 0 : Math.PI;
        const h = pl ? 60 + rand() * 50 : (70 + rand() * rand() * 270) * tall + 30;
        const st = rand() < 0.62 ? GLASS[Math.floor(rand() * 3)] : rand() < 0.5 ? 'ribbon' : 'stone';
        building(x, cz, bw, bd, h, yaw, st, Math.floor(rand() * 4), { cornice: st.startsWith('glass') ? 'glassB' : 'stoneD' });
      }
    } else {
      // quatre immeubles par îlot, façade vers la rue la plus proche
      const hr = zone === 'uptown' ? [30, 80] : zone === 'low' ? [16, 36] : [18, 48];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        if (zone === 'uptown' && r < 0.3 && sz === 1) continue; // cours intérieures
        const bw = LW, bd = LD, x = cx + sx * (hw - bw / 2 - SIDE), z = cz + sz * (hd - bd / 2 - SIDE / 2), yaw = sz > 0 ? 0 : Math.PI;
        const h = hr[0] + rand() * (hr[1] - hr[0]);
        const st = zone === 'uptown' && h > 50 ? (rand() < 0.5 ? 'stone' : 'stoneD') : BRICK[Math.floor(rand() * 3)];
        building(x, z, bw, bd, h, yaw, st, 1 + Math.floor(rand() * 3), { tanks: true });
      }
    }
  }
  // monuments : tour à gradins (façon Empire), flèche Art déco, banque à colonnes
  const E = LANDMARK.empire, D = LANDMARK.deco, B = LANDMARK.bank;
  const ed = Math.round(52 * KD), dd0 = Math.round(50 * KD), bkW = B0.w - 4, bkD = TD; // profondeurs ramenées à l'îlot
  shafts.box('stone', E.cx, 0, E.cz, 95.5, ed - 0.5, POD, 0, 0, 0.9, false); shafts.box('stone', D.cx, 0, D.cz, 83.5, dd0 - 0.5, POD, 0, 0, 0.9, false);
  place('podE', { w: 96, d: ed, h: POD, fh: POD, gfh: POD, roof: 'flat', parapet: 0, equip: false, shop: ['+z'], door: '-z', doorType: 'block', win: [1.6, 2.4], bay: 3.4, lit: 0.7 }, podS[1], E.cx, 0, E.cz, 0, false);
  [[96, 52, 90], [74, 46, 200], [54, 40, 290], [36, 30, 330]].map(([w, d, t]) => [w, Math.round(d * KD), t]).reduce((y, [w, d, top]) => { shafts.box('stone', E.cx, y, E.cz, w, d, top - y, 0, 0, 1.05); shafts.box('stoneD', E.cx, top - 1.2, E.cz, w + 1, d + 1, 1.2, 0, 0, 0.8); col.addC(E.cx, y === POD ? 0 : y, E.cz, w, top - (y === POD ? 0 : y), d); return top; }, POD);
  place('podD', { w: 84, d: dd0, h: POD, fh: POD, gfh: POD, roof: 'flat', parapet: 0, equip: false, shop: ['+z'], door: '-z', doorType: 'block', win: [1.6, 2.4], bay: 3.4, lit: 0.7 }, podS[1], D.cx, 0, D.cz, 0, false);
  [[84, 50, 70], [60, 44, 190], [44, 36, 240]].map(([w, d, t]) => [w, Math.round(d * KD), t]).reduce((y, [w, d, top]) => { shafts.box('stone', D.cx, y, D.cz, w, d, top - y, 0.25, 0, 1.15); shafts.box('stoneD', D.cx, top - 1.2, D.cz, w + 1, d + 1, 1.2, 0, 0, 0.8); col.addC(D.cx, y === POD ? 0 : y, D.cz, w, top - (y === POD ? 0 : y), d); return top; }, POD);
  place('bank', { w: bkW, d: bkD, h: 28, fh: 7, gfh: 9, roof: 'flat', facade: 'punched', door: '+z', doorType: 'block', doorW: 3.2, win: [2.2, 4.2], bay: 6.2, quoins: true, lit: 0.6 }, { wall: '#d9d2c2', style: 'stone', glass: '#1f2a33', litColor: '#ffe6b0' }, B.cx, 0, B.cz, 0);

  // rez-de-chaussée du kit seulement de près : sa version lointaine (et toute la version Bas) est remplacée par un fût texturé
  // posé dessous (shafts, en retrait de 25 cm), bien moins coûteux vu de haut
  const podT = Object.entries(types).filter(([id]) => id.startsWith('pod')).map(([, t]) => t);
  root.add(K.cityOfTypes(Object.entries(types).filter(([id]) => !id.startsWith('pod')).map(([, t]) => t), 240));
  const pg = K.cityOfTypes(podT, 120), hasNear = pg.children.some((m) => m.userData.lod === 'near');
  for (const m of [...pg.children]) if (!hasNear || m.userData.lod === 'far') { pg.remove(m); m.geometry.dispose(); }
  root.add(pg);
  shafts.build(root);
  // toits : citernes en bois sur pieds (immeubles bas), groupes de clim, couronnes lumineuses, mâts
  {
    const d = new THREE.Object3D(), put = (I, i, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => { d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.scale.set(sx, sy, sz); d.updateMatrix(); I.setMatrixAt(i, d.matrix); };
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.9 }), steel = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.6, metalness: 0.5 });
    const tankG = new THREE.CylinderGeometry(2.2, 2.2, 4.2, 14); tankG.translate(0, 2.1 + 3, 0);
    const capG = new THREE.ConeGeometry(2.45, 1.6, 14); capG.translate(0, 4.2 + 3 + 0.8, 0);
    const legG = new THREE.BoxGeometry(3.8, 3, 3.8); legG.translate(0, 1.5, 0);
    const T1 = new THREE.InstancedMesh(tankG, wood, tanks.length), T2 = new THREE.InstancedMesh(capG, steel, tanks.length), T3 = new THREE.InstancedMesh(legG, new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.7, metalness: 0.4, wireframe: false }), tanks.length);
    tanks.forEach(([x, y, z, s], i) => { put(T1, i, x, y, z, s, s, s); put(T2, i, x, y, z, s, s, s); put(T3, i, x, y, z, s * 0.9, s, s * 0.9); col.addC(x, y, z, 4.4 * s, 9 * s, 4.4 * s, 'tank'); });
    T3.material.transparent = false; for (const I of [T1, T2, T3]) { I.castShadow = true; I.receiveShadow = true; root.add(I); }
    const acG = new THREE.BoxGeometry(2.6, 1.6, 1.8); acG.translate(0, 0.8, 0);
    const A = new THREE.InstancedMesh(acG, new THREE.MeshStandardMaterial({ color: 0x9a9fa5, roughness: 0.5, metalness: 0.4 }), acs.length);
    acs.forEach(([x, y, z], i) => put(A, i, x, y, z, 1, 1, 1, rand() * 3)); A.castShadow = true; root.add(A);
    // couronnes : bandeau lumineux en haut des grandes tours (couleurs de nuit)
    const crownCols = [0x39d5ff, 0xffffff, 0xffb347, 0xff4fa8];
    const C = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), crownMat, crowns.length * 4), cc = new THREE.Color(); let ci = 0;
    for (const [x, y, z, w, dd, k] of crowns) {
      cc.set(crownCols[k]);
      for (const [px, pz, sx, sz] of [[0, dd / 2 + 0.15, w, 0.3], [0, -dd / 2 - 0.15, w, 0.3], [w / 2 + 0.15, 0, 0.3, dd], [-w / 2 - 0.15, 0, 0.3, dd]]) { put(C, ci, x + px, y - 2.2, z + pz, sx, 1.2, sz); C.setColorAt(ci++, cc); }
    }
    root.add(C);
    const M = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.5, 1, 6).translate(0, 0.5, 0), steel, masts.length);
    masts.forEach(([x, y, z, h], i) => { put(M, i, x + 4, y, z + 4, 1, h, 1); lampPts.push(x + 4, y + h + 0.4, z + 4, 2); }); root.add(M);
  }

  const metalM = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.25, metalness: 0.9 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.5, metalness: 0.5 });
  const redLight = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2a1a, emissiveIntensity: 2 }); redLight.userData.noLod = true;
  // flèche de la tour à gradins + antenne (feu rouge clignotant)
  const sp = new THREE.Group(); sp.position.set(E.cx, 330, E.cz);
  sp.add(new THREE.Mesh(new THREE.CylinderGeometry(9, 13, 18, 8), new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.6 })));
  const sp2 = new THREE.Mesh(new THREE.CylinderGeometry(4, 8, 30, 8), metalM); sp2.position.y = 24; sp.add(sp2);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.2, 60, 6), darkM); ant.position.y = 69; sp.add(ant);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), redLight); bl.position.y = 100; sp.add(bl); blinkers.push(bl);
  root.add(sp); col.addC(E.cx, 330, E.cz, 22, 40, 22); col.addC(E.cx, 370, E.cz, 3, 60, 3);
  // couronne Art déco : anneaux en écailles qui se resserrent, triangles lumineux la nuit
  const crownLit = new THREE.MeshStandardMaterial({ color: 0x9aa6b0, emissive: 0xfff2c8, emissiveIntensity: 0, roughness: 0.3, metalness: 0.8 }); crownLit.userData.max = 2.2; night.push({ lit: crownLit, extra: true });
  const crown = new THREE.Group(); crown.position.set(D.cx, 240, D.cz);
  for (let i = 0; i < 7; i++) {
    const r0 = 21 - i * 2.8, h = 9;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r0 - 2.4, r0, h, 4, 1, true), metalM); ring.rotation.y = Math.PI / 4; ring.position.y = i * h; crown.add(ring);
    for (let k = 0; k < 4; k++) for (let j = -1; j <= 1; j++) {
      const tri = new THREE.Mesh(new THREE.CircleGeometry(1.4, 3), crownLit), a = k * Math.PI / 2;
      const rr = (r0 - 1.2) * Math.SQRT1_2;
      tri.position.set(Math.sin(a) * rr + Math.cos(a) * j * rr * 0.55, i * h + 1, Math.cos(a) * rr - Math.sin(a) * j * rr * 0.55); tri.rotation.set(0, a, Math.PI / 2); crown.add(tri);
    }
  }
  const needle = new THREE.Mesh(new THREE.ConeGeometry(2.2, 70, 8), metalM); needle.position.y = 63 + 35; crown.add(needle);
  root.add(crown); col.addC(D.cx, 240, D.cz, 34, 60, 34); col.addC(D.cx, 300, D.cz, 4, 70, 4);
  // colonnes de la banque
  const colM = new THREE.MeshStandardMaterial({ color: 0xe0d9ca, roughness: 0.6 });
  for (let i = 0; i < 8; i++) { const c = add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 16, 14), colM), true); c.position.set(B.cx - 35 + i * 10, 8, B.cz + bkD / 2 + 2.5); }
  const fr = add(new THREE.Mesh(new THREE.BoxGeometry(84, 3, 6), colM), true); fr.position.set(B.cx, 17.5, B.cz + bkD / 2 + 2.5);

  /* ---------- grande place : écrans géants sur les façades qui la bordent ---------- */
  const adMats = [];
  for (let i = 0; i < 18; i++) {
    const t = adTexture(i), m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.4 }); m.userData.noLod = true; adMats.push(m);
  }
  let ai = 0;
  for (const b of BL) {
    if (!plaza(b)) continue;
    for (const sx of [-1, 1]) for (const fz of [-1, 1]) {
      const x = b.cx + sx * (b.w / 2 - TW / 2 - SIDE), z = b.cz + fz * (TD / 2 + 0.4);
      const w = Math.min(TW - 4, 30 + rand() * 10), h = w * 0.5, y = 14 + rand() * 30;
      const s = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), adMats[ai++ % adMats.length])); s.position.set(x, y, z); s.rotation.y = fz > 0 ? 0 : Math.PI; neon.push(s);
      const fr2 = add(new THREE.Mesh(new THREE.BoxGeometry(w + 1, h + 1, 0.6), darkM)); fr2.position.set(x, y, z - fz * 0.35); fr2.rotation.y = s.rotation.y;
    }
  }

  /* ---------- parc ---------- */
  const grassM = new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 1 }); grassM.map.repeat.set(60, 90);
  const PK = PARK_IN, pk = add(new THREE.Mesh(quad(PK.x0, PK.z0, PK.x1, PK.z1, 0.12, 0, 0, 1, 1), grassM));
  pk.geometry.attributes.uv.array.set([0, 0, 1, 0, 1, 1, 0, 1]);
  const lake = { x: 40, z: -560, rx: 110, rz: 70 };
  const lakeM = new THREE.MeshStandardMaterial({ color: 0x1d3a4a, roughness: 0.1, metalness: 0.6 });
  const lk = add(new THREE.Mesh(new THREE.CircleGeometry(1, 48), lakeM)); lk.rotation.x = -Math.PI / 2; lk.scale.set(lake.rx, lake.rz, 1); lk.position.set(lake.x, 0.16, lake.z);
  const pathM = new THREE.MeshStandardMaterial({ color: 0xb3a58c, roughness: 1 });
  const path = (x0, z0, x1, z1, w = 5) => { const L = Math.hypot(x1 - x0, z1 - z0), p = add(new THREE.Mesh(new THREE.PlaneGeometry(w, L), pathM)); p.rotation.set(-Math.PI / 2, 0, -Math.atan2(x1 - x0, z1 - z0)); p.position.set((x0 + x1) / 2, 0.14, (z0 + z1) / 2); };
  path(PK.x0 + 6, PK.z1 - 6, PK.x1 - 6, PK.z0 + 6); path(PK.x1 - 6, PK.z1 - 6, PK.x0 + 6, PK.z0 + 6); path(0, PK.z1, 0, PK.z0, 7); path(PK.x0, -400, PK.x1, -400, 6);
  // rochers et arbres (arbres voulus par Yoann dans le parc)
  const rockM = new THREE.MeshStandardMaterial({ color: 0x7c7a74, roughness: 0.95, flatShading: true });
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockM, 26); let rc = 0;
  const trunkG = new THREE.CylinderGeometry(0.25, 0.4, 4, 6); trunkG.translate(0, 2, 0);
  const leafG = new THREE.IcosahedronGeometry(1, 1); leafG.translate(0, 0, 0);
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), leafM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const trees = [];
  for (let i = 0; i < 900 && trees.length < 420; i++) {
    const x = PK.x0 + 6 + rand() * (PK.x1 - PK.x0 - 12), z = PK.z0 + 6 + rand() * (PK.z1 - PK.z0 - 12);
    if (((x - lake.x) / (lake.rx + 8)) ** 2 + ((z - lake.z) / (lake.rz + 8)) ** 2 < 1) continue;
    if (Math.abs(x) < 7 || Math.abs(z + 400) < 6) continue;
    trees.push([x, z, 0.8 + rand() * 0.8]);
  }
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2, x = lake.x + Math.cos(a) * (lake.rx + 6 + rand() * 30), z = lake.z + Math.sin(a) * (lake.rz + 6 + rand() * 20), s = 2 + rand() * 4;
    dm.position.set(x, s * 0.4, z); dm.rotation.set(rand(), rand(), rand()); dm.scale.set(s, s * 0.7, s); dm.updateMatrix(); rocks.setMatrixAt(rc++, dm.matrix); col.addC(x, 0, z, s * 1.4, s * 1.1, s * 1.4, 'rock');
  }
  rocks.castShadow = rocks.receiveShadow = true; root.add(rocks);
  const tI = new THREE.InstancedMesh(trunkG, trunkM, trees.length), lI = new THREE.InstancedMesh(leafG, leafM, trees.length * 2), tc = new THREE.Color();
  trees.forEach(([x, z, s], i) => {
    dm.rotation.set(0, rand() * 6, 0); dm.position.set(x, 0, z); dm.scale.set(s, s * (1 + rand() * 0.4), s); dm.updateMatrix(); tI.setMatrixAt(i, dm.matrix);
    for (let k = 0; k < 2; k++) {
      dm.position.set(x + (rand() - 0.5) * 1.2 * s, (4.2 + k * 1.6) * s, z + (rand() - 0.5) * 1.2 * s); dm.scale.set(2.6 * s * (1 - k * 0.25), 2.1 * s * (1 - k * 0.2), 2.6 * s * (1 - k * 0.25)); dm.updateMatrix();
      lI.setMatrixAt(i * 2 + k, dm.matrix); lI.setColorAt(i * 2 + k, tc.setHSL(0.24 + rand() * 0.08, 0.45, 0.22 + rand() * 0.1));
    }
    col.addC(x, 0, z, 0.9 * s, 4 * s, 0.9 * s, 'tree');
  });
  tI.castShadow = lI.castShadow = true; tI.receiveShadow = lI.receiveShadow = true; root.add(tI, lI);

  /* ---------- quais : entrepôts, conteneurs, grues ---------- */
  const corr = (() => { const c = canvas(64, 64), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); for (let x = 0; x < 64; x += 8) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, 0, 3, 64); } return tex(c); })();
  const contM = new THREE.MeshStandardMaterial({ map: corr, roughness: 0.6, metalness: 0.4 }); contM.map.repeat.set(4, 1);
  const conts = []; const cc = ['#b4362b', '#2a5d8f', '#d18a1d', '#3d7a43', '#7c8287', '#5b3a7a', '#c9c3b5'];
  for (const b of BL) {
    if (b.zone !== 'docks') continue;
    if (rand() < 0.45) { // entrepôt
      place(`wh${Math.floor(rand() * 2)}`, { w: b.w - 4, d: b.d - 4, h: 12, fh: 6, roof: 'gable', rise: 4, door: '+z', openings: [{ face: '+z', type: 'garage', s: -30, w: 8, h: 6 }, { face: '+z', type: 'garage', s: 30, w: 8, h: 6 }], win: [2, 1.2], bay: 8, lit: 0.2 }, { wall: '#6d7277', style: 'metal', roof: 'tin', glass: '#2a3540', litColor: '#ffd9a0' }, b.cx, 0, b.cz, rand() < 0.5 ? 0 : Math.PI);
    } else for (let i = 0; i < 18; i++) {
      const x = b.cx - 42.5 + (i % 6) * 17, z = b.cz - 16 + Math.floor(i / 6) * 13, n = 1 + Math.floor(rand() * 4);
      for (let k = 0; k < n; k++) conts.push([x, 1.3 + k * 2.6, z, cc[Math.floor(rand() * cc.length)]]);
      col.addC(x, 0, z, 12.2, n * 2.6, 2.5, 'cont');
    }
  }
  // l'entrepôt a été mis dans types après la fusion : on reconstruit sa partie
  const cI = new THREE.InstancedMesh(new THREE.BoxGeometry(12.2, 2.6, 2.45), contM, conts.length);
  conts.forEach(([x, y, z, c], i) => { dm.position.set(x, y, z); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); cI.setMatrixAt(i, dm.matrix); cI.setColorAt(i, tc.set(c)); });
  cI.castShadow = cI.receiveShadow = true; root.add(cI);
  const craneM = new THREE.MeshStandardMaterial({ color: 0xd8a420, roughness: 0.6, metalness: 0.4 });
  for (let i = 0; i < 4; i++) { // grues portiques en bord d'eau
    const z = DOCKS.z0 + 90 + i * 180, x = ISLAND.x0 + 14, g = new THREE.Group(); g.position.set(x, 0, z);
    for (const [dx, dz] of [[-8, -7], [8, -7], [-8, 7], [8, 7]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.4, 34, 1.4), craneM); l.position.set(dx, 17, dz); g.add(l); col.addC(x + dx, 0, z + dz, 1.4, 34, 1.4); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(70, 3, 16), craneM); top.position.set(-14, 35, 0); g.add(top); col.addC(x - 14, 33.5, z, 70, 3, 16);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 5), darkM); cab.position.set(-30, 31, 0); g.add(cab);
    g.traverse((m) => { m.castShadow = true; }); root.add(g);
  }

  /* ---------- pont suspendu ---------- */
  const bridgeY = (x) => { // hauteur du tablier, rampes aux deux bouts
    if (x < 530 || x > 1390) return null;
    if (x < 660) return (x - 530) / 130 * BRIDGE.deck;
    if (x > 1260) return (1390 - x) / 130 * BRIDGE.deck;
    return BRIDGE.deck;
  };
  const deckM = new THREE.MeshStandardMaterial({ map: roadT, roughness: 0.9 });
  const deckSeg = (x0, x1) => {
    const y0 = bridgeY(x0), y1 = bridgeY(x1), g = new THREE.BufferGeometry(), z0 = BRIDGE.z - BRIDGE.w / 2, z1 = BRIDGE.z + BRIDGE.w / 2;
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y1, z0, x1, y1, z1, x0, y0, z1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([x0 / PZ, 0.15, x1 / PZ, 0.15, x1 / PZ, 0.5, x0 / PZ, 0.5], 2)); g.setIndex([0, 2, 1, 0, 3, 2]); g.computeVertexNormals();
    const m = add(new THREE.Mesh(g, deckM)); const side = add(new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 2.4, BRIDGE.w + 1), darkM), true); side.position.set((x0 + x1) / 2, (y0 + y1) / 2 - 1.3, BRIDGE.z); side.rotation.z = Math.atan2(y1 - y0, x1 - x0); side.scale.x = Math.hypot(x1 - x0, y1 - y0) / (x1 - x0); void m;
  };
  deckSeg(530, 660); deckSeg(660, 1260); deckSeg(1260, 1390);
  const stoneB = new THREE.MeshStandardMaterial({ map: concreteTexture('#8a7f70', false), roughness: 0.9 });
  for (const tx of BRIDGE.towers) { // tours à deux arches gothiques
    const tw = new THREE.Group(); tw.position.set(tx, 0, BRIDGE.z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(22, 12, 44), stoneB); base.position.y = -2; tw.add(base);
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(14, BRIDGE.towerH, 9), stoneB); leg.position.set(0, BRIDGE.towerH / 2, s * 15); tw.add(leg); col.addC(tx, 0, BRIDGE.z + s * 15, 14, BRIDGE.towerH, 9); }
    for (const y of [BRIDGE.deck + 22, BRIDGE.towerH - 14]) { const beam = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 21), stoneB); beam.position.y = y; tw.add(beam); col.addC(tx, y - 5, BRIDGE.z, 14, 10, 21); }
    const cap = new THREE.Mesh(new THREE.BoxGeometry(16, 3, 42), stoneB); cap.position.y = BRIDGE.towerH + 1.5; tw.add(cap);
    tw.traverse((m) => { m.castShadow = m.receiveShadow = true; }); root.add(tw);
  }
  // câbles porteurs (paraboles) + suspentes ; des boîtes fines le long des câbles servent d'accroche à la toile
  const cableM = new THREE.MeshStandardMaterial({ color: 0x8c949c, roughness: 0.4, metalness: 0.8 });
  const [ta, tb] = BRIDGE.towers, topY = BRIDGE.towerH + 2;
  const cableY = (x) => { if (x <= ta) return BRIDGE.deck + 4 + (topY - BRIDGE.deck - 4) * ((x - 660) / (ta - 660)) ** 2; if (x >= tb) return BRIDGE.deck + 4 + (topY - BRIDGE.deck - 4) * ((1260 - x) / (1260 - tb)) ** 2; const m = (ta + tb) / 2, u = (x - m) / (tb - m); return BRIDGE.deck + 6 + (topY - BRIDGE.deck - 6) * u * u; };
  const susp = [];
  for (const s of [-1, 1]) {
    const z = BRIDGE.z + s * 15, pts = [];
    for (let x = 660; x <= 1260; x += 10) pts.push(new THREE.Vector3(x, cableY(x), z));
    add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.8, 6), cableM), true);
    for (let x = 670; x < 1260; x += 10) { const y = cableY(x); if (y - BRIDGE.deck > 3) susp.push([x, (y + BRIDGE.deck) / 2, z, y - BRIDGE.deck]); col.addC(x, y - 0.8, z, 10, 1.6, 1.6, 'cable'); }
  }
  const sI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 4), cableM, susp.length);
  susp.forEach(([x, y, z, h], i) => { dm.position.set(x, y, z); dm.rotation.set(0, 0, 0); dm.scale.set(1, h, 1); dm.updateMatrix(); sI.setMatrixAt(i, dm.matrix); }); root.add(sI);
  // guirlandes de lumières le long des câbles la nuit
  for (const s of [-1, 1]) for (let x = 660; x <= 1260; x += 20) lampPts.push(x, cableY(x) + 1, BRIDGE.z + s * 15, 1);

  /* ---------- rive d'en face ---------- */
  const farG = add(new THREE.Mesh(quad(FAR.x0, FAR.z0, FAR.x1, FAR.z1, 0, 0, 0, PX, PZ), new THREE.MeshStandardMaterial({ map: concreteTexture('#5d5b57'), roughness: 1 })));
  farG.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 6; });
  quay(FAR.x0, FAR.z0, FAR.x1, FAR.z1);
  for (let i = 0; i < 6; i++) {
    const x = FAR.x0 + 140 + (i % 3) * 120, z = FAR.z0 + 60 + Math.floor(i / 3) * 280;
    place(`farwh${i % 2}`, { w: 90, d: 46, h: 14 + (i % 3) * 6, fh: 4, roof: 'flat', shop: false, door: '+z', facade: 'punched', win: [1.6, 1.4], bay: 4, lit: 0.3 }, podS[2 + (i % 2)], x, 0, z, 0);
  }

  /* ---------- île à la statue ---------- */
  const isl = add(new THREE.Mesh(new THREE.CylinderGeometry(STATUE.r, STATUE.r + 6, 6, 40), quayM)); isl.position.set(STATUE.x, -3, STATUE.z);
  const isg = add(new THREE.Mesh(new THREE.CircleGeometry(STATUE.r - 1, 40), grassM)); isg.rotation.x = -Math.PI / 2; isg.position.set(STATUE.x, 0.02, STATUE.z);
  const st = new THREE.Group(); st.position.set(STATUE.x, 0, STATUE.z);
  const fort = new THREE.Mesh(new THREE.CylinderGeometry(34, 36, 8, 11), stoneB); fort.position.y = 4; st.add(fort);
  const ped = new THREE.Mesh(new THREE.BoxGeometry(18, 30, 18), new THREE.MeshStandardMaterial({ color: 0xbfb6a4, roughness: 0.8 })); ped.position.y = 23; st.add(ped);
  const cu = new THREE.MeshStandardMaterial({ color: 0x5fa391, roughness: 0.55, metalness: 0.35 });
  const robe = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [5.5, 0], [5, 6], [4.4, 14], [3.6, 22], [3.2, 26], [2.2, 28], [0, 28.5]].map(([x, y]) => new THREE.Vector2(x, y)), 18), cu); robe.position.y = 38; st.add(robe);
  const head = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 10), cu); head.position.y = 69; st.add(head);
  for (let i = 0; i < 7; i++) { const ray = new THREE.Mesh(new THREE.ConeGeometry(0.35, 3, 4), cu), a = -0.9 + i * 0.3; ray.position.set(Math.sin(a) * 2.2, 70.5 + Math.cos(a) * 1.2, -0.6 + Math.cos(a) * 0.4); ray.rotation.z = -a; st.add(ray); }
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 12, 8), cu); arm.position.set(3.6, 72, 0); arm.rotation.z = -0.15; st.add(arm);
  const torch = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.7, 3, 10), cu); torch.position.set(4.6, 79, 0); st.add(torch);
  const flameM = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb340, emissiveIntensity: 1.5 }); flameM.userData.noLod = true;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.2, 10), flameM); flame.position.set(4.6, 82, 0); st.add(flame);
  const tab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4, 0.8), cu); tab.position.set(-3.6, 58, 1.4); tab.rotation.z = 0.3; st.add(tab);
  st.traverse((m) => { m.castShadow = true; }); root.add(st);
  const ts = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xffb350, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); ts.scale.setScalar(16); ts.position.set(STATUE.x + 4.6, 83, STATUE.z); root.add(ts);
  col.addC(STATUE.x, 0, STATUE.z, 18, 38, 18); col.addC(STATUE.x, 38, STATUE.z, 10, 46, 10);

  // les types ajoutés après la première fusion (entrepôts, rive d'en face) : seconde fusion avec leurs seuls emplacements
  const late = Object.entries(types).filter(([id]) => id.startsWith('wh') || id.startsWith('farwh')).map(([, t]) => t);
  if (late.length) root.add(K.cityOfTypes(late, 240));

  /* ---------- lampadaires (instances) + halos (un seul nuage de points) ---------- */
  const poleG = new THREE.CylinderGeometry(0.1, 0.14, 7, 6); poleG.translate(0, 3.5, 0);
  const armG = new THREE.BoxGeometry(1.8, 0.12, 0.12); armG.translate(0.8, 7, 0);
  const headG = new THREE.BoxGeometry(0.7, 0.18, 0.35); headG.translate(1.6, 6.9, 0);
  const lampHead = new THREE.MeshStandardMaterial({ color: 0x777777, emissive: 0xffd9a0, emissiveIntensity: 0 }); lampHead.userData.max = 2.5; lampHead.userData.noLod = true;
  const lamps = [];
  for (const b of walk) {
    const hw = b.w / 2 - 0.8, hd = b.d / 2 - 0.8;
    for (let x = -hw + 10; x <= hw - 10; x += 46) { lamps.push([b.cx + x, b.cz + hd, -Math.PI / 2]); lamps.push([b.cx + x, b.cz - hd, Math.PI / 2]); }
    for (const sx of [-1, 1]) lamps.push([b.cx + sx * hw, b.cz, sx > 0 ? 0 : Math.PI]);
  }
  const pI = new THREE.InstancedMesh(poleG, darkM, lamps.length), aI = new THREE.InstancedMesh(armG, darkM, lamps.length), hI = new THREE.InstancedMesh(headG, lampHead, lamps.length);
  lamps.forEach(([x, z, yaw], i) => {
    dm.position.set(x, 0.16, z); dm.rotation.set(0, yaw, 0); dm.scale.set(1, 1, 1); dm.updateMatrix();
    pI.setMatrixAt(i, dm.matrix); aI.setMatrixAt(i, dm.matrix); hI.setMatrixAt(i, dm.matrix);
    lampPts.push(x + Math.cos(yaw) * 1.6, 6.8, z - Math.sin(yaw) * 1.6, 0);
  });
  pI.castShadow = true; root.add(pI, aI, hI);
  // flaques de lumière au sol sous les lampadaires (nuit) : un seul maillage instancié, additif
  const poolG = new THREE.PlaneGeometry(16, 16); poolG.rotateX(-Math.PI / 2);
  const poolM = new THREE.MeshBasicMaterial({ map: glow(), color: 0xffb468, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); poolM.userData.noLod = true;
  const pools = new THREE.InstancedMesh(poolG, poolM, lamps.length);
  lamps.forEach(([x, z, yaw], i) => { dm.position.set(x + Math.cos(yaw) * 2.2, 0.2, z - Math.sin(yaw) * 2.2); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); pools.setMatrixAt(i, dm.matrix); });
  pools.frustumCulled = false; pools.renderOrder = 2; root.add(pools);
  const lp = new Float32Array(lampPts.length / 4 * 3), lc = new Float32Array(lampPts.length / 4 * 3);
  for (let i = 0; i < lampPts.length / 4; i++) {
    lp.set([lampPts[i * 4], lampPts[i * 4 + 1], lampPts[i * 4 + 2]], i * 3);
    lc.set(lampPts[i * 4 + 3] === 2 ? [1, 0.15, 0.1] : lampPts[i * 4 + 3] ? [1, 0.95, 0.75] : [1, 0.78, 0.45], i * 3);
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  const lampGlow = new THREE.Points(lg, new THREE.PointsMaterial({ size: 9, map: glow(), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  lampGlow.userData.noLod = true; lampGlow.frustumCulled = false; root.add(lampGlow);

  /* ---------- nuit : fenêtres, vitrines, lampadaires, couronne, écrans ---------- */
  function setNight(n, t) {
    for (const m of night) {
      if (m.extra) { m.lit.emissiveIntensity = m.lit.userData.max * n; continue; }
      K.setNight(m, n);
    }
    lampHead.emissiveIntensity = lampHead.userData.max * n; shafts.setNight(n); crownMat.color.setScalar(0.25 + n * 0.9);
    lampGlow.material.opacity = Math.min(1, n * 1.3); poolM.opacity = n * 0.5;
    for (const m of adMats) m.emissiveIntensity = 0.5 + n * 1.3;
    const on = (t * 1.1) % 1 < 0.5;
    for (const b of blinkers) b.visible = on;
  }

  // hauteur du sol (rue, toit, tablier du pont) sous (x, z) quand on est à la hauteur y ; eau hors des terres
  function floor(x, z, y, r = 0.3) {
    let g = onLand(x, z) ? (inRect(PARK_IN, x, z) || !onLandStrict(x, z) ? 0.12 : 0.16 * sidewalkAt(x, z)) : WATER_Y;
    if (Math.abs(z - BRIDGE.z) < BRIDGE.w / 2) { const by = bridgeY(x); if (by !== null && y > by - 1.2 && by > g) g = by; }
    return Math.max(g, col.ground(x, z, y, r));
  }
  const onLandStrict = (x, z) => x > ISLAND.x0 && x < ISLAND.x1 && z > ISLAND.z0 && z < ISLAND.z1;
  // trottoir : 1 sur un îlot (hors chaussée), 0 sur la chaussée
  function sidewalkAt(x, z) {
    const u = ((x + 654) % PX + PX) % PX, v = ((z + 1134) % PZ + PZ) % PZ;
    return u > AV / 2 && u < PX - AV / 2 && v > ST / 2 && v < PZ - ST / 2 ? 1 : 0;
  }
  const water = (x, z) => !onLand(x, z) && !(Math.abs(z - BRIDGE.z) < BRIDGE.w / 2 && bridgeY(x) !== null);

  return { root, col, floor, water, WATER_Y, setNight, sidewalkAt, bridgeY, blocks: BL, neon, lamps, lampMeshes: [pI, aI, hI], landmarks: LANDMARK, waterMat };
}
