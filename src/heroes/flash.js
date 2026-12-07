/* Flash : course hypersonique jusqu'à 1 200 km/h (Maj maintenu), paliers avec bang, champ de vision qui s'élargit,
   traînée d'éclairs, souffle sur les voitures et les passants ; course sur les murs (on monte les tours) et sur l'eau ;
   Force véloce (F) : temps ralenti (monde ×0,06, Flash ×0,3, virage en temps réel pour les virages serrés) ; tornade (1), éclair lancé (2), coups en chaîne (3), rafale de coups (clic). */
import * as THREE from 'three';
import { Hero, GRAV } from './Hero.js';
import { makeBody, mats } from './body.js';
import { V, clamp, damp, dampA, kmh, canvas } from '../core/util.js';

const t1 = V(), t2 = V(), t3 = V();
const TIERS = [55, 140, 250]; // m/s : paliers (bang)

function emblemTex() {
  const c = canvas(128, 128), g = c.getContext('2d'); g.fillStyle = '#f2c230'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
  g.fillStyle = '#f2c230'; g.beginPath(); [[78, 6], [44, 60], [66, 62], [40, 122], [90, 52], [68, 50], [92, 6]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
  g.strokeStyle = '#b8860b'; g.lineWidth = 3; g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Flash extends Hero {
  build() {
    const red = mats.suit(0xb3121c, { r: 0.4, cc: 0.5, sheen: 0.6 }), gold = mats.metal(0xe0ad2a, { r: 0.3 });
    const zone = { torso: red, head: red, hips: red, thigh: red, shin: gold, foot: gold, shoulder: red, arm: red, fore: red, hand: red, neck: red };
    const r = makeBody((z) => zone[z], { bulk: 0.94 });
    const em = new THREE.Mesh(new THREE.CircleGeometry(0.075, 28), new THREE.MeshStandardMaterial({ map: emblemTex(), roughness: 0.4, metalness: 0.3 })); em.position.set(0, 0.34, 0.142); r.chest.add(em);
    for (const s of [-1, 1]) { // ailettes en éclair sur la cagoule
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.09, 4), gold); w.position.set(s * 0.1, 0.13, 0); w.rotation.set(0, 0, s * -1.1); r.head.add(w);
      const w2 = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.06, 4), gold); w2.position.set(s * 0.13, 0.16, -0.01); w2.rotation.set(0, 0, s * -0.7); r.head.add(w2);
    }
    const skin = mats.skin(0xd8aa86), face = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10, -0.9, 1.8, 1.4, 1.2), skin); face.position.set(0, 0.1, 0.03); face.scale.set(1, 1, 1.05); r.head.add(face);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.015, 6, 24), gold); belt.rotation.x = Math.PI / 2; belt.scale.set(1.2, 0.85, 1); belt.position.y = 0.13; r.hips.add(belt);
    // étincelles électriques autour du corps (halos)
    return r;
  }
  constructor(G, def) {
    super(G, def);
    this.spd = 0; this.tier = 0; this.energy = 1; this.slowOn = false; this.cdTor = 0; this.cdBolt = 0; this.cdChain = 0; this.torT = 0; this.trail = []; this.st = 'run'; this.flurry = 0;
    this.noRoll = true; // il retombe en courant
  }
  get powers() {
    const c = (t, m) => clamp(1 - t / m, 0, 1);
    return [{ k: 'F', name: 'Force véloce', ready: this.energy, on: this.slowOn }, { k: '1', name: 'Tornade', ready: c(this.cdTor, 7), on: this.torT > 0 }, { k: '2', name: 'Éclair', ready: c(this.cdBolt, 2.5) }, { k: '3', name: 'Coups en chaîne', ready: c(this.cdChain, 6) }];
  }
  hud() {
    const sp = Math.hypot(this.vel.x, this.vel.y, this.vel.z);
    return { energy: this.energy, energyName: 'FORCE VÉLOCE', speed: sp, speedLines: clamp((sp - 20) / 120, 0, 1), lineColor: 'rgba(255,215,120,1)', status: this.st === 'wall' ? 'Course murale' : this.onWater ? 'Sur l’eau' : sp > 250 ? 'Hypervitesse' : sp > 140 ? 'Supersonique' : sp > 40 ? 'Vitesse' : '', cross: this.G.rig.fp ? 'dot' : '' };
  }
  camInfo() {
    const sp = this.spd;
    return { dist: 4.4 + clamp(sp / 60, 0, 4.5), height: 1.35, fovAdd: clamp(sp / 9, 0, 34), shoulder: 0.35, follow: 26 + clamp(sp / 10, 0, 20) };
  }
  update(dt, I) {
    const G = this.G; this.t += dt; this.heal(dt);
    for (const k of ['cdTor', 'cdBolt', 'cdChain']) this[k] = Math.max(0, this[k] - dt);
    /* Force véloce (F) : le temps ralentit pour tout le monde, Flash compris (×0,3) ; seul le virage reste en temps réel :
       à pleine vitesse, le rayon de virage devient environ 5 fois plus court (virages serrés) */
    if (I.hit.special) { this.slowOn = !this.slowOn && this.energy > 0.1; G.audio.play(this.slowOn ? 'magic' : 'ui'); }
    if (this.slowOn) { this.energy -= dt * 0.07; G.slow(0.06, 0.15); if (this.energy <= 0) { this.energy = 0; this.slowOn = false; } }
    else this.energy = Math.min(1, this.energy + dt * 0.06 * (1 + (G.save.heroes.flash?.up.energy || 0) * 0.2));
    if (I.hit.p1 && !this.cdTor) { this.torT = 3; this.cdTor = 7; this.torC = this.pos.clone(); G.audio.play('whoosh'); }
    if (I.hit.p2 && !this.cdBolt) this.throwBolt();
    if (I.hit.p3 && !this.cdChain) this.chain();
    if (I.down.attack) this.punchFlurry(dt); else this.flurry = 0;
    const md = this.slowOn ? dt * 0.3 : dt; // temps de Flash
    if (this.torT > 0) return this.tornado(md);
    this['st_' + this.st](md, I, dt);
    this.fxTrail(dt);
    // souffle : voitures, passants et objets poussés par le passage
    if (this.spd > 35) { G.world.react?.(this.pos, 3 + this.spd * 0.02, this.spd * 0.25, this); G.combat.hit(t1.copy(this.pos).setY(this.pos.y + 1), 1.6, this.spd * 0.25, t2.set(this.vel.x, 4, this.vel.z).multiplyScalar(0.12), this, 'speed'); }
    const loop = G.audio.loop('speed'); loop.set(clamp(this.spd / 150, 0, 0.7), 0.5 + this.spd / 120);
  }
  st_run(dt, I, rdt = dt) {
    const G = this.G, w = this.wish(I), boost = I.down.boost, moving = w.lengthSq() > 0.01;
    const max = 333 * this.speedMul;
    // vitesse : montée progressive (on sent l'accélération), freinage rapide sans entrée
    if (moving) this.spd = boost ? Math.min(max, this.spd + (8 + this.spd * 0.55) * dt) : damp(this.spd, 11, 3, dt);
    else this.spd = damp(this.spd, 0, this.spd > 60 ? 1.6 : 6, dt);
    // cap : virage limité par la vitesse (rayon de virage qui grandit) ; en Force véloce, virage en temps réel et plus vif
    if (moving) { const want = Math.atan2(w.x, w.z), rate = this.slowOn ? clamp(24 / (1 + this.spd / 80), 8, 16) : clamp(14 / (1 + this.spd / 25), 1.2, 14); this.yaw = dampA(this.yaw, want, rate, this.slowOn ? rdt : dt); }
    const vy = this.vel.y;
    this.vel.set(Math.sin(this.yaw) * this.spd, vy, Math.cos(this.yaw) * this.spd);
    if (I.hit.jump && this.ground) { this.vel.y = 11 + this.spd * 0.06; this.ground = false; G.audio.play('jump'); }
    const wasWater = this.onWater;
    this.integrate(dt, GRAV, { waterRun: this.spd > 22 });
    this.onWater = this.ground && G.world.water(this.pos.x, this.pos.z);
    if (this.onWater) for (let i = 0; i < 3; i++) G.fx.water(t1.copy(this.pos), t2.set(-this.vel.x * 0.05, 4 + Math.random() * 4, -this.vel.z * 0.05), 2);
    if (wasWater && !this.onWater && this.swim) this.spd = 0;
    // mur percuté en vitesse : on monte la façade
    if (this.wall.b && this.spd > 22 && moving && this.wall.b.tag !== 'tree') { this.wn = V(this.wall.x, 0, this.wall.z); this.wb = this.wall.b; this.st = 'wall'; this.wallSpd = Math.min(this.spd, 140); G.audio.play('whoosh'); return; }
    if (this.wall.b && this.spd > 40) { this.spd *= 0.5; G.rig.shake(0.4); }
    // paliers : bang sonique
    const tier = TIERS.filter((v) => this.spd > v).length;
    if (tier > this.tier) { G.audio.play('sonic'); G.fx.ring(t1.copy(this.pos).setY(this.pos.y + 1), 10 + tier * 10, 0.6, [1, 0.85, 0.4]); G.rig.shake(0.3 + tier * 0.2); G.hud.bigText(['', 'Vitesse', 'Supersonique', 'Hypervitesse'][tier], 1.2); }
    this.tier = tier;
    const hs = this.spd;
    this.animate(dt, { mode: !this.ground ? 'air' : hs > 14 ? 'sprint' : hs > 0.6 ? 'run' : 'idle', cadence: Math.min(40, 2 + hs * 1.2) });
  }
  st_wall(dt, I) {
    const G = this.G, b = this.wb, n = this.wn;
    this.pos.y += this.wallSpd * dt;
    if (n.x) this.pos.x = (n.x > 0 ? b.maxx : b.minx) + n.x * this.r; else this.pos.z = (n.z > 0 ? b.maxz : b.minz) + n.z * this.r;
    this.vel.set(0, this.wallSpd, 0); this.yaw = Math.atan2(-n.x, -n.z);
    if (I.hit.jump || !I.down.up) { this.vel.set(n.x * 14, 8, n.z * 14); this.spd = 14; this.st = 'run'; this.yaw = Math.atan2(n.x, n.z); return; } // saut arrière
    if (this.pos.y > b.maxy) { // sommet : on passe sur le toit et on continue
      this.pos.y = b.maxy + 0.1; this.pos.addScaledVector(n, -1); this.spd = this.wallSpd * 0.6; this.vel.set(-n.x * this.spd, 6, -n.z * this.spd); this.st = 'run'; G.audio.play('whoosh'); return;
    }
    this.animate(dt, { mode: 'sprint', cadence: 40 });
    this.root.rotateX(-Math.PI / 2); // pieds sur la façade, tête vers l'extérieur, regard vers le ciel
  }
  fxTrail(dt) {
    const G = this.G, sp = this.spd; if (sp < 14 && this.st !== 'wall') { this.trail.length = 0; return; }
    const p = t1.copy(this.pos).setY(this.pos.y + 1.1);
    this.trail.unshift(p.clone()); if (this.trail.length > 10) this.trail.length = 10;
    for (let i = 0; i < this.trail.length - 1; i++) { const a = this.trail[i], b = this.trail[i + 1]; G.fx.bolt(a, b, i % 2 ? [1, 0.6, 0.15] : [1, 0.92, 0.45], 4, 0.6 + sp * 0.002); }
    for (let i = 0; i < 2 + sp / 60; i++) G.fx.add.emit(p.x + (Math.random() - 0.5), p.y + (Math.random() - 0.5) * 1.6, p.z + (Math.random() - 0.5), (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 0.3, 0.45, 0.05, 1, 0.75 + Math.random() * 0.2, 0.25, 1, 0, 1);
    if (sp > 80 && this.ground) G.fx.dust(t2.copy(this.pos), 1, 3, 1.4);
  }
  punchFlurry(dt) { // rafale : un coup tous les 1/15 s
    this.flurry -= dt; if (this.flurry > 0) return; this.flurry = 0.07;
    const n = this.melee(9 * (1 + (this.G.save.heroes.flash?.up.power || 0) * 0.2) + this.spd * 0.3, 2.4, 6 + this.spd * 0.2);
    if (n) this.G.fx.bolt(t1.copy(this.pos).setY(this.pos.y + 1.3), t2.copy(this.pos).setY(this.pos.y + 1.3).add(t3.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(2)), [1, 0.9, 0.5], 4, 0.4);
  }
  tornado(dt) { // il tourne autour du point de départ : aspire les ennemis, éteint les feux
    const G = this.G; this.torT -= dt; const a = this.t * 14, R = 4.5;
    this.pos.set(this.torC.x + Math.cos(a) * R, this.torC.y, this.torC.z + Math.sin(a) * R); this.yaw = -a; this.spd = 60;
    for (let i = 0; i < 6; i++) { const b = Math.random() * 6.28, h = Math.random() * 12; G.fx.smoke.emit(this.torC.x + Math.cos(b) * (1 + h * 0.4), this.torC.y + h, this.torC.z + Math.sin(b) * (1 + h * 0.4), -Math.sin(b) * 8, 3, Math.cos(b) * 8, 0.8, 1, 2.5, 0.7, 0.7, 0.75, 0.45, 0, 0.5); }
    G.fx.bolt(t1.copy(this.pos).setY(this.pos.y + 1), t2.set(this.torC.x, this.torC.y + 6, this.torC.z), [1, 0.85, 0.4], 6, 1.2);
    for (const t of G.combat.near(this.torC, 16)) { const c = t.center(t1); t.hurt(25 * dt, t2.subVectors(this.torC, c).normalize().multiplyScalar(8).setY(10), this, 'wind', c); }
    G.world.extinguish?.(this.torC, 18, dt * 2);
    G.world.react?.(this.torC, 14, 10, this);
    this.animate(dt, { mode: 'sprint', cadence: 40 });
  }
  throwBolt() {
    const G = this.G; this.cdBolt = 2.5; const o = G.cam.position, d = G.cam.getWorldDirection(t1);
    const tg = G.combat.pick(o, d, 140, 0.06), h = G.world.col.ray(o, d, 140, true), to = tg ? tg.center(V()) : h ? V(h.x, h.y, h.z) : V().copy(o).addScaledVector(d, 140);
    const from = V().setFromMatrixPosition(this.rig.handR.matrixWorld);
    for (let i = 0; i < 3; i++) G.fx.bolt(from, to, [1, 0.9, 0.5], 14, 2);
    G.fx.sparks(to, 30, [1, 0.85, 0.4], 12, 0.5, 0.4); G.fx.light(to, 0xffd070, 20, 0.25); G.audio.play('zap');
    G.combat.hit(to, 3, 60 * (1 + (G.save.heroes.flash?.up.power || 0) * 0.2), t2.subVectors(to, from).normalize().multiplyScalar(12), this, 'energy');
  }
  chain() { // coups en chaîne : il frappe jusqu'à 6 ennemis proches en un éclair
    const G = this.G, list = G.combat.near(this.pos, 40).slice(0, 6); this.cdChain = 6; if (!list.length) return;
    let prev = this.pos.clone().setY(this.pos.y + 1);
    for (const t of list) { const c = t.center(V()); G.fx.bolt(prev, c, [1, 0.9, 0.45], 10, 1); t.hurt(45, V(0, 10, 0), this, 'melee', c); prev = c; }
    this.pos.copy(prev).setY(G.world.floor(prev.x, prev.z, prev.y + 1)); G.audio.play('sonic'); G.rig.shake(0.5);
  }
}
