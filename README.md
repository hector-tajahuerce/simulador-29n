# Simulador 29-N · ¿Y si…?

Web para simular qué habría pasado en las elecciones generales del **29 de noviembre de 2026** (Congreso) si un partido no se hubiera presentado, si sus votos hubieran ido a otros, si hubiera habido coaliciones o si las reglas fueran otras.

## Uso

```sh
python3 -m http.server 8429
# abre http://localhost:8429
```

También funciona abriendo `index.html` directamente (no hay build ni dependencias).

## Qué hace

- **Retirar / trasvasar**: un partido pierde todos sus votos (o un %) en toda España, en una comunidad o en una provincia, y se reparten entre otros partidos, el voto en blanco o la abstención.
- **Coalición**: varias candidaturas suman votos en una lista (con % de votos que conserva).
- **Reglas**: barrera electoral (3 % por defecto) y fórmula (D'Hondt o Sainte-Laguë).
- Resultado: hemiciclo real vs simulado, tabla nacional, calculadora de mayorías y detalle por provincia (con «último escaño» y votos que faltaron).
- El escenario se guarda en la URL: «Copiar enlace» para compartirlo.

## Datos

- `data/raw/*.md`: escrutinio provisional por circunscripción (99,99 %), Ministerio del Interior, vía https://generales29n.com (versiones Markdown públicas).
- `scripts/build_data.py`: agrupa las etiquetas territoriales (PSC, PSdeG… → PSOE), genera `data/resultados-29n.json/.js` y **comprueba que D'Hondt reproduce los 350 escaños oficiales** en las 52 provincias.
- Para actualizar con datos nuevos: vuelve a descargar los `.md` y ejecuta `python3 scripts/build_data.py`.
- Pruebas del motor: `node scripts/test_motor.js`.

Sin voto exterior (CERA) hasta el escrutinio general. Escaños simulados: cálculo propio.
