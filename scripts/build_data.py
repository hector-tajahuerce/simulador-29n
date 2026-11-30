"""Convierte los Markdown por circunscripción (generales29n.com, fuente: Ministerio
del Interior) en data/resultados-29n.json y data/resultados-29n.js.
Comprueba que D'Hondt + barrera del 3 % reproduce los escaños provisionales."""
import json, re, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"


def num(s):
    return int(s.replace(".", "").strip())


def parse(path, name, slug):
    t = path.read_text(encoding="utf-8")
    rows = re.findall(r"^\| (.+?) \| ([\d.]+) \| [\d,]+ % \| (\d+) \|$", t, re.M)
    m = re.search(r"Votos válidos: ([\d.]+) \(en blanco: ([\d.]+)\); nulos: ([\d.]+)", t)
    p = re.search(r"Participación 2026: ([\d.]+) votantes de ([\d.]+) electores", t)
    esc = re.search(r"escrutado ([\d,]+) %", t)
    upd = re.search(r"Datos actualizados: ([^,]+),", t)
    if not rows or not m:
        raise ValueError(f"No se pudo leer {path.name}")
    return {
        "slug": slug,
        "nombre": name,
        "votos": {r[0]: num(r[1]) for r in rows},
        "escanos_oficiales": {r[0]: int(r[2]) for r in rows if int(r[2]) > 0},
        "escanos": sum(int(r[2]) for r in rows),
        "validos": num(m.group(1)),
        "blanco": num(m.group(2)),
        "nulos": num(m.group(3)),
        "votantes": num(p.group(1)) if p else None,
        "censo": num(p.group(2)) if p else None,
        "escrutado": esc.group(1) if esc else None,
        "actualizado": upd.group(1) if upd else None,
    }


def dhondt(votos, blanco, escanos):
    validos = sum(votos.values()) + blanco
    elig = {k: v for k, v in votos.items() if v >= 0.03 * validos}
    q = sorted(((v / d, v, k) for k, v in elig.items() for d in range(1, escanos + 1)), reverse=True)
    out = {}
    for _, _, k in q[:escanos]:
        out[k] = out.get(k, 0) + 1
    return out


# Agrupación igual que la tabla nacional del Ministerio (las etiquetas cambian por territorio).
# id: (nombre corto, nombre largo, color, [etiquetas provinciales])
FUERZAS = {
    "PP": ("PP", "Partido Popular", "#1d84ce", ["PP"]),
    "PSOE": ("PSOE", "PSOE (incl. PSC, PSdeG, PSE-EE, PSIB, PSN)", "#e30613",
             ["PSOE", "PSC", "PSdeG", "PSE-EE", "PSIB", "PSN"]),
    "VOX": ("Vox", "Vox", "#5ac035", ["VOX"]),
    "FA": ("Frente Amplio", "Frente Amplio y marcas territoriales", "#c2185b",
           ["FA", "COMUNS-FRONT AMPLI", "CHA-IU-MS-FRENTE AMPLIO", "FRENTE AMPLIO-FRONTE ZABALA",
            "FRENTE AMPLIO-FRONTE AMPLA", "FRENTE AMPLIO - FRONTE AMPLA", "ARAMÉS-EU-MS"]),
    "ERC": ("ERC", "Esquerra Republicana", "#f2b600", ["ERC"]),
    "ADELANTE": ("Adelante And.", "Adelante Andalucía", "#2e9e6b", ["ADELANTE ANDALUCÍA"]),
    "BILDU": ("EH Bildu", "EH Bildu", "#00a19a", ["EH BILDU", "EH Bildu"]),
    "SALF": ("SALF", "Se Acabó La Fiesta", "#7a4b2a", ["SALF"]),
    "JUNTS": ("Junts", "Junts per Catalunya", "#20c0b2", ["JxCat"]),
    "COMPROMIS": ("Compromís", "Compromís-EUPV-Podem", "#f07d00", ["COMPROMIS-EUPV-PODEM-ERPV"]),
    "BNG": ("BNG", "Bloque Nacionalista Galego", "#76b4e0", ["BNG"]),
    "PNV": ("PNV", "EAJ-PNV", "#2e7d32", ["PNV"]),
    "CC": ("CC", "Coalición Canaria", "#ffd400", ["1.ºCAN-CCa", "CCa-1ºCAN"]),
    "UPN": ("UPN", "UPN-PP (Navarra)", "#3a5aa8", ["UPN-PP"]),
    "PODEMOS": ("Podemos", "Podemos", "#6b2d83", ["PODEMOS"]),
    "FO": ("FO", "Falange/Frente Obrero", "#8d6e63", ["FO", "FRENTE OBRERO"]),
    "PACMA": ("PACMA", "PACMA", "#7cb342", ["PACMA"]),
    "NCBC": ("NC-BC", "NC-BC, Podemos, IU, Sumar (Canarias)", "#8e24aa", ["NC-BC, PODEMOS, IU, SUMAR"]),
    "ALHORA": ("Alhora", "Alhora", "#9e9d24", ["ALHORA"]),
    "D21": ("D21", "D21", "#546e7a", ["D21"]),
    "PCTE": ("PCTE", "PCTE y marcas", "#b71c1c", ["PCTE", "PCTC", "PCTG", "PCTE/ELAK", "ELAK/PCTE"]),
    "FIA": ("FIA", "FIA", "#9e9e9e", ["F.I.A.", "FIA"]),
}
COLOR_OTROS = "#9aa0a6"

CCAA = {
    "Andalucía": "almeria cadiz cordoba granada huelva jaen malaga sevilla",
    "Aragón": "huesca teruel zaragoza",
    "Asturias": "asturias",
    "Illes Balears": "illes-balears",
    "Canarias": "las-palmas santa-cruz-de-tenerife",
    "Cantabria": "cantabria",
    "Castilla y León": "avila burgos leon palencia salamanca segovia soria valladolid zamora",
    "Castilla-La Mancha": "albacete ciudad-real cuenca guadalajara toledo",
    "Cataluña": "barcelona girona lleida tarragona",
    "Comunitat Valenciana": "alicante-alacant castellon-castello valencia-valencia",
    "Extremadura": "badajoz caceres",
    "Galicia": "a-coruna lugo ourense pontevedra",
    "Comunidad de Madrid": "madrid",
    "Región de Murcia": "murcia",
    "Navarra": "navarra",
    "País Vasco": "araba-alava bizkaia gipuzkoa",
    "La Rioja": "la-rioja",
    "Ceuta": "ceuta",
    "Melilla": "melilla",
}
CCAA_DE = {s: c for c, ss in CCAA.items() for s in ss.split()}


def agrupar(provs):
    etiqueta = {e: k for k, f in FUERZAS.items() for e in f[3]}
    extra = {}
    for p in provs:
        g, et = {}, {}
        for lab, v in p["votos"].items():
            k = etiqueta.get(lab)
            if k is None:
                k = extra.setdefault(lab, "X_" + re.sub(r"[^A-Z0-9]", "", lab.upper())[:12] or "X")
            g[k] = g.get(k, 0) + v
            et.setdefault(k, []).append(lab)
        p["votos"] = g
        p["etiquetas"] = {k: ls for k, ls in et.items() if ls != [k]}
        p["escanos_oficiales"] = {etiqueta.get(l, extra.get(l)): s for l, s in p["escanos_oficiales"].items()}
    fuerzas = [{"id": k, "corto": f[0], "nombre": f[1], "color": f[2]} for k, f in FUERZAS.items()]
    fuerzas += [{"id": k, "corto": lab.title() if len(lab) > 4 else lab, "nombre": lab, "color": COLOR_OTROS}
                for lab, k in extra.items()]
    return fuerzas


def main():
    slugs = [l.split("\t") for l in (RAW / "_slugs.tsv").read_text().splitlines() if l]
    provs = [parse(RAW / f"{s}.md", n, s) for s, n in slugs]
    fuerzas = agrupar(provs)
    for p in provs:
        p["ccaa"] = CCAA_DE[p["slug"]]
    total = sum(p["escanos"] for p in provs)
    errs = 0
    for p in provs:
        assert sum(p["votos"].values()) + p["blanco"] == p["validos"], p["slug"]
        calc = dhondt(p["votos"], p["blanco"], p["escanos"])
        if calc != p["escanos_oficiales"]:
            errs += 1
            print("DIFERENCIA", p["slug"], calc, p["escanos_oficiales"])
    print(f"{len(provs)} circunscripciones, {total} escaños, {errs} diferencias D'Hondt")
    if total != 350 or errs:
        sys.exit(1)
    data = {
        "eleccion": "Elecciones generales 29 de noviembre de 2026 · Congreso",
        "fuente": "Ministerio del Interior (escrutinio provisional). Vía Elecciones 29N (generales29n.com)",
        "actualizado": provs[0]["actualizado"],
        "fuerzas": fuerzas,
        "provincias": provs,
    }
    (ROOT / "data" / "resultados-29n.json").write_text(json.dumps(data, ensure_ascii=False, indent=1))
    (ROOT / "data" / "resultados-29n.js").write_text(
        "window.DATOS_29N = " + json.dumps(data, ensure_ascii=False) + ";\n")


if __name__ == "__main__":
    main()
