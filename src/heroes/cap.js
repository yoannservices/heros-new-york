/* Captain America : athlète au sol (sprint, grand saut, double saut, roulade à l'atterrissage), combat au bouclier (clic),
   parade (clic droit maintenu : bloque 90 % et renvoie les balles), lancer de bouclier qui ricoche sur plusieurs ennemis et
   revient (1), charge au bouclier (2), frappe du bouclier au sol (3), cri de ralliement (F : soin et résistance). */
import * as THREE from 'three';
import { Hero } from './Hero.js';
import { makeBody, mats } from './body.js';
import { V, clamp, damp, canvas } from '../core/util.js';

const t1 = V(), t2 = V();
function shieldTex() {
  const c = canvas(256, 256), g = c.getContext('2d'), ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); };
  ring(128, '#c0242c'); ring(102, '#e8e6e0'); ring(78, '#c0242c'); ring(54, '#1f3f8f');
  g.fillStyle = '#f2f2ee'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 20 : 50, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeShield() {
  const m = new THREE.MeshPhysicalMaterial({ map: shieldTex(), metalness: 0.75, roughness: 0.3, clearcoat: 0.8 });
  const g = new THREE.Mesh(new THREE.SphereGeometry(0.75, 32, 8, 0, Math.PI * 2, 0, 0.62), m); g.scale.set(1, 0.28, 1); g.castShadow = true;
  const geo = g.geometry, uv = geo.attributes.uv, pos = geo.attributes.position; // UV en projection plane (motif concentrique)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 0.95 + 0.5, pos.getZ(i) / 0.95 + 0.5);
  const s = new THREE.Group(); g.rotation.x = -Math.PI / 2; s.add(g); s.scale.setScalar(0.52); return s;
}

export class Cap extends Hero {
  build() {
    const blue = mats.suit(0x24366e, { r: 0.6 }), red = mats.suit(0xa81e26, { r: 0.6 }), white = mats.suit(0xe6e4dc, { r: 0.6 }), brown = mats.cloth(0x4a3020, { r: 0.6 }), skin = mats.skin(0xe0b090);
    const zone = { torso: blue, shoulder: blue, arm: blue, fore: brown, hand: brown, hips: blue, thigh: blue, shin: brown, foot: brown, head: blue, neck: skin };
    const r = makeBody((z) => zone[z], { bulk: 1.08 });
    for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.01), i % 2 ? white : red); st.position.set(0, 0.06 + i * 0.045, 0.118); r.chest.add(st); } // rayures du ventre
    const star = new THREE.Mesh(new THREE.CircleGeometry(0.05, 5), white); star.position.set(0, 0.34, 0.147); star.rotation.z = Math.PI / 2; r.chest.add(star);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10, -1.1, 2.2, 1.55, 1.2), skin); face.position.set(0, 0.095, 0.035); r.head.add(face);
    const A = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.04), white); A.position.set(0, 0.17, 0.112); r.head.add(A);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 4), white); w.position.set(s * 0.1, 0.13, 0); w.rotation.z = s * -1.3; r.head.add(w); }
    this.shield = makeShield(); this.shield.position.set(0, -0.12, 0.08); r.foreL.add(this.shield); this.shieldHome = { p: this.shield.position.clone(), r: this.shield.rotation.clone() };
    return r;
  }
  constructor(G, def) { super(G, def); this.cdThrow = 0; this.cdCharge = 0; this.cdSlam = 0; this.cdRally = 0; this.jumps = 0; this.thrown = null; this.chargeT = 0; }
  get powers() {
    const c = (t, m) => clamp(1 - t / m, 0, 1);
    return [{ k: 'Clic dr.', name: 'Parade', ready: this.thrown ? 0 : 1, on: this.block }, { k: '1', name: 'Lancer de bouclier', ready: this.thrown ? 0 : c(this.cdThrow, 1.5) }, { k: '2', name: 'Charge', ready: c(this.cdCharge, 4) }, { k: '3', name: 'Frappe au sol', ready: c(this.cdSlam, 5) }, { k: 'F', name: 'Cri de ralliement', ready: c(this.cdRally, 25) }];
  }
  hud() { const sp = this.vel.length(); return { speed: sp, status: this.block ? 'Parade' : this.thrown ? 'Bouclier lancé' : '', cross: this.G.input.down.aim ? 'aim' : this.G.rig.fp ? 'dot' : '' }; }
  camInfo() { return { dist: 4.3, height: 1.6, fovAdd: clamp((this.vel.length() - 10) * 0.6, 0, 12), shoulder: 0.55, follow: 20 }; }
  damage(n, from) { if (this.block) { n *= 0.1; if (from?.center && from.armed) { const c = from.center(t1); this.G.fx.beam(t2.setFromMatrixPosition(this.shield.matrixWorld).clone(), c.clone(), 0.03, 0xffd080, 0.08); from.hurt?.(12, V(), this, 'bullet', c); } this.G.audio.play('shield'); } super.damage(n, from); }
  pw() { return 1 + (this.G.save.heroes.cap?.up.power || 0) * 0.2; }
  update(dt, I) {
    const G = this.G; this.t += dt; this.heal(dt);
    for (const k of ['cdThrow', 'cdCharge', 'cdSlam', 'cdRally']) this[k] = Math.max(0, this[k] - dt);
    if (this.rallyT > 0) { this.rallyT -= dt; this.armor = 0.5; } else this.armor = 0;
    this.block = I.down.aim && !this.thrown && this.chargeT <= 0;
    if (I.hit.attack && !this.block) { this.melee(30 * this.pw(), 2.4, 14); if (!this.ground) this.vel.y = Math.max(this.vel.y, 2); }
    if (I.hit.p1 && !this.thrown && !this.cdThrow) this.throwShield();
    if (I.hit.p2 && !this.cdCharge) { this.cdCharge = 4; this.chargeT = 0.5; G.audio.play('whoosh'); }
    if (I.hit.p3 && !this.cdSlam) { this.cdSlam = 5; if (this.ground) this.vel.y = 9; this.slamming = true; }
    if (I.hit.special && !this.cdRally) { this.cdRally = 25; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.35); this.rallyT = 6; G.hud.bigText('Rassemblement !'); G.audio.play('ok'); G.fx.ring(this.pos, 10, 0.6, [0.4, 0.6, 1]); }
    // déplacement
    let hs;
    if (this.chargeT > 0) { this.chargeT -= dt; const f = t1.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.vel.x = f.x * 28; this.vel.z = f.z * 28; hs = 28; G.combat.hit(t2.copy(this.pos).setY(this.pos.y + 1).addScaledVector(f, 1), 1.8, 40 * this.pw(), f.clone().multiplyScalar(18).setY(6), this); G.world.react?.(this.pos, 2, 20, this); }
    else hs = this.walk(dt, I, this.block ? 3.5 : 8.5, 15.5);
    if (this.ground) this.jumps = 0;
    if (I.hit.jump && (this.ground || this.jumps < 2)) { this.vel.y = this.ground ? 11 : 10; this.jumps++; this.ground = false; G.audio.play('jump'); if (this.jumps === 2) this.flip = 0.001; }
    this.integrate(dt);
    if (this.slamming && this.ground) { this.slamming = false; this.landT = 0.5; G.fx.ring(this.pos, 12, 0.6, [0.6, 0.75, 1]); G.fx.dust(this.pos, 18, 8, 2.5); G.audio.play('smash'); G.rig.shake(0.6); G.combat.hit(t1.copy(this.pos).setY(this.pos.y + 1), 7, 45 * this.pw(), V(0, 12, 0), this, 'explosion'); G.world.react?.(this.pos, 7, 22, this); }
    else if (this.slamming) this.vel.y = Math.min(this.vel.y, -25);
    this.animate(dt, { mode: this.ground ? (hs > 0.6 ? 'run' : 'idle') : 'air', aimL: this.block ? 1 : 0 });
    if (this.flip > 0) { this.flip += dt * 2.6; this.rig.body.rotation.x = -this.flip * Math.PI * 2; if (this.flip >= 1) { this.flip = 0; this.rig.body.rotation.x = 0; } }
    this.updateShield(dt);
  }
  throwShield() {
    const G = this.G, o = G.cam.position, d = G.cam.getWorldDirection(t1).clone(), first = G.combat.pick(o, d, 60, 0.1);
    const chain = []; if (first) { chain.push(first); let last = first; for (let i = 0; i < 3; i++) { const nx = G.combat.near(last.center(t2), 18).filter((t) => !t.friendly && !chain.includes(t))[0]; if (!nx) break; chain.push(nx); last = nx; } }
    const h = G.world.col.ray(o, d, 60, true);
    this.thrown = { p: V().setFromMatrixPosition(this.shield.matrixWorld), chain, i: 0, miss: h ? V(h.x, h.y, h.z) : V().copy(o).addScaledVector(d, 50), back: false, t: 0 };
    G.scene.attach(this.shield); this.cdThrow = 1.5; G.audio.play('whoosh'); this.punchT = 0.001; this.punchSide = 'L';
  }
  updateShield(dt) {
    const s = this.thrown; if (!s) return; const G = this.G; s.t += dt;
    const goal = s.back ? t1.setFromMatrixPosition(this.rig.foreL.matrixWorld) : s.chain.length ? s.chain[s.i].center(t1) : s.miss;
    const d = t2.subVectors(goal, s.p), L = d.length(); s.p.addScaledVector(d.normalize(), Math.min(L, 55 * dt));
    this.shield.position.copy(s.p); this.shield.rotation.set(Math.PI / 2, 0, s.t * 25);
    if (L < 1) {
      if (s.back) { this.rig.foreL.attach(this.shield); this.shield.position.copy(this.shieldHome.p); this.shield.rotation.copy(this.shieldHome.r); this.thrown = null; G.audio.play('shield', 0.6); return; }
      if (s.chain.length) { const t = s.chain[s.i]; t.hurt(40 * this.pw(), d.clone().multiplyScalar(10).setY(5), this, 'melee', s.p.clone()); t.stun?.(1.5); G.audio.play('shield'); G.fx.sparks(s.p, 10, [1, 1, 0.9], 6, 0.3, 0.2); s.i++; if (s.i >= s.chain.length) s.back = true; }
      else { G.fx.sparks(s.p, 10, [1, 1, 0.9], 6, 0.3, 0.2); G.audio.play('shield'); G.world.react?.(s.p, 1.5, 15); s.back = true; }
    }
    if (s.t > 4) s.back = true;
  }
}
