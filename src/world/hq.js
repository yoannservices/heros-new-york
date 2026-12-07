/* QG volant au-dessus de Midtown : coque profilée, pont d'envol marqué, tour de commandement éclairée, quatre turbines
   lumineuses sous la coque, feux de bord. Trois consoles sur le pont (E) : améliorations, roue des héros, sauvegarde.
   Le pont est solide (boîtes de collision) : on y réapparaît, on s'y pose, on en saute pour plonger sur la ville. */
import * as THREE from 'three';
import { HQ } from './layout.js';
import { canvas, glowSprite, V } from '../core/util.js';

export function buildHQ(G) {
  const g = new THREE.Group(); g.position.set(HQ.x, HQ.y, HQ.z); G.scene.add(g);
  const hullM = new THREE.MeshPhysicalMaterial({ color: 0x4a5260, metalness: 0.7, roughness: 0.4, clearcoat: 0.3 }), darkM = new THREE.MeshStandardMaterial({ color: 0x23272e, metalness: 0.6, roughness: 0.5 });
  const glowC = new THREE.MeshStandardMaterial({ color: 0x0a2030, emissive: 0x39d5ff, emissiveIntensity: 2.5 }); glowC.userData.noLod = true;
  const L = 230, W = 92;
  // coque : profil tourné (fuseau aplati) couché le long de z
  const prof = [[0, -115], [14, -108], [30, -90], [42, -55], [46, -10], [44, 40], [36, 85], [20, 108], [0, 116]].map(([r, z]) => new THREE.Vector2(r, z));
  const hull = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), hullM); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.32); hull.position.y = -16.5; g.add(hull); // sommet de la coque 1,5 m sous le pont
  // pont d'envol
  const dc = canvas(256, 1024), d = dc.getContext('2d'); d.fillStyle = '#2e333b'; d.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 9000; i++) { d.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; d.fillRect(Math.random() * 256, Math.random() * 1024, 2, 2); }
  d.strokeStyle = '#e8e2c8'; d.lineWidth = 4; d.setLineDash([30, 24]); d.beginPath(); d.moveTo(128, 40); d.lineTo(128, 984); d.stroke(); d.setLineDash([]);
  d.fillStyle = '#e8e2c8'; for (let y = 60; y < 980; y += 120) { d.fillRect(20, y, 30, 8); d.fillRect(206, y, 30, 8); }
  d.strokeStyle = '#39d5ff'; d.lineWidth = 6; for (const y of [250, 760]) { d.beginPath(); d.arc(128, y, 70, 0, 7); d.stroke(); d.font = '700 90px "Saira Condensed", sans-serif'; d.fillStyle = '#39d5ff'; d.textAlign = 'center'; d.fillText('H', 128, y + 32); }
  const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace; dt.anisotropy = 8;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(W - 24, 3, L - 50), [darkM, darkM, new THREE.MeshStandardMaterial({ map: dt, roughness: 0.8, metalness: 0.2 }), darkM, darkM, darkM]);
  deck.position.y = -1.5; deck.receiveShadow = true; g.add(deck);
  G.world.col.add(HQ.x - (W - 24) / 2, HQ.y - 22, HQ.z - (L - 50) / 2, HQ.x + (W - 24) / 2, HQ.y, HQ.z + (L - 50) / 2, 'hq');
  // tour de commandement
  const tw = new THREE.Group(); tw.position.set(28, 0, -20); g.add(tw);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(14, 22, 40), hullM); tb.position.y = 11; tw.add(tb);
  const win = new THREE.Mesh(new THREE.BoxGeometry(14.2, 2.2, 40.2), glowC); win.position.y = 17; tw.add(win);
  const tt = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 26), darkM); tt.position.y = 25; tw.add(tt);
  for (const z of [-8, 6]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 22, 6), darkM); a.position.set(0, 39, z); tw.add(a); const s = glowSprite(0xff3020, 3); s.position.set(0, 50, z); tw.add(s); }
  G.world.col.add(HQ.x + 28 - 7, HQ.y, HQ.z - 20 - 20, HQ.x + 28 + 7, HQ.y + 28, HQ.z - 20 + 20, 'hq');
  // turbines sous la coque (anneaux lumineux) et feux de bord
  for (const [x, z] of [[-34, -60], [34, -60], [-34, 60], [34, 60]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(13, 1.6, 10, 36), darkM); ring.rotation.x = Math.PI / 2; ring.position.set(x, -32, z); g.add(ring);
    const core = new THREE.Mesh(new THREE.CircleGeometry(11.5, 32), glowC); core.rotation.x = Math.PI / 2; core.position.set(x, -32.5, z); g.add(core);
    const sp = glowSprite(0x6fe0ff, 40, 0.5); sp.position.set(x, -36, z); g.add(sp);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 12, 6, 32, 1, true), hullM); pod.position.set(x, -30, z); g.add(pod);
  }
  const lights = [];
  for (let z = -85; z <= 85; z += 17) for (const s of [-1, 1]) { const l = glowSprite(s > 0 ? 0x30ff70 : 0xff3040, 2.2); l.position.set(s * (W / 2 - 13), 0.6, z); g.add(l); lights.push(l); }
  // consoles du pont
  const consoles = [
    { key: 'upgrades', label: 'Améliorations', x: -14, z: 20 }, { key: 'heroes', label: 'Héros', x: 0, z: 20 }, { key: 'save', label: 'Sauvegarde', x: 14, z: 20 },
  ];
  for (const c of consoles) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 1.3, 12), darkM); p.position.set(c.x, 0.65, c.z); g.add(p);
    const scr = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.1, 24), glowC); scr.position.set(c.x, 1.4, c.z); g.add(scr);
    const holo = glowSprite(0x39d5ff, 3, 0.6); holo.position.set(c.x, 2.6, c.z); g.add(holo); c.holo = holo;
    c.world = V(HQ.x + c.x, HQ.y, HQ.z + c.z);
  }
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return {
    consoles,
    update(t) { lights.forEach((l, i) => { l.material.opacity = (Math.sin(t * 3 + i * 0.5) > 0.3) ? 1 : 0.25; }); for (const c of consoles) c.holo.position.y = 2.6 + Math.sin(t * 2 + c.x) * 0.2; },
    near(p) { return consoles.find((c) => c.world.distanceTo(p) < 3.2); },
  };
}
