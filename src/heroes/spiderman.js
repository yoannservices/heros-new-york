/* Spider-Man : balancement à la toile (pendule à corde de longueur fixe, élan conservé) en maintenant Espace en l'air,
   toujours vers l'endroit regardé (point visé, sinon façade dans la direction du regard), ramper et courir sur les murs, propulsion
   vers un point (clic droit bref), toiles qui collent les ennemis, traction, sens d'araignée (ralenti). */
import * as THREE from 'three';
import { Hero, GRAV } from './Hero.js';
import { makeBody, mats } from './body.js';
import { V, clamp, damp, dampA, canvas } from '../core/util.js';
import { gain } from '../core/save.js';

const n = V(), d = V(), f = V(), tmp = V(), hand = V(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
const TRICKS = [{ name: 'Salto avant', axis: V(1, 0, 0), sign: 1, tuck: true }, { name: 'Vrille', axis: V(0, 0, 1), sign: 1, tuck: false }, { name: 'Salto arrière', axis: V(1, 0, 0), sign: -1, tuck: true }, { name: 'Tour complet', axis: V(0, 1, 0), sign: 1, tuck: false }];

function webTex(base, line) {
  const c = canvas(256, 256), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = line; g.lineWidth = 2.2;
  for (let x = 0; x <= 256; x += 21.3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  for (let y = 10; y < 256; y += 24) { g.beginPath(); for (let x = 0; x <= 256; x += 21.3) { const yy = y + 5 * Math.sin((x / 21.3) * Math.PI); x ? g.quadraticCurveTo(x - 10.6, y + 7, x, y) : g.moveTo(x, y); void yy; } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export class SpiderMan extends Hero {
  build() {
    const wt = webTex('#c41e2a', '#3a0508'), red = mats.suit(0xffffff, { map: wt, r: 0.5, sheen: 0.2, sheenColor: 0xc41e2a }), blue = mats.suit(0x1b3f8f, { r: 0.55 });
    const zone = { torso: red, head: red, hips: blue, thigh: blue, shin: red, foot: red, shoulder: red, arm: blue, fore: red, hand: red, neck: red };
    const r = makeBody((z) => zone[z] || red, { bulk: 0.96 });
    // grands yeux blancs cerclés de noir
    const eyeM = new THREE.MeshPhysicalMaterial({ color: 0xf4f7ff, roughness: 0.15, clearcoat: 1, emissive: 0x99aacc, emissiveIntensity: 0.12 }), rim = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.4 });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 10), eyeM); e.scale.set(1.25, 0.8, 0.35); e.position.set(s * 0.038, 0.115, 0.092); e.rotation.set(0, s * 0.35, s * -0.5); r.head.add(e);
      const o = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 6, 18), rim); o.scale.set(1.25, 0.8, 1); o.position.copy(e.position); o.position.z += 0.004; o.rotation.copy(e.rotation); r.head.add(o);
    }
    // araignée noire sur la poitrine
    const blk = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.5 }), sp = new THREE.Group(); sp.position.set(0, 0.33, 0.135); r.chest.add(sp);
    const bod = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), blk); bod.scale.set(1, 1.6, 0.4); sp.add(bod);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.005, 0.004), blk); l.position.set(s * 0.035, 0.022 - i * 0.014, 0); l.rotation.z = s * (0.7 - i * 0.45); sp.add(l); }
    // lanceurs de toile aux poignets
    for (const side of ['L', 'R']) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.03, 10), mats.metal(0x9aa0a8)); w.position.y = -0.235; r['fore' + side].add(w); }
    return r;
  }
  constructor(G, def) {
    super(G, def);
    this.st = 'ground'; this.A = V(); this.L = 20; this.swingCd = 0; this.aimT = 0; this.zipT = 0; this.zipTo = V(); this.senseCd = 0; this.bombCd = 0; this.pullCd = 0; this.spinCd = 0;
    this.webs = []; // toiles collées (traits du décor)
    this.wallUp = V(0, 1, 0); this.manual = false;
    this.shotCd = 0; this.trickT = 0; this.trickN = 0; this.catT = 0; this.combo4 = 0; this.sneakT = null; this.kickT = 0;
  }
  get powers() {
    const c = (t, m) => clamp(1 - t / m, 0, 1);
    return [{ k: '1', name: 'Toile explosive', ready: c(this.bombCd, 6) }, { k: '2', name: 'Attirer / faire tomber', ready: c(this.pullCd, 1.5) }, { k: '3', name: 'Toupie de toile', ready: c(this.spinCd, 5) }, { k: 'X', name: 'Figure (en l’air)', ready: this.trickT ? 0 : 1 }, { k: 'X', name: 'Catapulte (au sol, maintenu)', ready: 1, on: this.st === 'cat' }, { k: 'F', name: 'Sens d’araignée', ready: c(this.senseCd, 18), on: this.G.slowT > 0 && this.senseOn }];
  }
  onEnter() { this.st = this.ground ? 'ground' : 'air'; }
  resetDyn() { super.resetDyn(); this.st = 'air'; this.trickT = 0; this.lock = null; } // retour au QG : plus de toile
  hud() {
    const sp = this.vel.length();
    return { speedLines: clamp((sp - 22) / 30, 0, 0.8), status: { swing: 'Balancement', wall: 'Mur', zip: 'Propulsion', zipk: 'Attaque', cat: 'Catapulte ' + Math.round(clamp(this.catT / 1.5, 0, 1) * 100) + ' %', air: this.trickT ? this.trickName : sp > 30 ? 'Chute libre' : '' }[this.st] || '', cross: this.G.input.down.aim ? 'aim' : this.G.rig.fp ? 'dot' : '', prompt: this.sneakT ? 'E : neutraliser en silence' : '' };
  }
  camInfo() {
    const sp = this.vel.length();
    return { dist: this.st === 'swing' ? 6.2 : this.st === 'wall' ? 5 : 4.4 + clamp(sp / 20, 0, 2), height: 1.5, fovAdd: clamp((sp - 10) * 0.45, 0, 18), shoulder: 0.55, follow: 18, roll: this.st === 'swing' ? clamp(-this.swingSide * 0.1, -0.12, 0.12) : 0 };
  }
  /* point d'accroche, toujours là où on regarde : d'abord le point visé par la caméra (au-dessus, entre 8 et 90 m) ;
     sinon une façade devant, dans la direction du regard. this.manual dit lequel des deux. */
  findAnchor() {
    const W = this.G.world.col, o = this.G.cam.position, dir = this.G.cam.getWorldDirection(tmp);
    const h = W.ray(o, dir, 110, false);
    if (h?.b && h.y > this.pos.y + 3) { const L = Math.hypot(h.x - this.pos.x, h.y - this.pos.y, h.z - this.pos.z); if (L > 8 && L < 90) { this.manual = true; return h; } }
    this.manual = false;
    const cf = this.camFwd(f).setY(0).normalize(), hs = Math.hypot(this.vel.x, this.vel.z);
    const D = d.copy(this.pos).addScaledVector(cf, 20 + hs * 0.45); D.y = this.pos.y + (this.pos.y > 70 ? 8 : this.pos.y > 40 ? 14 : 22); // plus haut on est, plus l'ancre est basse : on replonge
    const a = W.anchor(this.pos, D, cf, 75, 7, this.lastSide || 0);
    if (a) {
      const b = a.b, dx = Math.min(Math.abs(a.x - b.minx), Math.abs(b.maxx - a.x)), dz = Math.min(Math.abs(a.z - b.minz), Math.abs(b.maxz - a.z));
      if (dx < 1e-4 && dz < 1e-4) { if (Math.abs(a.x - b.minx) < Math.abs(b.maxx - a.x)) a.x = b.minx; else a.x = b.maxx; }
      else if (dx < dz) a.x = Math.abs(a.x - b.minx) < Math.abs(b.maxx - a.x) ? b.minx : b.maxx;
      else a.z = Math.abs(a.z - b.minz) < Math.abs(b.maxz - a.z) ? b.minz : b.maxz;
      this.lastSide = a.side;
    }
    return a;
  }
  attach(a, manual) {
    this.Avis = V(a.x, a.y, a.z); this.A.copy(this.Avis);
    if (!manual) { // pivot physique ramené sur l'axe du regard (la toile reste dessinée jusqu'à la façade) : on part là où on regarde, sans dériver vers les murs
      const hv = this.camFwd(d).setY(0).normalize();
      const rx = this.A.x - this.pos.x, rz = this.A.z - this.pos.z, along = rx * hv.x + rz * hv.z;
      this.A.x -= (rx - hv.x * along) * 0.8; this.A.z -= (rz - hv.z * along) * 0.8;
    }
    this.L = clamp(this.pos.distanceTo(this.A), 10, 110);
    // Lt : longueur qui garde 2,5 m sous les pieds au point bas ; la toile s'y enroule en douceur (pas de téléportation)
    const minY = this.G.world.floor(this.pos.x, this.pos.z, this.pos.y) + 2.5;
    this.Lt = Math.min(this.L, Math.max(8, this.A.y - minY)); this.Lmin = Math.max(8, this.Lt * 0.6);
    // la vitesse qui s'éloigne de l'ancre (surtout la chute d'un plongeon) passe dans le sens du balancement au lieu d'être perdue
    const rn = n.subVectors(this.pos, this.A).normalize(), vr = this.vel.dot(rn);
    if (vr > 0) {
      const sp = this.vel.length(); this.vel.addScaledVector(rn, -vr);
      if (this.vel.lengthSq() < 4) this.vel.copy(this.camFwd(d).setY(0).normalize()).addScaledVector(rn, -this.vel.dot(rn)); // presque à la verticale : élan vers le regard
      this.vel.setLength(sp * 0.9);
    }
    this.st = 'swing'; this.trickT = 0; this.G.audio.play('web'); this.G.fx.sparks(this.Avis, 6, [1, 1, 1], 3, 0.3, 0.2);
  }
  update(dt, I) {
    const G = this.G; this.t += dt; this.heal(dt);
    for (const k of ['swingCd', 'senseCd', 'bombCd', 'pullCd', 'spinCd']) this[k] = Math.max(0, this[k] - dt);
    this.swingSide = 0;
    this.shotCd = Math.max(0, this.shotCd - dt);
    // clic droit bref : propulsion vers le point visé, ou sur l'ennemi visé (coup de pied sauté) ; maintenu = viseur
    if (I.hit.aim) this.aimT = 0;
    if (I.down.aim) this.aimT += dt;
    if (I.up.aim && this.aimT < 0.25 && this.st !== 'swing' && this.st !== 'cat') { const t = this.aimedTarget(); if (t) this.zipKick(t); else this.zip(); }
    this.lockOn(dt, I);
    // clic droit + clic maintenu : rafale de toile (une couche par tir) ; clic seul : coups (le 4e est un coup de pied qui soulève)
    if (I.down.aim) { if (I.down.attack && !this.shotCd) this.webShot(); } else if (I.hit.attack) this.strike();
    if (I.hit.p1 && !this.bombCd) this.webBomb();
    if (I.hit.p2 && !this.pullCd) this.pull();
    if (I.hit.p3 && !this.spinCd) this.spin();
    // X bref en l'air : figure (X maintenu reste le plongeon)
    const flying = this.st === 'air' || this.st === 'swing';
    if (I.hit.descend) this.xT = flying ? 0 : null;
    if (I.down.descend && this.xT != null) this.xT += dt;
    if (I.up.descend) { if (this.xT != null && this.xT < 0.25 && !this.trickT && flying) this.startTrick(); this.xT = null; }
    // clic droit maintenu (viseur) + Espace : toile exactement sur le point visé
    if (I.hit.jump && I.down.aim && ['ground', 'air', 'wall', 'swing'].includes(this.st)) this.aimSwing();
    // E : neutralisation discrète d'un malfaiteur qui ne t'a pas vu
    this.sneakT = this.findSneak();
    if (I.hit.use && this.sneakT) this.takedown(this.sneakT);
    if (I.hit.special && !this.senseCd) { this.senseCd = 18; this.senseOn = true; G.slow(0.05, 4); G.audio.play('magic'); G.hud.bigText('Sens d’araignée'); }
    const fn = this['st_' + this.st]; fn.call(this, dt, I);
    // toiles collées aux ennemis et au décor
    for (const w of this.webs) G.fx.line(w.a, w.b, [0.9, 0.9, 0.95]);
    this.webs = this.webs.filter((w) => (w.t -= dt) > 0);
  }
  st_ground(dt, I) {
    if (I.hit.descend) { this.st = 'cat'; this.catT = 0; this.vel.set(0, 0, 0); this.G.audio.play('web'); return; } // X maintenu : catapulte
    const hs = this.walk(dt, I, 9, 17, 50);
    if (I.hit.jump) { this.jump(I.down.boost ? 13 : 10.5); this.st = 'air'; this.swingCd = 0.25; }
    this.integrate(dt);
    if (!this.ground) this.st = 'air';
    // courir dans un mur en sprint : on y monte
    if (this.wall.b && I.ay > 0 && (I.down.boost || hs > 6)) return this.toWall();
    this.animate(dt, { mode: hs > 0.6 ? 'run' : 'idle' });
  }
  st_air(dt, I) {
    const w = this.wish(I);
    this.vel.x += w.x * 14 * dt; this.vel.z += w.z * 14 * dt; // contrôle en l'air
    const hs = Math.hypot(this.vel.x, this.vel.z); if (hs > 55) { this.vel.x *= 55 / hs; this.vel.z *= 55 / hs; }
    if (hs > 1) this.yaw = dampA(this.yaw, Math.atan2(this.vel.x, this.vel.z), 6, dt);
    const dive = I.down.descend;
    // Espace maintenu en l'air : toile vers l'endroit regardé
    if (I.down.jump && !this.swingCd && !this.trickT && this.vel.y < 6) {
      const a = this.findAnchor();
      if (a) this.attach(a, this.manual);
    }
    if (this.st !== 'air') return;
    this.integrate(dt, GRAV * (dive ? 1.7 : 1));
    if (this.wall.b && !this.ground && (I.ay > 0 || this.wallHit > 6)) return this.toWall();
    if (this.ground) { this.st = 'ground'; this.trickT = 0; return; }
    if (this.trickT) return this.trickStep(dt);
    this.animate(dt, { mode: dive ? 'fly' : 'air', flyK: dive ? -0.9 : 1, noFall: true });
  }
  aimSwing() {
    const G = this.G, h = G.world.col.ray(G.cam.position, G.cam.getWorldDirection(tmp), 110, false);
    if (!h?.b || h.y < this.pos.y + 3 || Math.hypot(h.x - this.pos.x, h.y - this.pos.y, h.z - this.pos.z) > 110) return;
    if (this.st === 'ground') { this.jump(10.5); this.ground = false; }
    this.attach(h, true);
  }
  /* figures (X bref en l'air) : salto avant, salto arrière, vrille, tour complet ; 0,7 s ; à la fin, petit gain de vitesse et d'XP.
     La rotation est ajoutée après le lissage d'orientation (postQ), autour des hanches. */
  startTrick() {
    const T = TRICKS[this.trickN++ % TRICKS.length]; this.trick = T; this.trickName = T.name; this.trickT = 0.001; this.G.audio.play('whoosh', 0.7);
  }
  trickStep(dt) {
    this.integrate(dt);
    this.animate(dt, { mode: 'flip', tuck: this.trick.tuck, postQ: this.trickTurn(dt), noFall: true });
  }
  // avance la figure et renvoie sa rotation (aussi en balancement : la toile reste accrochée)
  trickTurn(dt) {
    const T = this.trick, D = 0.7; this.trickT += dt; const k = Math.min(1, this.trickT / D), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    Q2.setFromAxisAngle(T.axis, T.sign * e * Math.PI * 2);
    if (k >= 1) {
      this.trickT = 0; const hv = d.set(this.vel.x, 0, this.vel.z); if (hv.lengthSq() > 1) this.vel.addScaledVector(hv.normalize(), 3);
      gain(this.id, 3, 0); this.G.hud.toast(T.name + ' !');
    }
    return Q2;
  }
  // X maintenu au sol : deux toiles tendues devant, il recule et charge ; X relâché : catapulté dans la direction regardée
  st_cat(dt, I) {
    const G = this.G, cf = this.camFwd(f).setY(0).normalize(), right = tmp.set(-cf.z, 0, cf.x);
    this.catT += dt; const k = clamp(this.catT / 1.5, 0, 1);
    if (k < 1) this.pos.addScaledVector(cf, -1.4 * dt); // il recule en tendant les toiles
    const anchors = [-1, 1].map((s) => {
      const dir = n.copy(cf).addScaledVector(right, s * 0.8).normalize();
      const origin = hand.copy(this.pos).setY(this.pos.y + 1.2);
      return G.world.col.ray(origin, dir, 120, false);
    });
    this.yaw = dampA(this.yaw, Math.atan2(cf.x, cf.z), 12, dt);
    this.integrate(dt);
    this.animate(dt, { mode: 'land', aimL: 1, aimR: 1 });
    this.root.updateMatrixWorld(true);
    for (let i = 0; i < anchors.length; i++) {
      const h = anchors[i]; if (!h) continue;
      const origin = hand.copy(this.pos).setY(this.pos.y + 1.2);
      this.rig[i === 0 ? 'handR' : 'handL'].getWorldPosition(origin);
      G.fx.line(origin, d.set(h.x, h.y, h.z), [0.92, 0.94, 1]);
    }
    if (!I.down.descend) {
      const dir = this.camFwd(n); dir.y = Math.max(dir.y, 0.35); dir.normalize();
      if (anchors.every((h) => !h)) { this.st = 'ground'; this.catT = 0; G.hud.toast('Aucun immeuble devant pour tendre les toiles'); return; }
      this.vel.copy(dir).multiplyScalar(18 + 40 * k); this.st = 'air'; this.swingCd = 0.4; this.ground = false;
      G.audio.play('whoosh'); G.rig.shake(0.2 + k * 0.4); G.fx.ring(V().copy(this.pos).setY(this.pos.y + 0.2), 4 + k * 4, 0.4, [0.9, 0.95, 1]);
    }
  }
  st_swing(dt, I) {
    const G = this.G;
    if (this.L > this.Lt) this.L = Math.max(this.Lt, this.L - 25 * dt);
    // gravité, pilotage latéral, élan au passage bas (le joueur sent l'accélération)
    this.vel.y -= GRAV * dt;
    n.subVectors(this.pos, this.A); const dist = n.length(); n.divideScalar(dist || 1);
    const w = this.wish(I), below = -n.y; // 1 = juste sous l'ancre
    this.vel.x += w.x * 9 * dt; this.vel.z += w.z * 9 * dt;
    const hv = d.set(this.vel.x, 0, this.vel.z), hs = hv.length();
    if (hs > 1 && below > 0.5) this.vel.addScaledVector(hv.divideScalar(hs), (I.down.boost ? 22 : 14) * dt * below);
    if (below > 0.3 && this.L > this.Lmin) this.L = Math.max(this.Lmin, this.L - 2.5 * dt); // la toile se rétracte un peu : on garde la vitesse
    // aide de trajectoire : en avançant, la vitesse latérale (vers la façade de l'ancre) s'amortit, on file dans l'axe de la caméra
    if (I.ay > 0) { const cf = this.camFwd(f).setY(0).normalize(), along = this.vel.x * cf.x + this.vel.z * cf.z, k = 1 - Math.exp(-3.5 * dt); this.vel.x -= (this.vel.x - cf.x * along) * k; this.vel.z -= (this.vel.z - cf.z * along) * k; }
    const vmax = Math.max(70, Math.sqrt(5 * GRAV * this.L) * 1.1), sp = this.vel.length(); if (sp > vmax) this.vel.multiplyScalar(vmax / sp); // assez haut pour boucler un tour complet
    this.integrate(dt, 0, { noGrav: true });
    // contrainte de corde
    n.subVectors(this.pos, this.A); const dd = n.length();
    if (dd > this.L) { n.divideScalar(dd); this.pos.copy(this.A).addScaledVector(n, this.L); const vr = this.vel.dot(n); if (vr > 0) this.vel.addScaledVector(n, -vr); }
    // côté du balancement (roulis de caméra)
    const right = tmp.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); this.swingSide = this.vel.dot(right);
    if (hs > 1) this.yaw = dampA(this.yaw, Math.atan2(this.vel.x, this.vel.z), 8, dt);
    // la toile ne lâche que quand Espace est relâché (saut d'élan) : ni angle, ni durée, ni mur, ni sol
    if (!I.down.jump) {
      this.st = 'air'; this.swingCd = 0.18;
      { // saut d'élan ; avec une direction (Z Q S D), la vitesse s'oriente jusqu'à 60° vers elle (changement de trajectoire)
        const w = this.wish(I);
        if (w.lengthSq() > 0.01) { const hs = Math.hypot(this.vel.x, this.vel.z), a = Math.atan2(this.vel.x, this.vel.z), want = Math.atan2(w.x, w.z), dA = clamp(Math.atan2(Math.sin(want - a), Math.cos(want - a)), -1.05, 1.05); this.vel.x = Math.sin(a + dA) * hs; this.vel.z = Math.cos(a + dA) * hs; }
        this.vel.y += 6; this.vel.addScaledVector(d.set(this.vel.x, 0, this.vel.z).normalize(), 4);
      }
      G.audio.play('whoosh', 0.8); return;
    }
    if (this.ground && this.A.y > this.pos.y + 2) { this.L = Math.max(6, this.L - 18 * dt); this.Lt = Math.min(this.Lt, this.L); this.Lmin = Math.min(this.Lmin, this.L); } // au sol : la toile le soulève
    // corps aligné sur la toile visible : axe haut vers le point d'accroche, ventre dans le sens de la vitesse ; rotation lissée
    const up = tmp.subVectors(this.Avis, this.pos).normalize(), fw = d.copy(this.vel).addScaledVector(up, -this.vel.dot(up));
    let quat = null;
    if (fw.lengthSq() > 0.01) { fw.normalize(); const x = f.crossVectors(up, fw); quat = Q.setFromRotationMatrix(M4.makeBasis(x, up, fw)); }
    this.animate(dt, { mode: 'swing', swingK: clamp(this.vel.y / 20, -1, 1), quat, orientK: 9, postQ: this.trickT ? this.trickTurn(dt) : undefined });
    // toile tirée depuis la vraie main droite
    this.root.updateMatrixWorld(true); this.rig.handR.getWorldPosition(hand); G.fx.line(hand, this.Avis, [0.92, 0.94, 1]);
  }
  toWall() {
    const w = this.wall; if (!w.b || w.b.tag === 'tree') { this.st = this.ground ? 'ground' : 'air'; return; }
    this.wn = V(w.x, 0, w.z); this.wb = w.b; this.st = 'wall'; this.wallUp.set(0, 1, 0); this.vel.set(0, Math.max(0, this.vel.y * 0.3), 0); this.G.audio.play('webhit');
  }
  st_wall(dt, I) {
    const b = this.wb, wn = this.wn, side = tmp.set(-wn.z, 0, wn.x);
    if (I.hit.jump) { this.vel.copy(wn).multiplyScalar(10).setY(9); this.st = 'air'; this.swingCd = 0.2; this.yaw = Math.atan2(wn.x, wn.z); this.G.audio.play('jump'); return; }
    // haut / bas selon Z/S, côté selon Q/D (repère caméra projeté sur le mur)
    const run = I.down.boost ? 20 : 9;
    const camRight = d.set(Math.cos(this.G.camYaw), 0, -Math.sin(this.G.camYaw)), sx = I.ax * Math.sign(camRight.dot(side) || 1);
    this.vel.set(side.x * sx * run, I.ay * run, side.z * sx * run);
    this.pos.addScaledVector(this.vel, dt);
    // collé à la face : position projetée à r du mur
    const px = clamp(this.pos.x, b.minx, b.maxx), pz = clamp(this.pos.z, b.minz, b.maxz);
    if (wn.x) this.pos.x = (wn.x > 0 ? b.maxx : b.minx) + wn.x * this.r; else this.pos.z = (wn.z > 0 ? b.maxz : b.minz) + wn.z * this.r;
    const off = wn.x ? Math.abs(this.pos.z - pz) : Math.abs(this.pos.x - px);
    if (off > 0.4) { this.st = 'air'; return; } // coin dépassé
    if (this.pos.y + 1.2 > b.maxy) { this.pos.y = b.maxy + 0.05; this.pos.addScaledVector(wn, -1.2); this.vel.set(-wn.x * 3, 4, -wn.z * 3); this.st = 'air'; return; } // passage sur le toit
    const fl = this.G.world.floor(this.pos.x, this.pos.z, this.pos.y);
    if (this.pos.y <= fl && I.ay < 0) { this.pos.y = fl; this.st = 'ground'; return; }
    this.pos.y = Math.max(this.pos.y, fl);
    this.yaw = Math.atan2(-wn.x, -wn.z); this.ground = false;
    // orienté vers là où il va : tête dans le sens du déplacement sur le mur, ventre contre la façade
    if (this.vel.lengthSq() > 1) this.wallUp.lerp(f.copy(this.vel).normalize(), 1 - Math.exp(-10 * dt));
    this.wallUp.addScaledVector(wn, -this.wallUp.dot(wn)); if (this.wallUp.lengthSq() < 0.01) this.wallUp.set(0, 1, 0); this.wallUp.normalize();
    const fw = d.copy(wn).negate(), x = f.crossVectors(this.wallUp, fw);
    this.animate(dt, { mode: 'crawl', cadence: 4 + this.vel.length() * 1.2, quat: Q.setFromRotationMatrix(M4.makeBasis(x, this.wallUp, fw)), orientK: 12 });
    this.root.position.addScaledVector(wn, -0.15);
  }
  zip() {
    const G = this.G, o = G.cam.position, dir = G.cam.getWorldDirection(tmp), h = G.world.col.ray(o, dir, 90, true);
    if (!h) return;
    this.zipTo.set(h.x + h.nx * 0.6, h.y + Math.max(0, h.ny) * 0.2, h.z + h.nz * 0.6); this.zipN = V(h.nx, h.ny, h.nz); this.zipB = h.b;
    this.st = 'zip'; this.zipT = 0; G.audio.play('zip');
  }
  st_zip(dt, I) {
    this.zipT += dt; d.subVectors(this.zipTo, this.pos); const L = d.length();
    hand.copy(this.pos).setY(this.pos.y + 1.6); this.G.fx.line(hand, this.zipTo, [0.92, 0.94, 1]);
    if (L < 1.2 || this.zipT > 3) {
      if (this.zipN.y > 0.5) { this.vel.set(0, 0, 0); this.st = 'air'; } // toit : on s'y pose
      else if (this.zipB) { this.wall.x = this.zipN.x; this.wall.z = this.zipN.z; this.wall.b = this.zipB; this.toWall(); } // mur
      else this.st = 'air';
      if (I.down.jump) { this.vel.copy(this.camFwd(f)).multiplyScalar(18).setY(16); this.st = 'air'; this.G.audio.play('whoosh'); } // propulsion
      return;
    }
    this.vel.copy(d).divideScalar(L).multiplyScalar(Math.min(48, 20 + this.zipT * 60));
    this.integrate(dt, 0, { noGrav: true });
    this.yaw = Math.atan2(d.x, d.z);
    this.animate(dt, { mode: 'swing', swingK: 0.5 });
  }
  aimedTarget() { const G = this.G; return this.lock || G.combat.pick(G.cam.position, G.cam.getWorldDirection(V()), 70, 0.06); }
  // à portée et pas derrière un mur
  seen(t) {
    const G = this.G, o = G.cam.position, v = t.center(V()).sub(o), L = v.length(); if (L > 70) return false;
    const h = G.world.col.ray(o, v.divideScalar(L || 1), L, false); return !h || h.t > L - 1.5;
  }
  // clic droit maintenu : la caméra s'accroche à l'ennemi visé ; un grand coup de souris le lâche pour en viser un autre
  lockOn(dt, I) {
    if (!I.down.aim) { this.lock = null; this.flick = this.lockWait = 0; return; }
    const G = this.G; this.lockWait = Math.max(0, (this.lockWait || 0) - dt);
    this.flick = (this.flick || 0) * Math.exp(-8 * dt) + Math.abs(I.dx || 0) + Math.abs(I.dy || 0);
    if (this.lock && this.flick > 150) { this.lock = null; this.flick = 0; this.lockWait = 0.35; }
    if (this.lock && (this.lock.dead || !this.seen(this.lock))) this.lock = null;
    if (!this.lock && !this.lockWait && this.aimT > 0.25) { /* un clic droit bref reste la propulsion */ const t = G.combat.pick(G.cam.position, G.cam.getWorldDirection(V()), 70, 0.15); if (t && this.seen(t)) this.lock = t; }
    if (!this.lock) return;
    const v = this.lock.center(V()).sub(G.cam.position).normalize();
    G.camYaw = dampA(G.camYaw, Math.atan2(-v.x, -v.z), 14, dt);
    G.camPitch += (Math.asin(clamp(v.y, -1, 1)) - G.camPitch) * (1 - Math.exp(-14 * dt));
  }
  // en visée : un point sur chaque ennemi visible, un cadre sur celui qui est verrouillé
  overlay(g, W, H, s) {
    const G = this.G; if (!G.input.down.aim) return;
    g.save(); g.strokeStyle = '#0b0b0f';
    for (const t of G.combat.targets) {
      if (t.dead || t.friendly || !this.seen(t)) continue;
      const c = t.center(V()).project(G.cam); if (c.z > 1 || Math.abs(c.x) > 1 || Math.abs(c.y) > 1) continue;
      const x = (c.x + 1) / 2 * W, y = (1 - c.y) / 2 * H, on = t === this.lock;
      g.fillStyle = on ? '#ff3b30' : '#ffffff'; g.lineWidth = 2 * s; g.beginPath(); g.arc(x, y, (on ? 6 : 4) * s, 0, Math.PI * 2); g.fill(); g.stroke();
      if (on) { const r = 22 * s; g.strokeStyle = '#ff3b30'; g.lineWidth = 3 * s; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + a * r, y + b * r * 0.45); g.lineTo(x + a * r, y + b * r); g.lineTo(x + a * r * 0.45, y + b * r); } g.stroke(); g.strokeStyle = '#0b0b0f'; }
    }
    g.restore();
  }
  // tir de toile : une couche par tir (enchaînables) ; l'ennemi poussé dans le sens du tir se colle au mur ou au plafond proche
  webShot() {
    const G = this.G, t = this.aimedTarget(); G.audio.play('web'); this.shotCd = 0.16;
    this.root.updateMatrixWorld(true); this.rig.handR.getWorldPosition(hand);
    if (t) {
      const c = t.center(V()), dir = V().subVectors(c, hand).normalize();
      if (t.webHit) t.webHit(1, dir); else t.web?.(6);
      this.webs.push({ a: hand.clone(), b: c, t: 0.25 }); G.fx.sparks(c, 8, [1, 1, 1], 3, 0.4, 0.3);
    } else { const dir = G.cam.getWorldDirection(V()), h = G.world.col.ray(G.cam.position, dir, 70, true); if (h) this.webs.push({ a: hand.clone(), b: V(h.x, h.y, h.z), t: 0.25 }); }
    this.punchT = 0.001; this.punchSide = 'R';
  }
  // coups : dégâts x1,5 sur un ennemi déjà pris dans la toile ; le 4e coup est un coup de pied qui soulève (à coller ensuite au plafond ou au mur)
  strike() {
    const G = this.G, fw = tmp.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), at = d.copy(this.pos).addScaledVector(fw, 1.4).setY(this.pos.y + 1.2);
    const webbed = G.combat.near(at, 2.5).some((t) => t.webLayers > 0), k = webbed ? 1.5 : 1;
    if (++this.combo4 % 4 === 0) { this.kickT = 0.001; const n2 = G.combat.hit(at, 2.5, 30 * k, fw.clone().multiplyScalar(8).setY(14), this); G.audio.play(n2 ? 'punch' : 'whoosh'); }
    else this.melee(24 * k, 2.3, 12);
  }
  // clic droit bref sur un ennemi : propulsion sur lui à la toile, coup de pied sauté, rebond en arrière
  zipKick(t) { this.zipT = 0; this.zipTarget = t; this.st = 'zipk'; this.G.audio.play('zip'); }
  st_zipk(dt, I) {
    const G = this.G, t = this.zipTarget; this.zipT += dt;
    if (!t || t.dead || this.zipT > 1.5) { this.st = 'air'; return; }
    const c = t.center(f); d.subVectors(c, this.pos).setY(c.y - this.pos.y - 1); const L = d.length();
    if (L < 1.7) {
      d.divideScalar(L || 1); t.hurt(40 * (t.webLayers > 0 ? 1.5 : 1), V(d.x * 20, 8, d.z * 20), this, 'melee', c.clone()); t.stun?.(1.5);
      this.vel.set(-d.x * 7, 9, -d.z * 7); this.st = 'air'; this.swingCd = 0.3; this.kickT = 0.001; G.rig.shake(0.4); G.audio.play('punch'); return;
    }
    this.vel.copy(d).divideScalar(L).multiplyScalar(Math.min(42, 18 + this.zipT * 70));
    this.integrate(dt, 0, { noGrav: true });
    this.yaw = Math.atan2(d.x, d.z);
    this.animate(dt, { mode: 'fly', flyK: 0.6, kick: 0.5 });
    this.root.updateMatrixWorld(true); this.rig.handR.getWorldPosition(hand); G.fx.line(hand, c, [0.92, 0.94, 1]);
  }
  // malfaiteur qui ne t'a pas vu, à portée : tu es au-dessus de lui (perché) ou dans son dos
  findSneak() {
    if (this.st === 'swing' || this.st === 'zipk' || this.st === 'cat') return null;
    for (const t of this.G.combat.near(this.pos, 16)) {
      if (t.aware !== false || t.d?.machine || t.pin) continue;
      const dx = this.pos.x - t.pos.x, dz = this.pos.z - t.pos.z, hd = Math.hypot(dx, dz), dy = this.pos.y - t.pos.y;
      const above = dy > 3 && hd < 9, behind = Math.abs(dy) < 2 && hd < 3 && (dx * Math.sin(t.yaw) + dz * Math.cos(t.yaw)) / (hd || 1) < -0.3;
      if (above || behind) return t;
    }
    return null;
  }
  takedown(t) {
    const G = this.G; this.root.updateMatrixWorld(true); this.rig.handR.getWorldPosition(hand);
    if (this.pos.y - t.pos.y > 3) t.hang(V().copy(this.pos).setY(this.pos.y + 0.3)); // tiré vers le haut, pendu la tête en bas
    else { t.webLayers = 4; t.webHit(1, null); } // dans le dos : emballé d'un coup
    this.webs.push({ a: hand.clone(), b: t.center(V()), t: 0.5 }); this.punchT = 0.001; G.audio.play('zip'); gain(this.id, 10, 1); G.hud.toast('Neutralisé en silence');
  }
  webBomb() {
    const G = this.G; this.bombCd = 6; const dir = this.camFwd(V()), at = V().copy(this.pos).addScaledVector(dir, 14); at.y = Math.max(at.y, this.pos.y + 1);
    const h = G.world.col.ray(V().copy(this.pos).setY(this.pos.y + 1.4), dir, 25, true); if (h) at.set(h.x, h.y, h.z);
    if (this.lock) this.lock.center(at);
    G.audio.play('web'); G.fx.sparks(at, 60, [1, 1, 1], 10, 0.6, 0.35); G.fx.ring(at, 9, 0.5, [0.9, 0.95, 1]);
    for (const t of G.combat.near(at, 9)) { if (t.webHit) t.webHit(2, d.subVectors(t.center(f), at).normalize()); else t.web?.(7); } // plusieurs ennemis, collés aux surfaces proches
  }
  // 2 : ennemi loin (> 8 m) attiré vers soi ; proche : toile aux jambes, il est déséquilibré et tombe
  pull() {
    const G = this.G, t = this.aimedTarget() || G.combat.near(this.pos, 30)[0]; this.pullCd = 1.5; if (!t) return;
    const c = t.center(V()); hand.copy(this.pos).setY(this.pos.y + 1.4); G.audio.play('zip');
    if (c.distanceTo(this.pos) > 8 || !t.trip) { this.webs.push({ a: hand.clone(), b: c, t: 0.35 }); t.hurt(15, d.subVectors(this.pos, c).normalize().multiplyScalar(18).setY(6), this, 'pull', c); t.web?.(2); }
    else { const feet = V().copy(t.pos).setY(t.pos.y + 0.2); this.webs.push({ a: hand.clone(), b: feet, t: 0.35 }); t.trip(d.subVectors(this.pos, t.pos).setY(0).normalize()); t.hurt(8, null, this, 'pull', feet); }
  }
  spin() {
    const G = this.G; this.spinCd = 5; G.audio.play('whoosh');
    const at = V().copy(this.pos).setY(this.pos.y + 1);
    if (this.lock) { this.lock.center(at); this.webs.push({ a: V().copy(this.pos).setY(this.pos.y + 1.4), b: at.clone(), t: 0.3 }); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; this.webs.push({ a: at.clone(), b: V(at.x + Math.cos(a) * 5, at.y, at.z + Math.sin(a) * 5), t: 0.3 }); }
    G.combat.hit(at, 5, 30, V(0, 8, 0), this);
    for (const t of G.combat.near(at, 6)) { if (t.webHit) t.webHit(1, d.subVectors(t.center(f), at).normalize()); else t.web?.(3); }
  }
  drawMask(g, W, H, s) { // lentilles du masque : bords blancs troubles, cerclage noir
    g.save(); g.lineWidth = 60 * s; g.strokeStyle = 'rgba(10,10,14,.85)';
    for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(W / 2 + sx * W * 0.26, H * 0.48, W * 0.36, H * 0.62, sx * -0.35, 0, Math.PI * 2); g.stroke(); }
    const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.65); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(225,232,245,.35)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.restore();
  }
}
