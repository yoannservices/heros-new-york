// Tests sans navigateur : plan de la ville et collisions 3D (toile, grappin, murs). Lancer : node test/logic.mjs
import assert from 'node:assert/strict';
import { blocks, roads, district, onIsland, ISLAND, PARK } from '../src/world/layout.js';
import { Collide } from '../src/world/collide.js';

// plan
const B = blocks();
assert.ok(B.length > 200, 'assez d’îlots');
assert.ok(B.every((b) => onIsland(b.cx, b.cz)), 'îlots sur l’île');
assert.equal(district(0, (PARK.z0 + PARK.z1) / 2), 'park');
const R = roads(); assert.ok(R.avenues.length >= 8 && R.streets.length >= 25, 'avenues et rues');
assert.ok(R.avenues.every((x) => x >= ISLAND.x0 && x <= ISLAND.x1));

// collisions : une tour de 40 x 40 x 100 au centre
const C = new Collide(); C.addC(0, 0, 0, 40, 100, 40);
const v = (x, y, z) => ({ x, y, z });
// rayon horizontal vers la façade -x
let h = C.ray(v(-60, 10, 0), v(1, 0, 0), 100);
assert.ok(h && Math.abs(h.x + 20) < 1e-6 && h.nx === -1, 'rayon : façade touchée avec la bonne normale');
// rayon vers le bas : toit puis sol
h = C.ray(v(0, 150, 0), v(0, -1, 0), 200); assert.ok(Math.abs(h.y - 100) < 1e-6 && h.ny === 1, 'toit');
h = C.ray(v(50, 20, 50), v(0, -1, 0), 50); assert.ok(h && h.b === null && Math.abs(h.y) < 1e-6, 'sol');
// sol sous un point : toit si on est au-dessus, rue sinon
assert.equal(C.ground(0, 0, 101), 100); assert.equal(C.ground(0, 0, 50), 0); assert.equal(C.ground(30, 30, 200), 0);
// poussée hors du mur
const p = v(-20.2, 5, 0); const w = C.push(p, 0.5, 1.8); assert.ok(w && w.x === -1 && Math.abs(p.x + 20.5) < 1e-6, 'sortie du mur');
// ancre automatique : devant, au-dessus, à portée
const a = C.anchor(v(-40, 10, 0), v(-25, 36, 0), v(1, 0, 0), 70, 7);
assert.ok(a && a.y >= 17 && a.x <= -20 + 1e-6, 'ancre sur la façade devant et au-dessus');
assert.equal(C.anchor(v(-40, 10, 0), v(-60, 36, 0), v(-1, 0, 0), 70, 7), null, 'pas d’ancre derrière');

console.log('logic.mjs : tous les tests passent');
