/* Corps humain procédural articulé (1,85 m) : bassin, buste, tête, bras et jambes en deux segments, mains, pieds.
   Formes par tour (LatheGeometry) pour des muscles lisses ; chaque héros peint les zones (mat(zone)) et ajoute ses pièces.
   Poses par angles cibles amortis : course, saut, vol, balancement, ramper, planer, coups. */
import * as THREE from 'three';
import { damp } from '../core/util.js';

const v2 = (x, y) => new THREE.Vector2(x, y);
// membre : profil (rayon selon la hauteur), axe -y depuis l'articulation
function limb(len, prof, seg = 12, sx = 1, sz = 1) {
  const pts = prof.map(([t, r]) => v2(r, -t * len));
  pts.unshift(v2(0.0001, 0)); pts.push(v2(0.0001, -len));
  const g = new THREE.LatheGeometry(pts.reverse(), seg); g.scale(sx, 1, sz); g.computeVertexNormals(); return g;
}
const ARM_U = [[0, 0.07], [0.12, 0.077], [0.45, 0.066], [0.85, 0.052], [1, 0.047]];
const ARM_L = [[0, 0.052], [0.18, 0.057], [0.55, 0.046], [0.92, 0.035], [1, 0.033]];
const LEG_U = [[0, 0.105], [0.15, 0.11], [0.55, 0.084], [0.9, 0.064], [1, 0.058]];
const LEG_L = [[0, 0.058], [0.12, 0.066], [0.35, 0.064], [0.8, 0.04], [1, 0.037]];

export function makeBody(mat, o = {}) {
  const S = o.scale || 1, bulk = o.bulk || 1, root = new THREE.Group(), M = (z) => mat(z) || mat('suit');
  const J = (name, parent, x, y, z) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); r[name] = g; return g; };
  const mesh = (g, m, parent) => { const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; parent.add(x); return x; };
  const r = {};
  r.root = root; r.body = J('body', root, 0, 0.93 * S, 0); r.body.scale.setScalar(S); // pivot du corps au bassin (vol couché)
  r.hips = J('hips', r.body, 0, 0, 0);
  mesh(limb(0.2, [[0, 0.13], [0.5, 0.155], [1, 0.14]], 14, 1.25 * bulk, 0.85), M('hips'), r.hips).position.y = 0.12;
  r.spine = J('spine', r.hips, 0, 0.1, 0);
  // buste : torse en V (épaules larges, taille fine), pectoraux, dos
  const torso = limb(0.46, [[0, 0.155], [0.3, 0.17], [0.65, 0.212], [0.86, 0.208], [1, 0.145]], 18, 1.36 * bulk, 0.74);
  torso.rotateX(Math.PI); // profil de la taille (bas) aux épaules (haut)
  r.chest = J('chest', r.spine, 0, 0, 0);
  r.torso = mesh(torso, M('torso'), r.chest);
  const pec = new THREE.SphereGeometry(0.105, 14, 10); pec.scale(1.1 * bulk, 0.75, 0.55);
  for (const s of [-1, 1]) { const p = mesh(pec, M('torso'), r.chest); p.position.set(s * 0.085 * bulk, 0.33, 0.085); }
  const ab = new THREE.SphereGeometry(0.12, 12, 10); ab.scale(1.05 * bulk, 1.25, 0.5); mesh(ab, M('torso'), r.chest).position.set(0, 0.12, 0.07);
  for (const s of [-1, 1]) { const tr = new THREE.SphereGeometry(0.08, 10, 8); tr.scale(1.3, 0.6, 0.9); const t = mesh(tr, M('torso'), r.chest); t.position.set(s * 0.12 * bulk, 0.44, -0.02); t.rotation.z = s * 0.4; }
  r.neck = J('neck', r.chest, 0, 0.47, 0);
  mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.1, 12), M('neck'), r.neck).position.y = 0.04;
  r.head = J('head', r.neck, 0, 0.09, 0.01);
  const hg = new THREE.SphereGeometry(0.105, 22, 16); hg.scale(0.9, 1.12, 1.02);
  r.skull = mesh(hg, M('head'), r.head); r.skull.position.y = 0.1;
  const jaw = new THREE.SphereGeometry(0.075, 14, 10); jaw.scale(1, 0.8, 1.05); mesh(jaw, M('head'), r.head).position.set(0, 0.04, 0.025);
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const sh = J('shoulder' + side, r.chest, s * 0.2 * bulk, 0.42, -0.01);
    const delt = new THREE.SphereGeometry(0.078, 14, 10); delt.scale(1.05 * bulk, 0.95, 1); mesh(delt, M('shoulder'), sh);
    const ua = J('arm' + side, sh, s * 0.02, -0.02, 0); ua.rotation.z = s * 0.08;
    mesh(limb(0.29, ARM_U, 12, bulk, bulk), M('arm'), ua);
    const la = J('fore' + side, ua, 0, -0.29, 0);
    mesh(limb(0.26, ARM_L, 12, bulk, bulk), M('fore'), la);
    const hand = J('hand' + side, la, 0, -0.26, 0);
    const palm = new THREE.BoxGeometry(0.075, 0.09, 0.03); palm.translate(0, -0.045, 0); mesh(palm, M('hand'), hand);
    const fing = new THREE.BoxGeometry(0.07, 0.07, 0.026); fing.translate(0, -0.035, 0); const f = mesh(fing, M('hand'), hand); f.position.set(0, -0.085, 0.005); f.rotation.x = 0.5;
    const th = new THREE.BoxGeometry(0.022, 0.055, 0.022); th.translate(0, -0.027, 0); const t = mesh(th, M('hand'), hand); t.position.set(-s * 0.04, -0.03, 0.015); t.rotation.z = -s * 0.5;
    r['fingers' + side] = f;
    const th2 = J('thigh' + side, r.hips, s * 0.1 * bulk, 0.04, 0);
    mesh(limb(0.45, LEG_U, 14, bulk, bulk), M('thigh'), th2);
    const sn = J('shin' + side, th2, 0, -0.45, 0);
    mesh(limb(0.44, LEG_L, 12, bulk, bulk), M('shin'), sn);
    const ft = J('foot' + side, sn, 0, -0.44, 0);
    const fg = new THREE.BoxGeometry(0.095, 0.075, 0.24); fg.translate(0, -0.045, 0.05); mesh(fg, M('foot'), ft);
    const toe = new THREE.SphereGeometry(0.05, 10, 6); toe.scale(1, 0.7, 1.1); mesh(toe, M('foot'), ft).position.set(0, -0.055, 0.16);
    Object.assign(r, { ['sh' + side]: sh });
  }
  r.pose = { };
  r.t = 0;
  return r;
}

// angles cibles des articulations (radians) : x = tangage (avant/arrière), z = écart
const J = ['spine', 'chest', 'neck', 'head', 'armL', 'armR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
function base() { const o = {}; for (const j of J) o[j] = [0, 0, 0]; o.armL[2] = -0.08; o.armR[2] = 0.08; o.lift = 0; o.bodyX = 0; o.bodyZ = 0; return o; }

/* pose(r, s, dt) ; s = { mode, speed, phase, lean, air, punch, aimL, aimR, look } — modes :
   idle, run, sprint (Flash), air, fly (horizontal), hover, swing, crawl, glide, land, sit (véhicule), carry */
export function pose(r, s, dt) {
  const p = base(), ph = s.phase || 0, sp = Math.min(1, (s.speed || 0) / 7), sin = Math.sin, cos = Math.cos;
  switch (s.mode) {
    case 'run': case 'sprint': {
      const k = s.mode === 'sprint' ? 1.25 : 0.4 + sp * 0.75;
      p.thighL[0] = -sin(ph) * 0.9 * k; p.thighR[0] = sin(ph) * 0.9 * k;
      p.shinL[0] = Math.max(0, cos(ph)) * 1.3 * k + 0.1; p.shinR[0] = Math.max(0, -cos(ph)) * 1.3 * k + 0.1;
      p.armL[0] = sin(ph) * 0.8 * k; p.armR[0] = -sin(ph) * 0.8 * k; p.foreL[0] = -0.6 - k * 0.6; p.foreR[0] = -0.6 - k * 0.6;
      p.spine[0] = 0.08 + k * 0.18 + (s.mode === 'sprint' ? 0.35 : 0); p.chest[1] = sin(ph) * 0.12 * k; p.head[0] = -p.spine[0] * 0.7;
      p.lift = Math.abs(sin(ph)) * 0.05 * k;
      if (s.mode === 'sprint') { p.armL[0] = sin(ph) * 1.3; p.armR[0] = -sin(ph) * 1.3; p.foreL[0] = p.foreR[0] = -1.4; }
      break;
    }
    case 'air': {
      const up = s.vy > 0;
      p.thighL[0] = up ? -0.9 : -0.3; p.thighR[0] = up ? 0.2 : -0.6; p.shinL[0] = up ? 1.4 : 0.6; p.shinR[0] = up ? 0.4 : 0.9;
      p.armL[0] = -0.4; p.armR[0] = 0.5; p.armL[2] = -0.6; p.armR[2] = 0.6; p.foreL[0] = p.foreR[0] = -0.6; p.spine[0] = 0.1;
      const T = s.turn || 0, aR = s.accR || 0; // virage en l'air : roulis, tête et buste dans le virage, bras qui équilibrent
      p.bodyZ = -T * 0.4; p.head[1] = T * 0.4; p.chest[1] = T * 0.2; p.armL[2] -= Math.max(0, aR) * 0.6; p.armR[2] += Math.max(0, -aR) * 0.6; p.thighL[2] = -aR * 0.3; p.thighR[2] = -aR * 0.3;
      break;
    }
    /* Modes de vol : le corps réagit au mouvement (s.turn virage, s.accF/accR/accY accélérations, en g environ) :
       roulis dans les virages, tête qui regarde dans le virage, buste qui pivote, jambes qui traînent vers l'extérieur
       et battent avec le vent, bras qui équilibrent au freinage. */
    case 'fly': { // corps à l'horizontale, bras le long du corps (réacteurs), jambes jointes
      const T = s.turn || 0, brake = Math.max(0, -(s.accF || 0)), push = Math.max(0, s.accF || 0), fk = s.flyK ?? 1, w = Math.min(1, (s.speed3 || 0) / 40), tt = s.time || 0;
      const path = Math.atan2(s.vy || 0, Math.max(1, s.speed || 0)); // pente de la trajectoire : debout en montée, tête en bas en piqué
      p.bodyX = fk < 0 ? 1.35 * fk : Math.min(2.8, Math.max(0, (1.35 - path * 0.9) * fk - brake * 0.6)); p.bodyZ = -T * 0.55; // fk < 0 : plongeon de Spider-Man
      p.armL[0] = 0.15 + push * 0.3 - brake * 1.3; p.armR[0] = 0.15 + push * 0.3 - brake * 1.3; p.armL[2] = -0.25 - brake * 0.6 + T * 0.15; p.armR[2] = 0.25 + brake * 0.6 + T * 0.15; p.handL[0] = p.handR[0] = 0.9;
      p.foreL[0] = p.foreR[0] = -brake * 0.8;
      p.thighL[0] = 0.05 - brake * 0.9 + sin(tt * 9) * 0.05 * w; p.thighR[0] = 0.05 - brake * 0.9 - sin(tt * 9 + 1) * 0.05 * w;
      p.shinL[0] = 0.15 + brake * 0.9 + Math.abs(sin(tt * 7)) * 0.08 * w; p.shinR[0] = 0.15 + brake * 0.9 + Math.abs(sin(tt * 7 + 2)) * 0.08 * w;
      p.thighL[2] = 0.03 - T * 0.3; p.thighR[2] = -0.03 - T * 0.3;
      p.head[0] = (fk < 0 ? -1.1 * fk : -p.bodyX * 0.8) + brake * 0.5; p.head[1] = T * 0.45; p.chest[1] = T * 0.2; p.spine[2] = T * 0.15;
      if (s.superman) { p.armR[0] = -2.9; p.armR[2] = 0.15 + T * 0.3; p.armL[0] = 0.1 - brake; p.foreR[0] = 0; }
      break;
    }
    case 'hover': { // jambes qui pendent avec de l'inertie, buste incliné vers l'accélération (comme un hélicoptère)
      const aF = s.accF || 0, aR = s.accR || 0, T = s.turn || 0, tt = s.time || 0, v = Math.min(1, (s.speed || 0) / 15);
      p.bodyX = aF * 0.35 + v * 0.25; p.bodyZ = aR * 0.3 - T * 0.2;
      p.armL[2] = -0.35 - Math.max(0, -aR) * 0.5; p.armR[2] = 0.35 + Math.max(0, aR) * 0.5; p.armL[0] = 0.1 + aF * 0.4; p.armR[0] = 0.1 + aF * 0.4; p.handL[0] = p.handR[0] = 1.1; p.foreL[0] = p.foreR[0] = -0.3;
      p.thighL[0] = -0.1 + sin(tt * 1.6) * 0.06 + aF * 0.7 + v * 0.3; p.thighR[0] = 0.05 + sin(tt * 1.6 + 1.3) * 0.05 + aF * 0.7 + v * 0.3;
      p.thighL[2] = 0.05 + aR * 0.5; p.thighR[2] = -0.05 + aR * 0.5; p.shinL[0] = 0.3 + v * 0.3; p.shinR[0] = 0.2 + v * 0.35;
      p.head[1] = T * 0.4; p.chest[1] = T * 0.15; p.lift = sin(tt * 2.2) * 0.04;
      break;
    }
    case 'swing': { // bras droit tendu vers la toile, jambes qui suivent l'élan et l'accélération, buste qui pivote
      const k = s.swingK || 0, T = s.turn || 0, aF = s.accF || 0, aR = s.accR || 0;
      p.armR[0] = -2.7; p.armR[2] = 0.25; p.foreR[0] = -0.1; p.armL[0] = -0.3 - k * 0.6 + aF * 0.5; p.armL[2] = -0.7 - Math.abs(T) * 0.5; p.foreL[0] = -1.1 + Math.abs(aR) * 0.5;
      p.thighL[0] = -0.9 - k * 0.5 + aF * 0.5; p.thighR[0] = -0.3 + k * 0.4 + aF * 0.6; p.shinL[0] = 1.6 - k * 0.4; p.shinR[0] = 0.8 + k * 0.5;
      p.thighL[2] = 0.1 - aR * 0.4; p.thighR[2] = -0.1 - aR * 0.4;
      p.spine[0] = -0.15 + k * 0.3; p.chest[1] = T * 0.35; p.head[1] = T * 0.5; p.head[0] = -k * 0.3;
      break;
    }
    case 'flip': { // figure : en boule (salto) ou étiré (vrille)
      if (s.tuck) { p.thighL[0] = p.thighR[0] = -2.0; p.shinL[0] = p.shinR[0] = 2.2; p.spine[0] = 0.7; p.armL[0] = p.armR[0] = -1.0; p.foreL[0] = p.foreR[0] = -1.5; p.head[0] = 0.4; }
      else { p.armL[0] = p.armR[0] = -2.9; p.armL[2] = -0.2; p.armR[2] = 0.2; p.thighL[0] = 0.1; p.thighR[0] = -0.1; p.shinL[0] = 0.1; p.shinR[0] = 0.3; p.spine[0] = -0.15; }
      break;
    }
    case 'crawl': { // à quatre pattes contre le mur (le corps est tourné par le contrôleur)
      const a = sin(ph), b = cos(ph);
      p.armL[0] = -2.2 + a * 0.5; p.armR[0] = -2.2 - a * 0.5; p.armL[2] = -0.7; p.armR[2] = 0.7; p.foreL[0] = -0.9; p.foreR[0] = -0.9;
      p.thighL[0] = -1.2 - b * 0.4; p.thighR[0] = -1.2 + b * 0.4; p.thighL[2] = 0.5; p.thighR[2] = -0.5; p.shinL[0] = 1.9; p.shinR[0] = 1.9;
      p.head[0] = -0.9; p.spine[0] = 0.2;
      break;
    }
    case 'glide': { // ailes : roulis dans les virages, bras intérieur replié, bras ramenés en piqué, jambes qui battent
      const T = s.turn || 0, dive = Math.min(1, Math.max(0, -(s.vy || 0) - 6) / 20), tt = s.time || 0, w = Math.min(1, (s.speed3 || 0) / 25);
      p.bodyX = 1.1 + dive * 0.25; p.bodyZ = -T * 0.6;
      p.armL[2] = -1.35 + Math.max(0, T) * 0.35 + dive * 0.7; p.armR[2] = 1.35 - Math.max(0, -T) * 0.35 - dive * 0.7; p.armL[0] = 0.15 + dive * 0.5; p.armR[0] = 0.15 + dive * 0.5;
      p.head[0] = -0.9; p.head[1] = T * 0.4; p.chest[1] = T * 0.15;
      p.thighL[0] = 0.1 + sin(tt * 8) * 0.05 * w; p.thighR[0] = 0.1 - sin(tt * 8 + 0.7) * 0.05 * w; p.thighL[2] = -T * 0.25; p.thighR[2] = -T * 0.25; p.shinL[0] = p.shinR[0] = 0.2;
      break;
    }
    case 'fall': { // chute rapide : bras écartés qui battent, jambes qui pédalent, buste penché face au vent
      const a = sin(ph), b = cos(ph * 1.3);
      p.armL[2] = -1.5 + a * 0.35; p.armR[2] = 1.5 - b * 0.35; p.armL[0] = -0.6 + b * 0.4; p.armR[0] = -0.6 + a * 0.4; p.foreL[0] = -0.5 + a * 0.3; p.foreR[0] = -0.5 - b * 0.3;
      p.thighL[0] = -0.5 + a * 0.45; p.thighR[0] = -0.5 - a * 0.45; p.shinL[0] = 0.9 - a * 0.4; p.shinR[0] = 0.9 + a * 0.4; p.thighL[2] = 0.25; p.thighR[2] = -0.25;
      p.bodyX = 0.55; p.head[0] = -0.6; p.spine[0] = -0.2;
      break;
    }
    case 'roll': { // roulade : en boule
      p.thighL[0] = p.thighR[0] = -2.2; p.shinL[0] = p.shinR[0] = 2.3; p.spine[0] = 0.9; p.head[0] = 0.5;
      p.armL[0] = p.armR[0] = -1.2; p.foreL[0] = p.foreR[0] = -1.6; p.armL[2] = -0.3; p.armR[2] = 0.3; p.lift = -0.25;
      break;
    }
    case 'land': {
      p.thighL[0] = -1.4; p.shinL[0] = 2.2; p.thighR[0] = 0.4; p.shinR[0] = 1.9; p.spine[0] = 0.6; p.armR[0] = 0.2; p.armR[2] = 0.3; p.armL[0] = -0.2; p.armL[2] = -0.9; p.foreL[0] = -0.4; p.lift = -0.45; p.head[0] = -0.4;
      break;
    }
    case 'sit': {
      p.thighL[0] = p.thighR[0] = -1.4; p.shinL[0] = p.shinR[0] = 1.3; p.armL[0] = p.armR[0] = -0.9; p.foreL[0] = p.foreR[0] = -0.5; p.lift = -0.42;
      break;
    }
    default: { // repos : respiration
      const b = sin(ph * 0.35) * 0.02; p.chest[0] = -b; p.armL[2] = -0.14 - b; p.armR[2] = 0.14 + b; p.foreL[0] = p.foreR[0] = -0.15; p.thighL[2] = 0.04; p.thighR[2] = -0.04;
    }
  }
  if (s.lean) { p.spine[2] = -s.lean * 0.5; p.head[2] = s.lean * 0.3; }
  // gestes par-dessus la pose : coups, visée d'une main (rayons, toile)
  const arm = (side, g) => { if (!g) return; const A = p['arm' + side], F = p['fore' + side]; A[0] = A[0] * (1 - g) + -1.55 * g; A[2] = A[2] * (1 - g) + (side === 'L' ? 0.1 : -0.1) * g; F[0] *= 1 - g; p['hand' + side][0] = p['hand' + side][0] * (1 - g) + -1.2 * g * (s.palm ? 1 : 0); };
  arm('R', s.aimR); arm('L', s.aimL);
  if (s.punch) { const side = s.punchSide || 'R', g = Math.sin(Math.min(1, s.punch) * Math.PI); arm(side, g); p.chest[1] += (side === 'R' ? -1 : 1) * g * 0.45; }
  if (s.kick) { const g = Math.sin(Math.min(1, s.kick) * Math.PI); p.thighR[0] = -1.5 * g; p.shinR[0] = 0.2; p.spine[0] -= 0.3 * g; }
  const k = s.snap ? 60 : (s.mode === 'sprint' || s.mode === 'roll' ? 30 : 14);
  for (const j of J) {
    const o = r[j]; if (!o) continue;
    const t = p[j]; o.rotation.x = damp(o.rotation.x, t[0], k, dt); o.rotation.y = damp(o.rotation.y, t[1], k, dt); o.rotation.z = damp(o.rotation.z, t[2], k, dt);
  }
  r.hips.position.y = damp(r.hips.position.y, p.lift, k, dt);
  r.body.rotation.x = damp(r.body.rotation.x, p.bodyX, 8, dt);
  r.body.rotation.z = damp(r.body.rotation.z, s.bodyRoll ?? p.bodyZ, 6, dt);
  if (s.look !== undefined && r.neck) r.neck.rotation.x = damp(r.neck.rotation.x, s.look * 0.5, 10, dt);
}

// matériaux courants
export const mats = {
  suit: (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: o.r ?? 0.55, metalness: o.m ?? 0.05, clearcoat: o.cc ?? 0.2, clearcoatRoughness: 0.5, map: o.map || null, sheen: o.sheen ?? 0.15, sheenColor: new THREE.Color(o.sheenColor ?? c).multiplyScalar(0.5) }),
  metal: (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: o.r ?? 0.28, metalness: 0.95, clearcoat: o.cc ?? 0.8, clearcoatRoughness: 0.15 }),
  glow: (c, i = 3) => { const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 }); m.userData.noLod = true; return m; },
  skin: (c = 0xd6a684) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }),
  cloth: (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.85, side: o.side ?? THREE.FrontSide }),
};
