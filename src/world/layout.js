/* Plan de la ville, sans Three.js (testable en Node) : île en grille d'avenues (le long de z) et de rues (le long de x),
   quartiers, parc, quais, pont, île à la statue. Le nord est vers -z. */
export const ISLAND = { x0: -660, x1: 660, z0: -1140, z1: 1020 };
export const AV = 18, ST = 12;                 // largeur des avenues (le long de z) et des rues (le long de x)
export const PX = 132, PZ = 72;                // pas de la grille : un îlot = (PX - AV) x (PZ - ST) = 114 x 60 m
export const SIDE = 4;                         // trottoir
export const PARK = { x0: -264, x1: 264, z0: -756, z1: -252 };   // parc central (îlots entiers)
export const DOCKS = { x0: -660, x1: -396, z0: 252, z1: 1020 };  // quais à l'ouest du sud
export const PLAZA = { x: -66, z: -36 };       // la grande place (croisement)
export const BRIDGE = { z: 180, x0: 560, x1: 1260, deck: 32, towers: [800, 1100], towerH: 128, w: 24 };
export const FAR = { x0: 1260, x1: 1720, z0: -60, z1: 420 };     // rive d'en face (entrepôts)
export const STATUE = { x: -980, z: 1460, r: 70 };
export const HQ = { x: 0, y: 470, z: -120 };   // QG volant au-dessus de Midtown

export const onIsland = (x, z, m = 0) => x > ISLAND.x0 - m && x < ISLAND.x1 + m && z > ISLAND.z0 - m && z < ISLAND.z1 + m;
export const onLand = (x, z) => onIsland(x, z) || (x > FAR.x0 && x < FAR.x1 && z > FAR.z0 && z < FAR.z1) || Math.hypot(x - STATUE.x, z - STATUE.z) < STATUE.r;
export const inRect = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

// îlots : centre (cx, cz), taille (w = PX - AV, d = PZ - ST), quartier
export function district(cx, cz) {
  if (inRect(PARK, cx, cz)) return 'park';
  if (inRect(DOCKS, cx, cz)) return 'docks';
  if (cz > 560) return 'finance';
  if (cz > 230) return 'low';
  if (cz > -252) return 'midtown';
  if (cz > -760) return 'uptown';
  return 'north';
}
export function blocks() {
  const out = [];
  for (let x = ISLAND.x0 + AV / 2 + 6; x + PX - AV <= ISLAND.x1 - 6; x += PX)
    for (let z = ISLAND.z0 + ST / 2 + 6; z + PZ - ST <= ISLAND.z1 - 6; z += PZ) {
      const w = PX - AV, d = PZ - ST, cx = x + w / 2, cz = z + d / 2;
      out.push({ cx, cz, w, d, zone: district(cx, cz) });
    }
  return out;
}
// axes des rues (pour le trafic) : avenues en x fixes, rues en z fixes
export function roads() {
  const bs = blocks(), xs = new Set(), zs = new Set();
  for (const b of bs) { xs.add(Math.round(b.cx - b.w / 2 - AV / 2)); zs.add(Math.round(b.cz - b.d / 2 - ST / 2)); }
  const ax = [...xs].sort((a, b) => a - b), sz = [...zs].sort((a, b) => a - b);
  return { avenues: ax, streets: sz };
}
