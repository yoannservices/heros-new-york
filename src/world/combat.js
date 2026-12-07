/* Combat : liste des cibles (ennemis, objets cassables), coups en zone, projectiles des héros.
   Les ennemis et le décor s'inscrivent ici (register) ; les héros frappent avec hit() et tirent avec shoot(). */
import { V } from '../core/util.js';

const tmp = V();
export class Combat {
  constructor(G) { this.G = G; this.targets = new Set(); this.shots = []; }
  register(t) { this.targets.add(t); return t; }
  remove(t) { this.targets.delete(t); }
  // coup en zone (sphère) : renvoie le nombre de cibles touchées
  hit(at, r, dmg, push, src, kind = 'melee') {
    let n = 0;
    for (const t of this.targets) {
      if (t.dead || t === src) continue;
      const c = t.center(tmp), d = c.distanceTo(at);
      if (d < r + (t.radius || 0.6)) { t.hurt(dmg, push, src, kind, at); n++; }
    }
    if (n) { this.G.fx.sparks(at, 8 + n * 4, [1, 0.9, 0.6], 6, 0.3, 0.25); this.G.rig.shake(0.15 + Math.min(0.5, dmg / 120)); }
    return n;
  }
  // cible la plus proche d'un rayon (pour les tirs, la toile qui colle, le verrouillage)
  pick(o, d, max = 120, cone = 0.08) {
    let best = null, bs = Infinity;
    for (const t of this.targets) {
      if (t.dead || t.friendly) continue;
      const c = t.center(tmp).sub(o), along = c.dot(d); if (along < 0 || along > max) continue;
      const off = c.addScaledVector(d, -along).length();
      if (off < Math.max(t.radius || 0.8, along * cone) && along < bs) { bs = along; best = t; }
    }
    return best;
  }
  // cibles proches, sans les voitures du trafic (amies) sauf demande
  near(p, r, withFriendly = false) { const out = []; for (const t of this.targets) if (!t.dead && (withFriendly || !t.friendly) && t.center(tmp).distanceTo(p) < r) out.push(t); return out; }
  update(dt) { for (const t of this.targets) t.update?.(dt); }
}
