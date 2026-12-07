/* Sauvegarde locale (localStorage) : progression des héros, réputation, records, réglages, dernière position. */
const KEY = 'nuithaute.save.v1';
export const UPGRADES = {
  hp: { name: 'Résistance', desc: '+15 % de santé par niveau', max: 3, cost: [3, 6, 10] },
  power: { name: 'Puissance', desc: '+20 % de dégâts par niveau', max: 3, cost: [3, 6, 10] },
  move: { name: 'Mobilité', desc: '+10 % de vitesse de déplacement par niveau', max: 3, cost: [4, 8, 12] },
  energy: { name: 'Énergie', desc: 'Pouvoirs rechargés 20 % plus vite par niveau', max: 3, cost: [4, 8, 12] },
};
const fresh = () => ({
  v: 1, hero: 'spiderman', rep: 0, time: 21.5, pos: null, played: 0,
  heroes: {}, // id -> { xp, pts, up: { hp, power, move, energy } }
  done: { braquage: 0, poursuite: 0, robots: 0, incendie: 0 },
  records: {}, // nom du défi -> secondes
  opt: { vol: 0.8, sens: 1, fov: 72, daySec: 1440, invertY: false },
});
export const save = (() => { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch { return fresh(); } })();
export const hasSave = () => !!localStorage.getItem(KEY);
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; } }
export function wipe() { const o = save.opt; Object.keys(save).forEach((k) => delete save[k]); Object.assign(save, fresh(), { opt: o }); persist(); }
export function heroSave(id) { return (save.heroes[id] ||= { xp: 0, pts: 0, up: { hp: 0, power: 0, move: 0, energy: 0 } }); }
export function gain(id, xp, rep) {
  const h = heroSave(id); h.xp += xp; save.rep += rep;
  let lv = 0; while (h.xp >= lvlXp(lv + 1)) lv++;
  const before = h.lvl || 0; h.lvl = lv; h.pts += lv - before; return lv > before;
}
export const lvlXp = (l) => Math.round(100 * l * (1 + l * 0.35));
export function buy(id, k) {
  const h = heroSave(id), u = UPGRADES[k], lv = h.up[k]; if (lv >= u.max || h.pts < u.cost[lv]) return false;
  h.pts -= u.cost[lv]; h.up[k]++; persist(); return true;
}
export function record(name, t, lower = true) {
  const r = save.records[name]; if (r === undefined || (lower ? t < r : t > r)) { save.records[name] = t; persist(); return true; } return false;
}
