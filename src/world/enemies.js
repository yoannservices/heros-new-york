/* Ennemis : malfaiteurs (poing, batte, arme), drones volants, robots de combat, robot géant (boss).
   Chacun est une cible du combat : center(), hurt(), web() (collé), stun() (assommé). IA simple : approche, tir, mêlée,
   projection physique quand on les frappe, mise à terre puis arrestation (ou explosion pour les machines). */
import * as THREE from 'three';
import { makeBody, mats, pose } from '../heroes/body.js';
import { V, clamp, damp, dampA, glowSprite } from '../core/util.js';

const t1 = V(), t2 = V(), t3 = V();
const COCOON_G = new THREE.SphereGeometry(0.42, 14, 10).scale(1, 2.4, 1);
const COCOON_M = new THREE.MeshStandardMaterial({ color: 0xeef0f4, roughness: 0.9, transparent: true, opacity: 0.5, depthWrite: false });
const TYPES = {
  thug: { hp: 60, r: 0.5, speed: 5, range: 1.8, dmg: 7, cd: 1.1 },
  gunman: { hp: 50, r: 0.5, speed: 4.5, range: 22, dmg: 3, cd: 1.6, gun: true },
  drone: { hp: 45, r: 0.8, speed: 12, range: 30, dmg: 2.5, cd: 1.7, fly: true, machine: true },
  robot: { hp: 180, r: 1.0, speed: 3.5, range: 26, dmg: 6, cd: 2, machine: true, big: 1.6 },
  boss: { hp: 1400, r: 4, speed: 3, range: 60, dmg: 16, cd: 2.2, machine: true, big: 6.5 },
};

function thugModel(gun) {
  const jacket = mats.cloth([0x2b2f3a, 0x4a2a2a, 0x2f3b2b, 0x3a3a3a][Math.floor(Math.random() * 4)]), pants = mats.cloth(0x22252b), skin = mats.skin([0xd2a07e, 0x8a5a3c, 0xe8c0a0][Math.floor(Math.random() * 3)]);
  const zone = { torso: jacket, shoulder: jacket, arm: jacket, fore: jacket, hips: pants, thigh: pants, shin: pants, foot: mats.cloth(0x111111), hand: skin, head: skin, neck: skin };
  const r = makeBody((z) => zone[z]);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10, 0, Math.PI * 2, 0, 1.9), mats.cloth(0x111114)); mask.position.y = 0.105; mask.scale.set(0.95, 1.12, 1.05); r.head.add(mask);
  if (gun) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.32), mats.metal(0x222222)); g.position.set(0, -0.08, 0.12); r.handR.add(g); }
  else { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.8, 8), mats.cloth(0x6b4a2a)); b.position.set(0, -0.35, 0.05); b.rotation.x = 0.3; r.handR.add(b); }
  return r;
}
function droneModel() {
  const g = new THREE.Group(), body = mats.metal(0x3a3f46, { r: 0.4 }), red = mats.glow(0xff3020, 3);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10), body); core.scale.set(1, 0.55, 1.2); g.add(core);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), red); eye.position.set(0, -0.05, 0.5); g.add(eye);
  const rotors = [];
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.1), body); a.position.set(x / 2, 0, z / 2); a.rotation.y = Math.atan2(x, z); g.add(a); const ro = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 16), new THREE.MeshBasicMaterial({ color: 0x8899aa, transparent: true, opacity: 0.35 })); ro.position.set(x, 0.08, z); g.add(ro); rotors.push(ro); }
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8).rotateX(Math.PI / 2), body); gun.position.set(0, -0.25, 0.35); g.add(gun);
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  return { root: g, rotors, eye };
}
function robotModel(scale) {
  const M = mats.metal(0x4d535c, { r: 0.45 }), D = mats.metal(0x23262b, { r: 0.5 }), eyeM = mats.glow(0xff4020, 4);
  const zone = { torso: M, shoulder: D, arm: M, fore: D, hips: D, thigh: M, shin: D, foot: D, hand: D, head: M, neck: D };
  const r = makeBody((z) => zone[z], { bulk: 1.35, scale });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.03), eyeM); visor.position.set(0, 0.13, 0.11); r.head.add(visor);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), eyeM); core.position.set(0, 0.32, 0.155); r.chest.add(core);
  for (const side of ['L', 'R']) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 10), D); c.position.y = -0.2; r['fore' + side].add(c); }
  return r;
}

export class Enemy {
  constructor(G, type, p) {
    this.G = G; this.type = type; this.d = TYPES[type]; this.hp = this.maxHp = this.d.hp; this.radius = this.d.r * (this.d.big || 1) * 0.8; this.pos = p.clone(); this.vel = V(); this.yaw = 0;
    this.state = 'idle'; this.cd = 1 + Math.random(); this.stunT = 0; this.webT = 0; this.t = 0; this.armed = !!this.d.gun || type === 'robot' || type === 'boss'; this.phase = 0;
    if (type === 'drone') { const m = droneModel(); this.root = m.root; this.rotors = m.rotors; this.pos.y += 10 + Math.random() * 8; }
    else if (type === 'robot' || type === 'boss') { this.rig = robotModel(this.d.big); this.root = this.rig.root; }
    else { this.rig = thugModel(this.d.gun); this.root = this.rig.root; }
    G.scene.add(this.root); this.ps = { mode: 'idle', speed: 0, phase: 0 };
    this.aware = !!this.d.machine; this.yaw = Math.random() * Math.PI * 2; this.webLayers = 0; // malfaiteurs : pas encore alertés (discrétion)
    if (type === 'boss') { this.bar = true; }
  }
  center(o) { return o.copy(this.pos).setY(this.pos.y + (this.d.fly ? 0 : 1.1 * (this.d.big || 1))); }
  web(d) { if (this.d.machine && this.type !== 'drone') d *= 0.4; this.webT = Math.max(this.webT, d); this.aware = true; if (this.type === 'drone') { this.state = 'fall'; } }
  /* toile de Spider-Man, par couches : 1-2 ralenti, 3 immobilisé, 5 emballé (neutralisé). dir = sens du tir :
     un ennemi tout près d'un mur (dans ce sens) ou sous un plafond y reste collé. */
  webHit(n, dir) {
    if (this.dead && !this.cocoonM) return;
    if (this.d.big || this.type === 'robot') return this.web(3 * n); // trop lourd : juste ralenti
    if (this.type === 'drone') return this.web(6);
    this.aware = true; this.webLayers = Math.min(5, (this.webLayers || 0) + n); this.webT = Math.max(this.webT, 2 + this.webLayers * 2.5);
    const G = this.G, c = this.center(t2);
    if (!this.pin && dir && this.webLayers >= 2) {
      const h = G.world.col.ray(c, t3.set(dir.x, 0, dir.z).normalize(), 3.5, false);
      if (h && Math.abs(h.ny) < 0.5) { this.pin = { kind: 'wall', n: V(h.nx, 0, h.nz), at: V(h.x, h.y, h.z) }; this.pos.set(h.x + h.nx * 0.45, Math.max(this.pos.y, h.y - 1.1), h.z + h.nz * 0.45); }
      else { const top = G.world.col.ceil(this.pos.x, this.pos.z, this.pos.y + 2, 0.3); if (top - this.pos.y < 6) { this.pin = { kind: 'ceil', y: top }; this.pos.y = top - 1.9; } }
      if (this.pin) { G.audio.play('webhit'); this.webLayers = 5; }
    }
    if (this.webLayers >= 3) this.state = 'webbed';
    if (this.webLayers >= 5 && !this.dead) { this.hp = 0; this.die('web'); }
    this.cocoon();
  }
  cocoon() { // cocon blanc qui s'épaissit à chaque couche
    if (!this.rig) return;
    if (!this.cocoonM) { this.cocoonM = new THREE.Mesh(COCOON_G, COCOON_M.clone()); this.cocoonM.position.y = 0.95; this.root.add(this.cocoonM); }
    const k = (this.webLayers || 0) / 5; this.cocoonM.visible = true; this.cocoonM.material.opacity = 0.25 + k * 0.7; this.cocoonM.scale.set(0.75 + k * 0.25, 1, 0.75 + k * 0.25);
  }
  // déséquilibré par une toile aux jambes : il tombe
  trip(dir) { if (this.d.big || this.d.fly || this.dead) return; this.aware = true; this.vel.add(t1.set(dir.x * 3, 3, dir.z * 3)); this.state = 'knock'; this.knockT = -0.6; this.stunT = Math.max(this.stunT, 2); }
  // neutralisé en silence : pendu la tête en bas à un fil (perch = point d'attache)
  hang(perch) {
    const G = this.G, fl = G.world.floor(this.pos.x, this.pos.z, this.pos.y + 0.5);
    this.pin = { kind: 'hang', at: perch.clone() }; this.pos.y = Math.min(fl + 4.5, perch.y - 1.5); this.webLayers = 5; this.cocoon(); this.hp = 0; this.die('stealth');
  }
  stun(d) { this.stunT = Math.max(this.stunT, d); }
  hurt(dmg, push, src, kind, at) {
    if (this.dead) return; this.hp -= dmg; this.hurtT = 0.15; this.aware = true;
    if (push && !this.d.big) { this.vel.add(t1.copy(push).multiplyScalar(this.d.machine ? 0.6 : 1)); if (push.lengthSq() > 30) { this.state = 'knock'; this.knockT = 0; } }
    if (push && this.d.big) this.vel.addScaledVector(push, 0.08);
    if (this.d.machine) this.G.fx.sparks(at || this.center(t2), 6, [1, 0.8, 0.4], 6, 0.3, 0.2);
    if (this.hp <= 0) this.die(src);
  }
  die(src) {
    this.dead = true; this.deadT = 0; const G = this.G;
    if (this.d.machine) { G.fx.explosion(this.center(t1), this.type === 'boss' ? 3 : this.type === 'robot' ? 1.3 : 0.8); G.audio.play('boom', this.type === 'boss' ? 1 : 0.6); G.rig.shake(this.type === 'boss' ? 1.5 : 0.4); this.root.visible = this.type !== 'drone'; }
    else { this.state = 'down'; G.audio.play('punch'); }
    this.onDie?.(this, src);
  }
  dispose() { this.G.scene.remove(this.root); this.G.combat.remove(this); }
  update(dt) {
    const G = this.G, h = G.hero; if (!h) return; this.t += dt;
    if (this.pin) this.pinned(dt);
    if (this.dead) {
      this.deadT += dt;
      if (this.rig && !this.pin) { this.ps.mode = 'land'; pose(this.rig, this.ps, dt); this.root.rotation.x = damp(this.root.rotation.x, -Math.PI / 2, 6, dt); }
      if (this.deadT > (this.pin ? 30 : 12)) { this.gone = true; this.dispose(); } return;
    }
    this.cd -= dt; this.stunT -= dt; this.webT -= dt; this.hurtT = (this.hurtT || 0) - dt;
    if (this.webT <= 0 && this.webLayers) { this.webLayers = 0; if (this.cocoonM) this.cocoonM.visible = false; if (this.state === 'webbed') this.state = 'chase'; } // il se libère
    const to = t1.subVectors(h.pos, this.pos), dist = to.length();
    // vigilance : il ne voit que devant lui et ne lève pas la tête ; à l'alerte, ses voisins aussi
    if (!this.aware) {
      const hd = Math.hypot(to.x, to.z), see = dist < 5 || (dist < 30 && (to.x * Math.sin(this.yaw) + to.z * Math.cos(this.yaw)) / (hd || 1) > 0.3 && to.y < Math.max(5, hd * 0.6)); // ne lève pas la tête au-dessus de ~30°
      if (see) this.alert();
      else { // il fait les cent pas
        this.yaw += Math.sin(this.t * 0.4 + this.pos.x) * dt * 0.6; this.vel.set(0, 0, 0); this.pos.y = G.world.floor(this.pos.x, this.pos.z, this.pos.y + 0.6);
        if (this.rig) { this.phase += dt * 2; Object.assign(this.ps, { mode: 'idle', speed: 0, phase: this.phase, aimR: 0, punch: 0 }); pose(this.rig, this.ps, dt); this.root.rotation.set(0, this.yaw, 0); }
        this.root.position.copy(this.pos); return;
      }
    }
    const disabled = this.stunT > 0 || this.webT > 0 || this.state === 'knock';
    // déplacement
    if (this.d.fly && this.state !== 'fall') {
      const want = t2.copy(h.pos).add(t3.set(Math.sin(this.t * 0.7 + this.pos.x) * 12, 9 + Math.sin(this.t) * 2, Math.cos(this.t * 0.6) * 12));
      if (!disabled) this.vel.lerp(t3.subVectors(want, this.pos).clampLength(0, this.d.speed), 1 - Math.exp(-2 * dt));
      else this.vel.multiplyScalar(Math.exp(-2 * dt));
      this.pos.addScaledVector(this.vel, dt); G.world.col.push(this.pos, 0.9, 0.6, 0);
      for (const ro of this.rotors) ro.rotation.y += dt * 40;
    } else if (this.state === 'fall') { this.vel.y -= 22 * dt; this.pos.addScaledVector(this.vel, dt); const fl = G.world.floor(this.pos.x, this.pos.z, this.pos.y); if (this.pos.y < fl) { this.pos.y = fl; this.hurt(999, null, null, 'fall'); } }
    else {
      const fl = G.world.floor(this.pos.x, this.pos.z, this.pos.y + 0.6);
      if (this.state === 'knock') { this.knockT += dt; if (this.knockT > 1.4 && this.pos.y <= fl + 0.05) this.state = 'chase'; }
      else if (!disabled) {
        const keep = this.d.gun || this.type === 'robot' ? Math.min(this.d.range * 0.6, 16) : this.d.range * 0.8;
        const sp = dist > keep + 1 ? this.d.speed : dist < keep - 3 && this.d.gun ? -this.d.speed * 0.5 : 0;
        const hx = to.x / (dist || 1), hz = to.z / (dist || 1);
        this.vel.x = damp(this.vel.x, hx * sp, 6, dt); this.vel.z = damp(this.vel.z, hz * sp, 6, dt);
        this.yaw = dampA(this.yaw, Math.atan2(hx, hz), 6, dt);
      } else { this.vel.x = damp(this.vel.x, 0, 3, dt); this.vel.z = damp(this.vel.z, 0, 3, dt); }
      this.vel.y -= 22 * dt; this.pos.addScaledVector(this.vel, dt);
      G.world.col.push(this.pos, this.radius, 1.8 * (this.d.big || 1), 0.5);
      if (this.pos.y < fl) { this.pos.y = fl; this.vel.y = 0; if (this.state === 'knock') { this.vel.x *= 0.8; this.vel.z *= 0.8; } }
    }
    // attaque
    this.attacking = false;
    if (!disabled && dist < this.d.range && this.cd <= 0) { this.cd = this.d.cd * (0.8 + Math.random() * 0.4); this.attack(h, dist); }
    if (!disabled && this.d.range < 3 && dist < 3 && this.cd < 0.35) this.attacking = true; // fenêtre de contre
    // pose et placement
    this.root.position.copy(this.pos);
    if (this.rig) {
      this.phase += dt * (2 + Math.hypot(this.vel.x, this.vel.z) * 1.1);
      Object.assign(this.ps, { mode: this.state === 'knock' ? 'air' : disabled ? 'idle' : Math.hypot(this.vel.x, this.vel.z) > 0.5 ? 'run' : 'idle', speed: Math.hypot(this.vel.x, this.vel.z), phase: this.phase, vy: this.vel.y, aimR: this.armed && dist < this.d.range ? 1 : 0, punch: this.punchT || 0, punchSide: 'R' });
      if (this.punchT) { this.punchT += dt * 3; if (this.punchT > 1) this.punchT = 0; }
      pose(this.rig, this.ps, dt);
      this.root.rotation.set(this.state === 'knock' ? -0.8 : 0, this.yaw, 0);
    } else { this.root.rotation.set(this.vel.z * 0.03, Math.atan2(to.x, to.z), -this.vel.x * 0.03); }
    if (this.webT > 0) G.fx.line(t2.copy(this.pos).setY(this.pos.y + 0.3), t3.copy(this.pos).setY(this.pos.y + 1.6), [0.9, 0.9, 0.95]);
  }
  alert() { if (this.aware) return; this.aware = true; for (const t of this.G.combat.targets) if (t instanceof Enemy && !t.aware && t.pos.distanceTo(this.pos) < 20) t.aware = true; }
  // collé au mur, au plafond, ou pendu : tenu en place, toile dessinée
  pinned(dt) {
    const p = this.pin, G = this.G; this.vel.set(0, 0, 0);
    if (this.rig) { Object.assign(this.ps, { mode: p.kind === 'hang' ? 'fall' : 'idle', speed: 0, phase: (this.phase += dt * (p.kind === 'hang' ? 1.5 : 0.5)), aimR: 0, punch: 0, armL: 0 }); pose(this.rig, this.ps, dt); }
    if (p.kind === 'wall') { this.root.position.copy(this.pos); this.root.rotation.set(0, Math.atan2(p.n.x, p.n.z), 0); for (const k of [0.5, 1.2, 1.7]) G.fx.line(t2.copy(this.pos).setY(this.pos.y + k).addScaledVector(p.n, 0.3), t3.copy(this.pos).setY(this.pos.y + k).addScaledVector(p.n, -0.5), [0.92, 0.92, 0.96]); }
    else if (p.kind === 'ceil') { this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw, 0); G.fx.line(t2.copy(this.pos).setY(this.pos.y + 1.7), t3.copy(this.pos).setY(p.y), [0.92, 0.92, 0.96]); }
    else { // pendu tête en bas : pieds en haut, fil jusqu'au point d'attache
      this.root.position.copy(this.pos).setY(this.pos.y + 1.9); this.root.rotation.set(Math.PI + Math.sin(this.t * 1.3) * 0.08, this.yaw, 0);
      G.fx.line(t2.copy(this.pos).setY(this.pos.y + 1.9), p.at, [0.92, 0.92, 0.96]);
    }
  }
  attack(h, dist) {
    const G = this.G, from = this.center(t2).clone(); from.y += this.type === 'boss' ? 6 : 0.3;
    if (!this.armed) { this.punchT = 0.001; if (dist < this.d.range + 0.4) { h.damage(this.d.dmg, this); G.audio.play('punch', 0.6); } return; }
    const tgt = V().copy(h.pos).setY(h.pos.y + 1.1);
    // plus le héros va vite, plus il est dur à toucher
    const miss = clamp(h.vel.length() / 40, 0, 0.85) + (this.type === 'drone' ? 0.2 : 0.1);
    const hit = Math.random() > miss; if (!hit) tgt.add(V((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 4));
    if (this.type === 'boss' && Math.random() < 0.35) { // salve de roquettes : explosions autour du héros
      for (let i = 0; i < 4; i++) setTimeout(() => { const p = V().copy(h.pos).add(V((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8)); G.fx.explosion(p, 0.8); G.audio.play('boom', 0.5); if (p.distanceTo(h.pos) < 4) h.damage(12, this); G.world.react?.(p, 4, 18); }, 300 + i * 200);
      return;
    }
    const col = this.d.machine ? 0xff4030 : 0xffd080;
    G.fx.beam(from, tgt, this.d.machine ? 0.08 : 0.025, col, 0.08); G.audio.play(this.d.machine ? 'zap' : 'shot', 0.5);
    if (hit) h.damage(this.d.dmg, this);
  }
}
