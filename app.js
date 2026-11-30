(function () {
  "use strict";
  const D = window.DATOS_29N;
  const { simular, BLANCO, ABST } = window.Motor;
  const P = D.provincias;
  const F = Object.fromEntries(D.fuerzas.map((f) => [f.id, f]));
  F[BLANCO] = { id: BLANCO, corto: "En blanco", nombre: "Voto en blanco", color: "#d9d9d9" };
  F[ABST] = { id: ABST, corto: "Abstención", nombre: "Abstención", color: "#5f6368" };

  // Orden izquierda → derecha para el hemiciclo.
  const ORDEN = ["PODEMOS", "NCBC", "BILDU", "FA", "COMPROMIS", "BNG", "ADELANTE", "ERC", "PSOE",
    "PNV", "JUNTS", "CC", "UPN", "PP", "VOX", "SALF", "FO"];
  const ordenDe = (k) => { const i = ORDEN.indexOf(k); return i < 0 ? 8.5 : i; };

  const $ = (s) => document.querySelector(s);
  const fmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
  const fmtPct = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let ALIAS = {};
  const nom = (k) => ALIAS[k] || (F[k] ? F[k].corto : k);
  const nomBase = (k) => (F[k] ? F[k].corto : k);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const dot = (k) => `<span class="dot" style="--c:${F[k]?.color || "#999"}"></span>`;

  const ICON_X = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
  const ICON_CHEV = `<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;

  const REAL = simular(P, {});
  const porVotos = Object.keys(REAL.total.votos).sort((a, b) => REAL.total.votos[b] - REAL.total.votos[a]);
  const PRINCIPALES = porVotos.slice(0, 20);

  // ---------- Estado + URL ----------
  let estado = { operaciones: [], barrera: 3, metodo: "dhondt" };

  function leerHash() {
    try {
      const h = decodeURIComponent(location.hash.slice(1));
      if (h) estado = { ...estado, ...JSON.parse(atob(h)) };
    } catch { /* hash inválido: se ignora */ }
  }
  function escribirHash() {
    const vacio = !estado.operaciones.length && estado.barrera === 3 && estado.metodo === "dhondt";
    history.replaceState(null, "", vacio ? location.pathname : "#" + encodeURIComponent(btoa(JSON.stringify(estado))));
  }

  // ---------- Selects de ámbito y partidos ----------
  function opcionesAmbito(sel) {
    const ccaa = [...new Set(P.map((p) => p.ccaa))].sort((a, b) => a.localeCompare(b, "es"));
    sel.innerHTML = `<option value="todo:">Toda España</option>
      <optgroup label="Comunidad autónoma">${ccaa.map((c) => `<option value="ccaa:${esc(c)}">${esc(c)}</option>`).join("")}</optgroup>
      <optgroup label="Provincia">${[...P].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
        .map((p) => `<option value="prov:${p.slug}">${esc(p.nombre)}</option>`).join("")}</optgroup>`;
  }
  const leerAmbito = (v) => { const [tipo, ...r] = v.split(":"); return { tipo, valor: r.join(":") }; };
  const textoAmbito = (a) => !a || a.tipo === "todo" ? "en toda España"
    : a.tipo === "ccaa" ? `en ${a.valor}` : `en ${P.find((p) => p.slug === a.valor)?.nombre}`;

  function opcionesPartidos(sel, lista) {
    sel.innerHTML = lista.map((k) => `<option value="${k}">${esc(F[k].corto)} · ${fmt.format(REAL.total.votos[k])} votos</option>`).join("");
  }

  // ---------- Formulario trasvase ----------
  const fT = $("#form-trasvase");
  function pintarDestinos() {
    const origen = fT.origen.value;
    const lista = [...PRINCIPALES.filter((k) => k !== origen).slice(0, 14), BLANCO, ABST];
    $("#destinos").innerHTML = lista.map((k) => `
      <label class="destino">${dot(k)}<span class="dn">${esc(nomBase(k))}</span>
        <input type="range" min="0" max="100" step="5" value="0" data-k="${k}" aria-label="Peso para ${esc(nomBase(k))}">
        <output>0 %</output></label>`).join("");
    actualizarPesos();
  }
  function actualizarPesos() {
    const inputs = [...fT.querySelectorAll("#destinos input")];
    const total = inputs.reduce((s, i) => s + +i.value, 0);
    for (const i of inputs) {
      i.nextElementSibling.textContent = total ? Math.round((100 * i.value) / total) + " %" : (i.dataset.k === ABST ? "100 %" : "0 %");
      i.style.setProperty("--progress", i.value + "%");
    }
  }
  fT.addEventListener("input", (e) => {
    if (e.target.id === "porcentaje") $("#pct-out").textContent = e.target.value + " %";
    if (e.target.closest("#destinos")) actualizarPesos();
  });
  fT.origen.addEventListener("change", pintarDestinos);
  fT.addEventListener("submit", (e) => {
    e.preventDefault();
    const destinos = {};
    fT.querySelectorAll("#destinos input").forEach((i) => { if (+i.value) destinos[i.dataset.k] = +i.value; });
    if (!Object.keys(destinos).length) destinos[ABST] = 1;
    estado.operaciones.push({
      tipo: "trasvase", origen: fT.origen.value, porcentaje: +fT.porcentaje.value, destinos,
      ambito: leerAmbito(fT.ambito.value), soloDondeSePresenta: fT.solo.checked,
    });
    actualizar();
  });

  // ---------- Formulario coalición ----------
  const fC = $("#form-coalicion");
  const coalMsg = $("#coal-msg");
  function pintarCoalicion() {
    $("#coal-partidos").innerHTML = PRINCIPALES.slice(0, 18).map((k) =>
      `<label class="chip">${dot(k)}<input type="checkbox" value="${k}"><span>${esc(nomBase(k))}</span></label>`).join("");
  }
  function actualizarLider() {
    const sel = [...fC.querySelectorAll("#coal-partidos input:checked")].map((i) => i.value);
    const prev = fC.lider.value;
    fC.lider.innerHTML = sel.length
      ? sel.map((k) => `<option value="${k}">${esc(nomBase(k))}</option>`).join("")
      : `<option value="">Marca primero los partidos</option>`;
    if (sel.includes(prev)) fC.lider.value = prev;
    if (sel.length >= 2) coalMsg.hidden = true;
  }
  fC.addEventListener("change", (e) => { if (e.target.closest("#coal-partidos")) actualizarLider(); });
  fC.addEventListener("input", (e) => { if (e.target.id === "retencion") $("#ret-out").textContent = e.target.value + " %"; });
  fC.addEventListener("submit", (e) => {
    e.preventDefault();
    const sel = [...fC.querySelectorAll("#coal-partidos input:checked")].map((i) => i.value);
    if (sel.length < 2) {
      coalMsg.textContent = "Marca al menos dos partidos para formar la coalición";
      coalMsg.hidden = false;
      return;
    }
    coalMsg.hidden = true;
    const lider = fC.lider.value;
    estado.operaciones.push({
      tipo: "coalicion", partidos: [lider, ...sel.filter((k) => k !== lider)],
      retencion: +fC.retencion.value, ambito: leerAmbito(fC.ambito.value),
    });
    fC.querySelectorAll("#coal-partidos input").forEach((i) => (i.checked = false));
    actualizarLider();
    actualizar();
  });

  // ---------- Pestañas ----------
  document.querySelectorAll('[role="tab"]').forEach((t) => t.addEventListener("click", () => {
    document.querySelectorAll('[role="tab"]').forEach((o) => {
      const on = o === t;
      o.setAttribute("aria-selected", on);
      document.getElementById(o.getAttribute("aria-controls")).hidden = !on;
    });
  }));

  // ---------- Lista de operaciones ----------
  function describir(op) {
    if (op.tipo === "trasvase") {
      const tot = Object.values(op.destinos).reduce((a, b) => a + b, 0);
      const ds = Object.entries(op.destinos).map(([k, w]) => `${nomBase(k)} ${Math.round((100 * w) / tot)} %`).join(", ");
      const cuanto = (op.porcentaje ?? 100) === 100 ? "no se presenta" : `pierde el ${op.porcentaje} %`;
      return `${dot(op.origen)}<strong>${esc(nomBase(op.origen))}</strong> ${cuanto} ${esc(textoAmbito(op.ambito))} → ${esc(ds)}`;
    }
    return `${op.partidos.map(dot).join("")}<strong>Coalición</strong> ${esc(op.partidos.map(nomBase).join(" + "))} ${esc(textoAmbito(op.ambito))}` +
      ((op.retencion ?? 100) !== 100 ? ` (${op.retencion} %)` : "");
  }
  function pintarOps() {
    const n = estado.operaciones.length;
    $("#ops-count").textContent = `${n} ${n === 1 ? "cambio" : "cambios"}`;
    $("#ops").innerHTML = n
      ? estado.operaciones.map((op, i) => `<li><span>${describir(op)}</span><button type="button" data-i="${i}" aria-label="Quitar cambio">${ICON_X}</button></li>`).join("")
      : `<li class="vacio">Sin cambios activos: se muestra el resultado real</li>`;
  }
  $("#ops").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]"); if (!b) return;
    estado.operaciones.splice(+b.dataset.i, 1);
    actualizar();
  });
  $("#reset").addEventListener("click", () => {
    estado = { operaciones: [], barrera: 3, metodo: "dhondt" };
    actualizar();
  });
  $("#compartir").addEventListener("click", async () => {
    const lbl = $("#compartir-txt");
    try { await navigator.clipboard.writeText(location.href); lbl.textContent = "Enlace copiado"; }
    catch { prompt("Copia este enlace:", location.href); }
    setTimeout(() => (lbl.textContent = "Copiar enlace"), 1600);
  });
  $("#barrera").addEventListener("input", (e) => { estado.barrera = +e.target.value; actualizar(); });
  $("#metodo").addEventListener("change", (e) => { estado.metodo = e.target.value; actualizar(); });

  // ---------- Hemiciclo protagonista SVG ----------
  const ASIENTOS = (() => {
    const filas = 11, r0 = 0.36, total = 350;
    const radios = Array.from({ length: filas }, (_, i) => r0 + ((1 - r0) * i) / (filas - 1));
    const sumR = radios.reduce((a, b) => a + b, 0);
    const n = radios.map((r) => Math.floor((total * r) / sumR));
    let falta = total - n.reduce((a, b) => a + b, 0);
    for (let i = filas - 1; falta > 0; i = (i - 1 + filas) % filas, falta--) n[i]++;
    const pts = [];
    radios.forEach((r, i) => {
      for (let j = 0; j < n[i]; j++) {
        const a = Math.PI - (Math.PI * j) / (n[i] - 1);
        pts.push({ a, x: r * Math.cos(a), y: r * Math.sin(a) });
      }
    });
    return pts.sort((p, q) => q.a - p.a || Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
  })();

  let modoHemi = "borde"; // "borde" | "color"

  function hemiciclo(escanos) {
    const ordenados = Object.keys(escanos)
      .filter((k) => escanos[k] > 0)
      .sort((a, b) => ordenDe(a) - ordenDe(b));
    const seq = [];
    let ganadosTotal = 0;
    for (const k of ordenados) {
      const sim = escanos[k];
      const real = REAL.total.escanos[k] || 0;
      const ganados = Math.max(0, sim - real);
      ganadosTotal += ganados;
      for (let i = 0; i < sim; i++) {
        // Marcamos exactamente los escaños ganados por cada partido (en el borde del bloque).
        seq.push({ k, nuevo: i < ganados });
      }
    }
    const marcar = modoHemi === "borde";
    const circ = ASIENTOS.map((p, i) => {
      const seat = seq[i];
      if (!seat) return `<circle cx="${(p.x * 100).toFixed(2)}" cy="${(-p.y * 100).toFixed(2)}" r="2.3" fill="var(--raised)"><title>Sin asignar</title></circle>`;
      const { k, nuevo } = seat;
      const conBorde = marcar && nuevo;
      const tip = nuevo ? `${nom(k)} (escaño ganado vs 29-N)` : nom(k);
      return `<circle cx="${(p.x * 100).toFixed(2)}" cy="${(-p.y * 100).toFixed(2)}" r="${conBorde ? "2.45" : "2.3"}" fill="${F[k]?.color || "#ccc"}"${conBorde ? ' class="seat-changed"' : ""}><title>${esc(tip)}</title></circle>`;
    }).join("");
    const etiqueta = ordenados.map((k) => `${nom(k)} ${escanos[k]}`).join(", ");
    $("#hemi-leyenda").textContent = ganadosTotal && marcar
      ? `350 escaños · borde marcado = ${ganadosTotal} ${ganadosTotal === 1 ? "escaño ganado" : "escaños ganados"}`
      : `350 escaños · mayoría 176`;
    return `<svg viewBox="-105 -105 210 112" role="img" aria-label="Hemiciclo simulado: ${esc(etiqueta)}">
      <line x1="0" y1="-31" x2="0" y2="-103" class="h-arc"/>
      ${circ}
      <text x="0" y="-10" text-anchor="middle" class="h-num">350</text>
      <text x="0" y="0" text-anchor="middle" class="h-sub">mayoría 176</text>
    </svg>`;
  }

  $(".hemi-modo").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-modo]");
    if (!b || b.dataset.modo === modoHemi) return;
    modoHemi = b.dataset.modo;
    document.querySelectorAll(".hemi-modo button").forEach((o) =>
      o.setAttribute("aria-pressed", o.dataset.modo === modoHemi));
    $("#hemi-sim").innerHTML = hemiciclo(SIM.total.escanos);
  });

  function barraComposicion(escanos) {
    return Object.keys(escanos)
      .filter((k) => escanos[k] > 0)
      .sort((a, b) => ordenDe(a) - ordenDe(b))
      .map((k) => `<span style="width:${(100 * escanos[k]) / 350}%;background:${F[k]?.color || "#999"}" title="${esc(nom(k))}: ${escanos[k]}"></span>`)
      .join("");
  }

  // ---------- Render ----------
  let SIM = REAL;
  function sumaVotosValidos(t) { return Object.values(t.votos).reduce((a, b) => a + b, 0) + t.blanco; }

  function pintarTabla() {
    const claves = [...new Set([...Object.keys(REAL.total.votos), ...Object.keys(SIM.total.votos)])]
      .filter((k) => (REAL.total.votos[k] || 0) >= 40000 || (SIM.total.votos[k] || 0) >= 40000 || REAL.total.escanos[k] || SIM.total.escanos[k])
      .sort((a, b) => (SIM.total.escanos[b] || 0) - (SIM.total.escanos[a] || 0) || (SIM.total.votos[b] || 0) - (SIM.total.votos[a] || 0));
    const validos = sumaVotosValidos(SIM.total);
    const fila = (k) => {
      const r = REAL.total.escanos[k] || 0, s = SIM.total.escanos[k] || 0, d = s - r;
      const vr = REAL.total.votos[k] || 0, vs = SIM.total.votos[k] || 0;
      return `<tr class="${d ? "cambia" : ""}"><th scope="row">${dot(k)}${esc(nom(k))}</th>
        <td>${fmt.format(vr)}</td><td>${fmt.format(vs)}</td><td>${fmtPct.format((100 * vs) / validos)} %</td>
        <td>${r}</td><td><strong>${s}</strong></td><td><span class="delta ${d > 0 ? "mas" : d < 0 ? "menos" : ""}">${d > 0 ? "+" + d : d || "0"}</span></td></tr>`;
    };
    const abst = (t) => fmtPct.format((100 * t.abstencion) / t.censo);
    $("#tabla-nacional tbody").innerHTML = claves.map(fila).join("") +
      `<tr class="sec"><th scope="row">${dot(BLANCO)}En blanco</th><td>${fmt.format(REAL.total.blanco)}</td><td>${fmt.format(SIM.total.blanco)}</td><td>${fmtPct.format((100 * SIM.total.blanco) / validos)} %</td><td colspan="3"></td></tr>
       <tr class="sec"><th scope="row">${dot(ABST)}Abstención</th><td>${abst(REAL.total)} %</td><td>${abst(SIM.total)} %</td><td colspan="4" class="nota">sobre el censo residente</td></tr>`;
  }

  function pintarResumen() {
    const cambios = Object.keys({ ...REAL.total.escanos, ...SIM.total.escanos })
      .map((k) => [k, (SIM.total.escanos[k] || 0) - (REAL.total.escanos[k] || 0)]).filter(([, d]) => d)
      .sort((a, b) => b[1] - a[1]);
    const nEsc = cambios.reduce((s, [, d]) => s + Math.max(0, d), 0);
    const nProv = SIM.provincias.filter((p, i) => !iguales(p.reparto.escanos, REAL.provincias[i].reparto.escanos)).length;
    const pp = (SIM.total.escanos.PP || 0) + (SIM.total.escanos.VOX || 0) + (SIM.total.escanos.UPN || 0);
    const ppReal = (REAL.total.escanos.PP || 0) + (REAL.total.escanos.VOX || 0) + (REAL.total.escanos.UPN || 0);
    const dBloque = pp - ppReal;

    $("#stat-cambios").textContent = String(nEsc);
    $("#stat-provs").textContent = nProv ? `en ${nProv} ${nProv === 1 ? "provincia" : "provincias"} vs 29-N` : "sin cambios vs 29-N";
    $("#stat-bloque").textContent = String(pp);
    $("#stat-bloque-sub").textContent = (pp >= 176 ? "Mayoría absoluta" : `A ${176 - pp} de mayoría`) + (dBloque ? ` (${dBloque > 0 ? "+" : ""}${dBloque})` : "");

    $("#resumen-lista").innerHTML = cambios.length
      ? cambios.map(([k, d]) => `<li><span>${dot(k)}${esc(nom(k))}</span><span class="delta ${d > 0 ? "mas" : "menos"}">${d > 0 ? "+" : ""}${d}</span></li>`).join("")
      : `<li class="sin-cambios">Ningún partido gana ni pierde escaños respecto al resultado real</li>`;
  }

  const pactoSel = new Set(["PP", "VOX", "UPN"]);
  function pintarPactos() {
    const con = Object.keys(SIM.total.escanos).sort((a, b) => SIM.total.escanos[b] - SIM.total.escanos[a]);
    $("#pactos").innerHTML = con.map((k) =>
      `<label class="chip">${dot(k)}<input type="checkbox" value="${k}" ${pactoSel.has(k) ? "checked" : ""}><span>${esc(nom(k))}</span><b>${SIM.total.escanos[k]}</b></label>`).join("");
    const sel = con.filter((k) => pactoSel.has(k));
    const suma = sel.reduce((s, k) => s + SIM.total.escanos[k], 0);
    $("#barra-pacto").innerHTML = sel.map((k) => `<span style="width:${(100 * SIM.total.escanos[k]) / 350}%;background:${F[k].color}" title="${esc(nom(k))}"></span>`).join("");
    $("#pacto-txt").innerHTML = sel.length
      ? `${esc(sel.map(nom).join(" + "))}: <strong>${suma} escaños</strong> — ${suma >= 176 ? `mayoría absoluta (+${suma - 176} sobre 176)` : `faltan ${176 - suma} para 176`}`
      : "Marca partidos para sumar sus escaños";
  }
  $("#pactos").addEventListener("change", (e) => {
    if (e.target.checked) pactoSel.add(e.target.value); else pactoSel.delete(e.target.value);
    pintarPactos();
  });

  const iguales = (a, b) => { const ks = new Set([...Object.keys(a), ...Object.keys(b)]); for (const k of ks) if ((a[k] || 0) !== (b[k] || 0)) return false; return true; };
  const chips = (e) => Object.entries(e).sort((a, b) => b[1] - a[1]).map(([k, s]) => `<span class="ch" style="--c:${F[k]?.color}">${esc(nom(k))} ${s}</span>`).join("");

  function pintarProvincias() {
    const solo = $("#solo-cambios").checked;
    const html = SIM.provincias.map((p, i) => {
      const real = REAL.provincias[i], orig = P[i];
      const igual = iguales(p.reparto.escanos, real.reparto.escanos);
      if (solo && igual) return "";
      const difs = Object.keys({ ...p.reparto.escanos, ...real.reparto.escanos })
        .map((k) => [k, (p.reparto.escanos[k] || 0) - (real.reparto.escanos[k] || 0)]).filter(([, d]) => d);
      const filas = Object.keys({ ...p.votos, ...real.votos }).sort((a, b) => (p.votos[b] || 0) - (p.votos[a] || 0)).slice(0, 10).map((k) => {
        const eti = orig.etiquetas?.[k] ? `<small>${esc(orig.etiquetas[k].join(", "))}</small>` : "";
        const fuera = p.votos[k] && !p.reparto.elegibles.includes(k) ? `<small>bajo barrera</small>` : "";
        return `<tr><th scope="row">${dot(k)}${esc(nom(k))}${eti}${fuera}</th><td>${fmt.format(real.votos[k] || 0)}</td><td>${fmt.format(p.votos[k] || 0)}</td><td>${real.reparto.escanos[k] || 0}</td><td><strong>${p.reparto.escanos[k] || 0}</strong></td></tr>`;
      }).join("");
      const u = p.reparto.ultimo, s = p.reparto.siguiente;
      const ultimo = u && s ? `Último escaño: ${esc(nom(u.fuerza))} · a ${esc(nom(s.fuerza))} le faltaron ${fmt.format(s.faltan)} votos` : "";
      return `<details class="prov ${igual ? "" : "cambia"}">
        <summary>${ICON_CHEV}<span class="pn">${esc(p.nombre)} <small>${p.escanos}</small></span>
          <span class="pc">${chips(p.reparto.escanos)}</span>
          <span class="pd">${difs.map(([k, d]) => `<span class="delta ${d > 0 ? "mas" : "menos"}">${esc(nom(k))} ${d > 0 ? "+" : ""}${d}</span>`).join("")}</span></summary>
        <div class="tabla-wrap"><table class="mini"><thead><tr><th scope="col">Candidatura</th><th scope="col">Votos reales</th><th scope="col">Votos sim.</th><th scope="col">Real</th><th scope="col">Sim.</th></tr></thead><tbody>${filas}</tbody></table></div>
        <p class="nota">${ultimo}</p></details>`;
    }).join("");
    $("#provincias").innerHTML = html || `<p class="nota">Ninguna provincia cambia de reparto con este escenario</p>`;
  }
  $("#solo-cambios").addEventListener("change", pintarProvincias);

  function actualizar() {
    ALIAS = {};
    for (const op of estado.operaciones) {
      if (op.tipo === "coalicion" && (!op.ambito || op.ambito.tipo === "todo")) ALIAS[op.partidos[0]] = op.partidos.map(nomBase).join(" + ");
    }
    SIM = simular(P, estado);
    $("#barrera").value = estado.barrera;
    $("#barrera-out").textContent = String(estado.barrera).replace(".", ",") + " %";
    $("#metodo").value = estado.metodo;
    pintarOps();
    $("#hemi-sim").innerHTML = hemiciclo(SIM.total.escanos);
    $("#barra-sim").innerHTML = barraComposicion(SIM.total.escanos);
    pintarResumen();
    pintarTabla();
    pintarPactos();
    pintarProvincias();
    escribirHash();
  }

  // ---------- Inicio ----------
  $("#fuente").innerHTML = `Escrutinio provisional<br>Ministerio del Interior, vía Elecciones 29N`;
  opcionesPartidos(fT.origen, porVotos.slice(0, 22));
  fT.origen.value = "SALF";
  [fT.ambito, fC.ambito].forEach(opcionesAmbito);
  pintarDestinos();
  pintarCoalicion();
  actualizarLider();
  $("#barra-real").innerHTML = barraComposicion(REAL.total.escanos);
  leerHash();
  actualizar();
  window.addEventListener("hashchange", () => { leerHash(); actualizar(); });
})();
