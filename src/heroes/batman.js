/* Batman : grappin (clic droit : point visé ou rebord le plus proche devant), vol plané à la cape (Espace maintenu en l'air :
   piquer avec X pour prendre de la vitesse, relâcher pour remonter), combat en chaîne attiré vers l'ennemi le plus proche,
   batarang (1), bombe fumigène (2), contre-attaque (3), vision de détective (F), Batmobile et Batmoto (B, B deux fois). */
import * as THREE from 'three';
import { Hero, GRAV } from './Hero.js';
import { makeBody, mats } from './body.js';
import { V, clamp, damp, dampA, canvas } from '../core/util.js';
import { Vehicle } from '../vehicles/vehicle.js';
import { Cape } from './cape.js';

const t1 = V(), t2 = V(), t3 = V();

export class Batman extends Hero {
  build() {
    const suit = mats.suit(0x4a4e55, { r: 0.65, sheen: 0.4 }), black = mats.suit(0x15161a, { r: 0.45, cc: 0.4 }), gold = mats.metal(0xb8902e, { r: 0.35 });
    const zone = { torso: suit, head: black, hips: black, thigh: suit, shin: black, foot: black, shoulder: suit, arm: suit, fore: black, hand: black, neck: black };
    const r = makeBody((z) => zone[z], { bulk: 1.06 });
    // capuche : oreilles, bas du visage visible
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.1, 6), black); e.position.set(s * 0.055, 0.22, -0.005); e.rotation.z = s * -0.08; r.head.add(e); }
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10, -1.1, 2.2, 1.7, 1.0), mats.skin(0xd2a07e)); jaw.position.set(0, 0.09, 0.035); r.head.add(jaw);
    for (const s of [-1, 1]) { const ey = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.01), mats.glow(0xe8f0ff, 0.6)); ey.position.set(s * 0.034, 0.125, 0.098); ey.rotation.z = s * 0.15; r.head.add(ey); }
    // chauve-souris sur la poitrine, ceinture, ailerons des gants
    const bc = canvas(256, 128), g = bc.getContext('2d'); g.fillStyle = '#000'; g.beginPath();
    [[128, 40], [150, 18], [146, 46], [200, 30], [250, 54], [212, 64], [190, 100], [164, 82], [128, 112], [92, 82], [66, 100], [44, 64], [6, 54], [56, 30], [110, 46], [106, 18]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
    const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
    const bat = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshStandardMaterial({ map: bt, transparent: true, roughness: 0.5 })); bat.position.set(0, 0.35, 0.144); r.chest.add(bat);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 6, 24), gold); belt.rotation.x = Math.PI / 2; belt.scale.set(1.25, 0.85, 1); belt.position.y = 0.13; r.hips.add(belt);
    for (let i = 0; i < 6; i++) { const a = -1 + i * 0.4, p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.03), gold); p.position.set(Math.sin(a) * 0.19, 0.13, Math.cos(a) * 0.13); p.rotation.y = a; r.hips.add(p); }
    for (const side of ['L', 'R']) for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 4), black); f.position.set(side === 'L' ? -0.04 : 0.04, -0.1 - i * 0.04, 0); f.rotation.z = side === 'L' ? 1.2 : -1.2; r['fore' + side].add(f); }
    return r;
  }
  constructor(G, def) {
    super(G, def);
    this.capeObj = new Cape(G, 0x111215);
    this.st = 'ground'; this.cdRang = 0; this.cdSmoke = 0; this.cdCounter = 0; this.detective = false; this.grapT = 0; this.rangs = []; this.vehicle = null; this.lastB = -9;
    this.vehicles = { car: new Vehicle(G, 'batmobile'), bike: new Vehicle(G, 'batmoto') };
  }
  get powers() {
    const c = (t, m) => clamp(1 - t / m, 0, 1);
    if (this.vehicle) return this.vehicle.powers;
    return [{ k: '1', name: 'Batarang', ready: c(this.cdRang, 1.2) }, { k: '2', name: 'Bombe fumigène', ready: c(this.cdSmoke, 10) }, { k: '3', name: 'Contre-attaque', ready: c(this.cdCounter, 3) }, { k: 'F', name: 'Vision de détective', ready: 1, on: this.detective }, { k: 'B', name: 'Batmobile (2× : Batmoto)', ready: 1 }];
  }
  onEnter() { this.capeObj.show(true); this.st = this.ground ? 'ground' : 'air'; }
  onLeave() { this.capeObj.show(false); if (this.st === 'board') this.st = 'air'; if (this.vehicle) this.exitVehicle(); for (const v of Object.values(this.vehicles)) v.hide(); }
  hud() {
    if (this.vehicle) return this.vehicle.hud();
    const sp = this.vel.length();
    return { speed: sp, speedLines: clamp((sp - 25) / 30, 0, 0.7), status: { glide: 'Vol plané', grapple: 'Grappin', air: '' }[this.st] || '', cross: this.G.input.down.aim ? 'aim' : this.G.rig.fp ? 'dot' : '', prompt: this.nearVehicle ? 'E : monter' : '' };
  }
  camInfo() {
    if (this.vehicle) return this.vehicle.camInfo();
    const sp = this.vel.length();
    return { dist: this.st === 'glide' ? 6.5 : 4.4, height: 1.55, fovAdd: clamp((sp - 12) * 0.5, 0, 18), shoulder: 0.55, follow: 18 };
  }
  eye(out) { return this.vehicle ? this.vehicle.eye(out) : super.eye(out); }
  update(dt, I) {
    const G = this.G; this.t += dt; this.heal(dt);
    for (const k of ['cdRang', 'cdSmoke', 'cdCounter']) this[k] = Math.max(0, this[k] - dt);
    if (I.hit.special) { this.detective = !this.detective; G.audio.play('ui'); }
    // véhicules : B appelle la Batmobile, B deux fois de suite la Batmoto
    if (I.hit.vehicle) {
      const twice = this.t - this.lastB < 0.45; this.lastB = this.t;
      if (!this.vehicle) { const kind = twice ? 'bike' : 'car'; if (twice) this.vehicles.car.hide(); this.vehicles[kind].call(this); G.hud.toast(twice ? 'Batmoto en approche : continuez, elle vous rejoint' : 'Batmobile en approche (B deux fois : Batmoto)'); }
    }
    for (const v of Object.values(this.vehicles)) if (v !== this.vehicle) v.update(dt, null);
    if (this.st === 'board') return this.st_board(dt);
    if (this.vehicle) {
      this.vehicle.update(dt, I);
      this.pos.copy(this.vehicle.pos); this.vel.copy(this.vehicle.vel); this.yaw = this.vehicle.yaw;
      if (I.hit.use) this.exitVehicle();
      this.vehicle.seat(this); this.capeObj.mesh.visible = false;
      this.updateRangs(dt);
      return;
    }
    if (!this.capeObj.mesh.visible) this.capeObj.show(true);
    this.nearVehicle = Object.values(this.vehicles).find((v) => v.ready && v.pos.distanceTo(this.pos) < 5);
    if (I.hit.use && this.nearVehicle) return this.enterVehicle(this.nearVehicle);
    if (I.hit.aim) this.grapple();
    if (I.hit.attack) this.strike();
    if (I.hit.p1 && !this.cdRang) this.batarang();
    if (I.hit.p2 && !this.cdSmoke) this.smoke();
    if (I.hit.p3 && !this.cdCounter) this.counter();
    this['st_' + this.st](dt, I);
    this.updateRangs(dt);
    this.capeObj.update(dt, this.rig.chest, this.vel, this.yaw, this.st === 'glide' ? 'wings' : 'normal');
  }
  // le véhicule appelé arrive à sa hauteur : saut automatique en arc jusqu'au siège (0,6 s), puis il prend le volant
  board(v) { if (this.vehicle || this.st === 'board') return; this.boardV = v; this.boardT = 0; this.boardP = this.pos.clone(); this.st = 'board'; this.G.audio.play('jump'); }
  st_board(dt) {
    const v = this.boardV, T = 0.6; this.boardT += dt; const k = Math.min(1, this.boardT / T), e = k * k * (3 - 2 * k);
    v.seatPos(t1); this.pos.lerpVectors(this.boardP, t1, e); this.pos.y += Math.sin(k * Math.PI) * 2.2;
    this.vel.copy(v.vel); this.yaw = dampA(this.yaw, v.yaw, 10, dt);
    this.animate(dt, { mode: k < 0.75 ? 'air' : 'sit', noFall: true });
    this.capeObj.update(dt, this.rig.chest, this.vel, this.yaw, 'normal');
    if (k >= 1) { this.st = 'ground'; this.enterVehicle(v); }
  }
  enterVehicle(v) { this.vehicle = v; v.enter(this); this.root.visible = true; this.G.audio.play('ok'); this.G.hud.toast(v.def.name + ' : E pour descendre'); }
  exitVehicle() { const v = this.vehicle; this.vehicle = null; v.exit(); this.pos.copy(v.pos).add(t1.set(Math.cos(v.yaw), 0, -Math.sin(v.yaw)).multiplyScalar(-2.6)); this.pos.y = this.G.world.floor(this.pos.x, this.pos.z, this.pos.y + 2); this.vel.set(0, 0, 0); this.st = 'ground'; this.rig.body.position.y = 0.93; this.capeObj.init = false; }
  st_ground(dt, I) {
    const hs = this.walk(dt, I, 7.5, 12.5);
    if (I.hit.jump) { this.jump(9); this.st = 'air'; }
    this.integrate(dt); if (!this.ground) this.st = 'air';
    this.animate(dt, { mode: hs > 0.5 ? 'run' : 'idle' });
  }
  st_air(dt, I) {
    const w = this.wish(I); this.vel.x += w.x * 8 * dt; this.vel.z += w.z * 8 * dt;
    if (I.down.jump && this.vel.y < 2 && !this.ground) { this.st = 'glide'; this.gs = Math.max(14, Math.hypot(this.vel.x, this.vel.z)); this.G.audio.play('whoosh'); }
    this.integrate(dt);
    if (this.ground) this.st = 'ground';
    this.animate(dt, { mode: 'air' });
  }
  st_glide(dt, I) {
    // vol plané : ~60 km/h en descente douce ; piquer (X) jusqu'à ~140 km/h ; relâcher après un piqué = remontée (la vitesse devient de l'altitude)
    const G = this.G, dive = I.down.descend;
    this.yaw = dampA(this.yaw, G.camYaw + Math.PI, 1.8, dt); this.yaw -= I.ax * dt * 0.9;
    this.gs = damp(this.gs ?? 17, dive ? 39 : I.ay < 0 ? 12 : 17, dive ? 1.3 : 0.5, dt);
    if (this.wasDive && !dive && this.gs > 22) this.lift = (this.gs - 17) * 0.9;
    this.wasDive = dive; this.lift = damp(this.lift || 0, 0, 1.2, dt);
    this.vel.y = damp(this.vel.y, (dive ? -24 : -3.2) + this.lift, 3, dt);
    this.vel.x = Math.sin(this.yaw) * this.gs; this.vel.z = Math.cos(this.yaw) * this.gs;
    this.integrate(dt, 0, { noGrav: true });
    if (!I.down.jump || this.ground) { this.st = this.ground ? 'ground' : 'air'; if (this.ground) this.onLand(-this.vel.y); }
    // piqué sur un ennemi : coup de pied plongeant
    if (dive) for (const t of G.combat.near(this.pos, 3)) { t.hurt(60, V(this.vel.x * 0.5, 6, this.vel.z * 0.5), this, 'melee', t.center(V())); this.vel.y = 6; this.st = 'air'; G.rig.shake(0.6); G.audio.play('punch'); break; }
    this.animate(dt, { mode: 'glide' });
    this.root.rotateX(clamp(-this.vel.y / this.gs, -1, 1) * 0.5);
  }
  grapple() {
    const G = this.G, o = G.cam.position, d = G.cam.getWorldDirection(t1).clone();
    let h = G.world.col.ray(o, d, 85, false), to;
    if (h && h.b) to = V(clamp(h.x, h.b.minx, h.b.maxx), h.b.maxy, clamp(h.z, h.b.minz, h.b.maxz)); // on vise le rebord du toit au-dessus du point touché
    else { const a = G.world.col.anchor(this.pos, t2.copy(this.pos).addScaledVector(d.setY(0).normalize(), 25).setY(this.pos.y + 20), d, 70, 3); if (a) to = V(a.x, a.b.maxy, a.z); }
    if (!to || to.y - this.pos.y > 120) return;
    this.grapTo = to; this.st = 'grapple'; this.grapT = 0; G.audio.play('grapple');
  }
  st_grapple(dt, I) {
    const G = this.G; this.grapT += dt; const d = t1.subVectors(this.grapTo, this.pos), L = d.length();
    G.fx.line(t2.setFromMatrixPosition(this.rig.handR.matrixWorld), this.grapTo, [0.25, 0.25, 0.28]);
    if (L < 1.6 || this.grapT > 4) { // arrivée : on se hisse sur le toit, Espace = propulsion en vol plané
      this.pos.copy(this.grapTo); this.pos.y += 0.1; this.vel.set(0, 6, 0); this.pos.addScaledVector(t2.set(d.x, 0, d.z).normalize(), 1.2);
      if (I.down.jump) { this.vel.copy(t2.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(22)).setY(16); this.st = 'glide'; this.gs = 24; G.audio.play('whoosh'); } else this.st = 'air';
      return;
    }
    this.vel.copy(d).divideScalar(L).multiplyScalar(Math.min(42, 15 + this.grapT * 50));
    this.integrate(dt, 0, { noGrav: true }); this.yaw = Math.atan2(d.x, d.z);
    if (this.wall.b && this.vel.length() < 5) { this.pos.y += 2 * dt * 10; }
    this.animate(dt, { mode: 'swing', aimR: 1 });
  }
  strike() { // le coup attire vers l'ennemi le plus proche devant (combat en chaîne)
    const G = this.G, near = G.combat.near(this.pos, 7).filter((t) => !t.friendly);
    if (near.length) {
      near.sort((a, b) => a.center(t1).distanceTo(this.pos) - b.center(t2).distanceTo(this.pos));
      const c = near[0].center(t1); const d = t2.subVectors(c, this.pos).setY(0); const L = d.length();
      if (L > 2) this.pos.addScaledVector(d.normalize(), L - 1.6); this.yaw = Math.atan2(d.x, d.z);
    }
    const n = this.melee(26 * (1 + (G.save.heroes.batman?.up.power || 0) * 0.2), 2.4, 10);
    if (n && this.combo % 4 === 0) { G.hud.bigText(`${this.combo} coups`, 0.9); }
    if (this.combo % 3 === 2) this.ps.kick = 0.001;
  }
  batarang() {
    const G = this.G; this.cdRang = 1.2; const o = G.cam.position, d = G.cam.getWorldDirection(t1).clone(), tg = G.combat.pick(o, d, 60, 0.08);
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.05, 3).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a1a1e, metalness: 0.7, roughness: 0.3 }));
    const p = V().setFromMatrixPosition(this.rig.handR.matrixWorld); m.position.copy(p); G.scene.add(m);
    this.rangs.push({ m, p, tg, dir: d, t: 0, back: false }); G.audio.play('whoosh');
  }
  updateRangs(dt) {
    const G = this.G;
    for (const r of this.rangs) {
      r.t += dt; const goal = r.back ? t1.copy(this.pos).setY(this.pos.y + 1.4) : r.tg && !r.tg.dead ? r.tg.center(t1) : t1.copy(r.p).addScaledVector(r.dir, 3);
      const d = t2.subVectors(goal, r.p), L = d.length(); r.p.addScaledVector(d.normalize(), Math.min(L, 45 * dt)); r.m.position.copy(r.p); r.m.rotation.y += dt * 30;
      if (!r.back && (L < 0.8 || r.t > 1.4)) { if (r.tg && !r.tg.dead && L < 1) { r.tg.hurt(30, V(0, 4, 0), this, 'melee', r.p); r.tg.stun?.(2.5); } r.back = true; }
      if (r.back && L < 1) { G.scene.remove(r.m); r.dead = true; }
    }
    this.rangs = this.rangs.filter((r) => !r.dead);
  }
  smoke() {
    const G = this.G; this.cdSmoke = 10; G.audio.play('boom', 0.3);
    for (let i = 0; i < 70; i++) G.fx.smoke.emit(this.pos.x + (Math.random() - 0.5) * 3, this.pos.y + Math.random() * 2, this.pos.z + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 9, Math.random() * 3, (Math.random() - 0.5) * 9, 5 + Math.random() * 2, 3, 9, 0.3, 0.32, 0.36, 0.85, -0.2, 1.5);
    for (const t of G.combat.near(this.pos, 10)) t.stun?.(4);
  }
  counter() {
    const G = this.G, list = G.combat.near(this.pos, 5); this.cdCounter = 3; if (!list.length) return;
    for (const t of list) t.hurt(40, t2.subVectors(t.center(t1), this.pos).normalize().multiplyScalar(12).setY(5), this, 'melee', t.center(V()));
    this.punchT = 0.001; G.audio.play('punch'); G.rig.shake(0.4); G.hud.bigText('Contre');
  }
  // vision de détective : silhouettes des ennemis à travers les murs (en 3e comme en 1re personne)
  drawMask(g, W, H, s) {
    g.save(); const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.75)'); g.fillStyle = vg; g.fillRect(0, 0, W, H); g.restore();
  }
  overlay(g, W, H, s) {
    if (!this.detective) return;
    const G = this.G; g.save(); g.fillStyle = 'rgba(20,60,120,.22)'; g.fillRect(0, 0, W, H);
    for (const t of G.combat.targets) {
      if (t.dead || t.friendly) continue; const c = t.center(t1); if (c.distanceTo(this.pos) > 120) continue; c.project(G.cam); if (c.z > 1) continue;
      const x = (c.x + 1) / 2 * W, y = (1 - c.y) / 2 * H, k = 900 / Math.max(6, t.center(t2).distanceTo(G.cam.position)) * s;
      g.fillStyle = t.armed ? 'rgba(255,90,40,.55)' : 'rgba(255,170,60,.45)'; g.beginPath(); g.ellipse(x, y, k * 0.022, k * 0.06, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(x, y - k * 0.075, k * 0.018, 0, 7); g.fill();
    }
    g.restore();
  }
}
