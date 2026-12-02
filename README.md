# Simulador 29-N · Counterfactual Congress Seat Engine

Interactive counterfactual simulator for Spain's **29 November 2026 Congress of Deputies (`350` seats · `52` provinces)** allowing analysts to test party withdrawals, inter-party vote transfers, pre-election coalitions, and alternative electoral formulas.

- **Live App:** [hector-tajahuerce.github.io/simulador-29n](https://hector-tajahuerce.github.io/simulador-29n/)
- **Full Multi-Scope Forecasting Platform:** For live poll aggregation, Monte Carlo simulation, Les Corts Valencianes (`542` municipalities), and automated weekly CI/CD pipelines, see **[escrutinio-espana](https://github.com/hector-tajahuerce/escrutinio-espana)**.

---

## Capabilities

- **Party Withdrawal & Vote Transfers:** Remove all or part of a party's vote share (nationally, regionally, or provincially) and redistribute it across competing parties, blank ballots, or abstention.
- **Coalition Merger Modeling:** Combine candidate lists across provinces with configurable vote-retention rates.
- **Electoral Rule Toggles:** Switch between `D'Hondt` and `Sainte-Laguë` and adjust electoral thresholds (`3%` default).
- **Province-Level Last-Seat Margin Diagnostics:** Displays simulated vs. baseline hemicycle, coalition majority calculator, marginal seat vote gaps, and shareable scenario URLs.

## Data Pipeline & Verification

- `data/raw/*.md`: Provisional constituency results (`99.99%` tallied, Ministry of the Interior via `generales29n.com`).
- `scripts/build_data.py`: Normalizes regional party labels (e.g., `PSC`, `PSdeG` → `PSOE`), builds `data/resultados-29n.json/.js`, and **verifies exact `350/350` seat reproduction** under `D'Hondt` across all `52` provinces.

## Local Run

```bash
python3 -m http.server 8429
# Open http://localhost:8429
```
