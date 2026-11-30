// Pruebas del motor: node scripts/test_motor.js
const assert = require("assert");
const M = require("../motor.js");
const datos = require("../data/resultados-29n.json");
const P = datos.provincias;

// 1. Sin escenario se reproducen los escaños oficiales provincia a provincia.
const base = M.simular(P, {});
base.provincias.forEach((p, i) => assert.deepStrictEqual(p.reparto.escanos, P[i].escanos_oficiales, p.slug));
assert.strictEqual(Object.values(base.total.escanos).reduce((a, b) => a + b), 350);
console.log("OK base:", JSON.stringify(base.total.escanos));

// 2. Trasvase 100% de SALF a Vox: conserva votos totales.
const s2 = M.simular(P, { operaciones: [{ tipo: "trasvase", origen: "SALF", destinos: { VOX: 1 } }] });
assert.ok(!s2.total.votos.SALF);
assert.ok(Math.abs(s2.total.votos.VOX - (base.total.votos.VOX + base.total.votos.SALF)) < 1e-6);
console.log("OK SALF→Vox:", s2.total.escanos.VOX, "Vox (antes", base.total.escanos.VOX + ")");

// 3. Destino que no concurre (ERC fuera de Cataluña): su parte va al resto de destinos.
const s3 = M.simular(P, { operaciones: [{ tipo: "trasvase", origen: "PODEMOS", destinos: { ERC: 1, _abst: 1 } }] });
const mad = s3.provincias.find((p) => p.slug === "madrid");
assert.ok(!mad.votos.ERC, "ERC no debería recibir votos en Madrid");
console.log("OK destino ausente");

// 4. Coalición FA + Podemos + Compromís conserva la suma.
const s4 = M.simular(P, { operaciones: [{ tipo: "coalicion", partidos: ["FA", "PODEMOS", "COMPROMIS"] }] });
const suma = ["FA", "PODEMOS", "COMPROMIS"].reduce((a, k) => a + base.total.votos[k], 0);
assert.ok(Math.abs(s4.total.votos.FA - suma) < 1e-6);
console.log("OK coalición FA:", s4.total.escanos.FA, "escaños");

// 5. Ámbito por provincia.
const s5 = M.simular(P, { operaciones: [{ tipo: "trasvase", origen: "PP", destinos: { _abst: 1 }, ambito: { tipo: "prov", valor: "soria" } }] });
assert.ok(!s5.provincias.find((p) => p.slug === "soria").votos.PP);
assert.strictEqual(s5.provincias.find((p) => p.slug === "madrid").votos.PP, base.provincias.find((p) => p.slug === "madrid").votos.PP);
console.log("OK ámbito");
console.log("Todas las pruebas pasan");
