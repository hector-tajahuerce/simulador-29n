/* Motor del simulador: escenarios de trasvase/coalición + reparto por circunscripción.
   Funciona en el navegador (window.Motor) y en Node (module.exports). */
(function (global) {
  "use strict";

  const BLANCO = "_blanco";
  const ABST = "_abst";

  /** ¿La provincia entra en el ámbito de la operación? */
  function enAmbito(prov, ambito) {
    if (!ambito || ambito.tipo === "todo") return true;
    if (ambito.tipo === "ccaa") return prov.ccaa === ambito.valor;
    if (ambito.tipo === "prov") return prov.slug === ambito.valor;
    return true;
  }

  /** Copia de trabajo de una provincia: votos por fuerza + blanco + abstención. */
  function copiaProvincia(p) {
    const votantes = p.votantes ?? p.validos + p.nulos;
    return {
      slug: p.slug, nombre: p.nombre, ccaa: p.ccaa, escanos: p.escanos,
      votos: { ...p.votos }, blanco: p.blanco, nulos: p.nulos,
      censo: p.censo, abstencion: p.censo != null ? p.censo - votantes : 0,
    };
  }

  function aplicarTrasvase(prov, op) {
    const origen = prov.votos[op.origen] || 0;
    if (!origen) return;
    const mover = origen * (op.porcentaje ?? 100) / 100;
    // Destinos con peso > 0; si una fuerza no concurre aquí, su parte se reparte entre el resto.
    let destinos = Object.entries(op.destinos || {}).filter(([k, w]) => w > 0 && k !== op.origen);
    if (op.soloDondeSePresenta !== false) {
      destinos = destinos.filter(([k]) => k === BLANCO || k === ABST || (prov.votos[k] || 0) > 0);
    }
    const total = destinos.reduce((s, [, w]) => s + w, 0);
    if (!total) destinos = [[ABST, 1]];
    const suma = total || 1;
    prov.votos[op.origen] = origen - mover;
    for (const [k, w] of destinos) {
      const parte = mover * w / suma;
      if (k === BLANCO) prov.blanco += parte;
      else if (k === ABST) prov.abstencion += parte;
      else prov.votos[k] = (prov.votos[k] || 0) + parte;
    }
  }

  function aplicarCoalicion(prov, op) {
    const [lider, ...resto] = op.partidos;
    let suma = 0;
    for (const k of op.partidos) { suma += prov.votos[k] || 0; }
    if (!suma) return;
    const ret = (op.retencion ?? 100) / 100;
    for (const k of resto) delete prov.votos[k];
    prov.votos[lider] = suma * ret;
    prov.abstencion += suma * (1 - ret);
  }

  /** Aplica todas las operaciones (en orden) y devuelve provincias simuladas. */
  function aplicarEscenario(provincias, escenario) {
    const ops = (escenario && escenario.operaciones) || [];
    return provincias.map((p) => {
      const c = copiaProvincia(p);
      for (const op of ops) {
        if (!enAmbito(c, op.ambito)) continue;
        if (op.tipo === "trasvase") aplicarTrasvase(c, op);
        else if (op.tipo === "coalicion") aplicarCoalicion(c, op);
      }
      for (const k of Object.keys(c.votos)) if (c.votos[k] <= 0) delete c.votos[k];
      return c;
    });
  }

  const divisor = {
    dhondt: (s) => s + 1,
    "sainte-lague": (s) => 2 * s + 1,
  };

  /**
   * Reparto de escaños de una circunscripción.
   * Devuelve { escanos, validos, elegibles, ultimo, siguiente }:
   *  - ultimo: fuerza que se lleva el último escaño y su cociente
   *  - siguiente: fuerza que se queda más cerca y votos que le faltarían
   */
  function repartir(votos, blanco, n, barrera = 3, metodo = "dhondt") {
    const validos = Object.values(votos).reduce((a, b) => a + b, 0) + blanco;
    const minimo = validos * barrera / 100;
    const elegibles = Object.keys(votos).filter((k) => votos[k] >= minimo && votos[k] > 0);
    const div = divisor[metodo] || divisor.dhondt;
    const esc = Object.fromEntries(elegibles.map((k) => [k, 0]));
    let ultimo = null;
    for (let i = 0; i < n; i++) {
      let mejor = null, mq = -1;
      for (const k of elegibles) {
        const q = votos[k] / div(esc[k]);
        // Empate: gana quien tiene más votos (art. 163 LOREG; sorteo si persiste).
        if (q > mq || (q === mq && votos[k] > votos[mejor])) { mq = q; mejor = k; }
      }
      if (mejor == null) break;
      esc[mejor]++;
      ultimo = { fuerza: mejor, cociente: mq };
    }
    let siguiente = null;
    if (ultimo) {
      for (const k of elegibles) {
        if (k === ultimo.fuerza) continue;
        const faltan = Math.max(0, Math.floor(ultimo.cociente * div(esc[k]) - votos[k]) + 1);
        if (!siguiente || faltan < siguiente.faltan) siguiente = { fuerza: k, faltan };
      }
    }
    for (const k of Object.keys(esc)) if (!esc[k]) delete esc[k];
    return { escanos: esc, validos, elegibles, ultimo, siguiente };
  }

  /** Simulación completa: provincias + totales nacionales. */
  function simular(provincias, escenario = {}) {
    const barrera = escenario.barrera ?? 3;
    const metodo = escenario.metodo || "dhondt";
    const sim = aplicarEscenario(provincias, escenario);
    const total = { votos: {}, escanos: {}, blanco: 0, validos: 0, abstencion: 0, censo: 0 };
    for (const p of sim) {
      const r = repartir(p.votos, p.blanco, p.escanos, barrera, metodo);
      p.reparto = r;
      for (const [k, v] of Object.entries(p.votos)) total.votos[k] = (total.votos[k] || 0) + v;
      for (const [k, s] of Object.entries(r.escanos)) total.escanos[k] = (total.escanos[k] || 0) + s;
      total.blanco += p.blanco;
      total.validos += r.validos;
      total.abstencion += p.abstencion;
      total.censo += p.censo || 0;
    }
    return { provincias: sim, total };
  }

  const Motor = { simular, repartir, aplicarEscenario, enAmbito, BLANCO, ABST };
  if (typeof module !== "undefined" && module.exports) module.exports = Motor;
  else global.Motor = Motor;
})(typeof window !== "undefined" ? window : globalThis);
