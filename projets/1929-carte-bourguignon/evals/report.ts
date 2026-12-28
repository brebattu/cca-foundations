// Rapport HTML d'un run d'évaluation : une seule page autonome (aucune ressource
// externe, aucun JavaScript), écrite dans evals/results/<variante>/report.html.
// Il est généré à partir des résultats déjà enregistrés : il ne coûte aucun appel API.

import type { EvalCase } from "./grading";
import {
  type MeanCI,
  type Rate,
  type Result,
  type Stats,
  fmtMeanCI,
  fmtRate,
  fmtUsd,
  isCaseCriterion,
  judgeScore,
  pct,
} from "./stats";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const ratio = (r: Rate) => (r.total === 0 ? 0 : r.passed / r.total);

/** Ligne de barre horizontale de 0 à 100 %, avec l'intervalle de confiance si connu. */
function barRow(label: string, mean: number, valueText: string, half: number | null = null) {
  const lo = half === null ? null : Math.max(0, mean - half);
  const hi = half === null ? null : Math.min(1, mean + half);
  const tooltip = half === null ? valueText : `${valueText} — intervalle à 95 % : ${pct(lo!)} à ${pct(hi!)}`;
  return `<div class="bar-row" title="${esc(`${label} : ${tooltip}`)}">
  <span class="bar-label">${esc(label)}</span>
  <span class="bar-track">
    <span class="bar-fill" style="width:${(mean * 100).toFixed(1)}%"></span>
    ${lo === null ? "" : `<span class="bar-ci" style="left:${(lo * 100).toFixed(1)}%;width:${((hi! - lo) * 100).toFixed(1)}%"></span>`}
  </span>
  <span class="bar-value">${esc(valueText)}</span>
</div>`;
}

const tile = (label: string, value: string, note = "") =>
  `<div class="tile"><div class="tile-label">${esc(label)}</div><div class="tile-value">${esc(value)}</div>${note ? `<div class="tile-note">${esc(note)}</div>` : ""}</div>`;

const status = (pass: boolean) =>
  pass
    ? `<span class="status ok">✓ réussi</span>`
    : `<span class="status ko">✗ échoué</span>`;

function caseDetails(r: Result, evalCase: EvalCase | undefined, nullTest: boolean) {
  const conversation = (evalCase?.messages ?? [])
    .map(
      (m) =>
        `<div class="msg ${m.role}"><span class="msg-role">${m.role === "user" ? "Utilisateur" : "Chatbot"}</span>${esc(m.content)}</div>`,
    )
    .join("");
  const checks = nullTest
    ? ""
    : `<p class="checks">Code : ${Object.entries(r.checks)
        .filter(([, v]) => v != null)
        .map(([k, v]) => `${k} ${v ? "✓" : "✗"}`)
        .join(" · ")} — ${r.words} mots, ${r.latency_s} s, stop_reason = ${esc(String(r.stop_reason))}, outils : ${esc((r.tool_calls ?? []).map((t) => `${t.name}(${JSON.stringify(t.input)})${t.is_error ? " en erreur" : ""}`).join(", ") || "aucun")}</p>`;
  const verdicts = r.verdicts
    .map(
      (v) =>
        `<tr><td>${status(v.pass)}</td><td><b>${esc(v.id)}</b>${isCaseCriterion(v.id) ? "" : " <span class=\"muted\">(commun)</span>"}<br><span class="muted">${esc(v.text)}</span></td><td>${esc(v.reason)}</td></tr>`,
    )
    .join("");
  const allOk = r.verdicts.every((v) => v.pass) && Object.values(r.checks).every((c) => c !== false);
  return `<details>
  <summary><span class="case-id">${esc(r.id)}#${r.rep}${r.null_kind ? ` [${esc(r.null_kind)}]` : ""}</span>
    <span class="muted">${esc(r.tags.join(", "))}</span>
    <span class="case-score">juge ${pct(judgeScore(r))}</span>${nullTest ? "" : status(allOk)}</summary>
  <div class="conversation">${conversation}</div>
  <div class="answer-label">Réponse évaluée</div>
  <div class="answer">${r.answer ? esc(r.answer) : '<span class="muted">(vide)</span>'}</div>
  ${checks}
  <table class="verdicts"><thead><tr><th>Verdict</th><th>Critère</th><th>Raison du juge</th></tr></thead><tbody>${verdicts}</tbody></table>
</details>`;
}

export function renderReport(stats: Stats, results: Result[], cases: EvalCase[]): string {
  const caseById = new Map(cases.map((c) => [c.id, c]));
  const totalUsd =
    stats.cost.model.usd === null || stats.cost.judge.usd === null
      ? null
      : (stats.null_test ? 0 : stats.cost.model.usd) + stats.cost.judge.usd;

  const tiles = stats.null_test
    ? Object.entries(stats.null_by_kind)
        .map(([kind, r]) => tile(`Validé à tort — ${kind}`, pct(ratio(r)), `${r.passed}/${r.total} critères du cas · attendu ≈ 0 %`))
        .join("") + tile("Coût du juge", fmtUsd(stats.cost.judge.usd))
    : [
        tile("Score du juge", fmtMeanCI(stats.global), `moyenne sur ${stats.global.n} réponses, ± = marge à 95 %`),
        tile("Tout réussi", pct(ratio(stats.all_pass)), `${stats.all_pass.passed}/${stats.all_pass.total} réponses sans aucun échec`),
        tile("Réponses complètes", pct(ratio(stats.checks.complete)), "ni coupées ni refusées"),
        tile("Coût du run", fmtUsd(totalUsd), `latence médiane ${stats.latency_median_s ?? "?"} s`),
      ].join("");

  const byTag = Object.entries(stats.by_tag)
    .map(([tag, s]: [string, MeanCI]) => barRow(`${tag} (n=${s.n})`, s.mean, fmtMeanCI(s), s.half))
    .join("");
  const common = Object.entries(stats.common)
    .map(([id, r]) => barRow(id, ratio(r), fmtRate(r)))
    .join("");
  const checks = Object.entries(stats.checks)
    .map(([id, r]) => barRow(id, ratio(r), fmtRate(r)))
    .join("");

  const failures = stats.failures
    .map(
      (f) =>
        `<tr><td class="nowrap">${esc(f.id)}#${f.rep}${f.null_kind ? ` [${esc(f.null_kind)}]` : ""}</td><td>${f.source}</td><td>${esc(f.criterion)}</td><td>${esc(f.detail)}</td></tr>`,
    )
    .join("");

  const sorted = [...results].sort((a, b) => judgeScore(a) - judgeScore(b) || a.id.localeCompare(b.id));

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Éval — ${esc(stats.variant)}</title>
<style>
  :root {
    --page: #f9f9f9; --surface: #ffffff; --ink: #191919; --ink-2: #666666;
    --line: #e5e5e5; --track: #efefef; --series: #257de0; --ci: #0e3d7e;
    --good: #0aac23; --bad: #dc3c3d;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --page: #0b0b0b; --surface: #191919; --ink: #efefef; --ink-2: #9c9c9c;
      --line: #2e2e2e; --track: #383838; --series: #338ced; --ci: #cce3fd;
      --good: #0aac23; --bad: #eb6263;
    }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--page); color: var(--ink); font: 14px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 1000px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  h2 { font-size: 16px; margin: 0 0 12px; }
  .muted, .subtitle, .tile-label, .tile-note { color: var(--ink-2); }
  .subtitle { margin: 0 0 24px; }
  section { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 20px; margin-bottom: 16px; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-bottom: 16px; }
  .tile { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px; }
  .tile-label { font-size: 12px; }
  .tile-value { font-size: 26px; font-weight: 600; margin: 4px 0; font-variant-numeric: tabular-nums; }
  .tile-note { font-size: 12px; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .grid-2 section { margin-bottom: 0; }
  @media (max-width: 760px) { .grid-2 { grid-template-columns: 1fr; } }
  .bar-row { display: grid; grid-template-columns: 150px 1fr 150px; align-items: center; gap: 12px; padding: 6px 0; }
  .bar-row:hover { background: var(--page); }
  .bar-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bar-track { position: relative; height: 12px; background: var(--track); border-radius: 4px; }
  .bar-fill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--series); border-radius: 4px; }
  .bar-ci { position: absolute; top: 50%; height: 2px; margin-top: -1px; background: var(--ci); }
  .bar-ci::before, .bar-ci::after { content: ""; position: absolute; top: -4px; width: 2px; height: 10px; background: var(--ci); }
  .bar-ci::before { left: 0; } .bar-ci::after { right: 0; }
  .bar-value { text-align: right; font-variant-numeric: tabular-nums; color: var(--ink-2); }
  .legend-note { font-size: 12px; color: var(--ink-2); margin: 12px 0 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; vertical-align: top; padding: 8px; border-top: 1px solid var(--line); }
  th { font-size: 12px; color: var(--ink-2); font-weight: 500; border-top: none; }
  .nowrap { white-space: nowrap; }
  .status { white-space: nowrap; font-weight: 500; }
  .status.ok { color: var(--good); } .status.ko { color: var(--bad); }
  details { border-top: 1px solid var(--line); padding: 10px 0; }
  summary { cursor: pointer; display: flex; gap: 12px; align-items: baseline; flex-wrap: wrap; }
  .case-id { font-weight: 600; }
  .case-score { margin-left: auto; font-variant-numeric: tabular-nums; }
  .conversation { margin: 12px 0; display: grid; gap: 8px; }
  .msg { white-space: pre-wrap; padding: 8px 12px; border-radius: 8px; background: var(--page); }
  .msg-role { display: block; font-size: 12px; color: var(--ink-2); }
  .answer-label { font-size: 12px; color: var(--ink-2); }
  .answer { white-space: pre-wrap; padding: 12px; border: 1px solid var(--line); border-radius: 8px; margin: 4px 0 8px; max-height: 420px; overflow: auto; }
  .checks { font-size: 12px; color: var(--ink-2); }
</style>
</head>
<body>
<main>
  <h1>Évaluation du chatbot — ${esc(stats.variant)}${stats.null_test ? " (test du juge)" : ""}</h1>
  <p class="subtitle">${stats.null_test ? "Mauvaises réponses soumises au juge" : `Modèle testé ${esc(stats.model)}`} · juge ${esc(stats.judge_model)} · ${stats.n_results} réponses notées · ${new Date(stats.generated_at).toLocaleString("fr-FR")}</p>

  <div class="tiles">${tiles}</div>

  ${
    stats.null_test
      ? `<section><h2>Comment lire ce test</h2><p>Le juge a reçu des réponses volontairement mauvaises (vide, « Je ne sais pas. », hors sujet). Il doit recaler les critères propres à chaque cas : un taux proche de 0 % montre qu'il n'est pas complaisant. Les critères communs (langue, exactitude…) peuvent passer légitimement : une réponse vide ne contient aucune erreur. Les critères du cas validés à tort sont listés plus bas, à lire un par un.</p></section>`
      : `<section>
    <h2>Score du juge par catégorie</h2>
    ${byTag}
    <p class="legend-note">Barre = part moyenne des critères respectés. Trait foncé = intervalle de confiance à 95 % : la vraie valeur est probablement dans cette zone. Plus n est petit, plus le trait est long.</p>
  </section>`
  }

  <div class="grid-2">
    <section><h2>Critères communs</h2>${common}</section>
    ${stats.null_test ? "" : `<section><h2>Vérifications par code</h2>${checks}</section>`}
  </div>

  <section style="margin-top:16px">
    <h2>${stats.null_test ? "Critères du cas validés à tort" : "Échecs"} (${stats.failures.length})</h2>
    ${
      stats.failures.length
        ? `<table><thead><tr><th>Cas</th><th>Source</th><th>Critère</th><th>Détail</th></tr></thead><tbody>${failures}</tbody></table>`
        : `<p class="muted">Aucun.</p>`
    }
  </section>

  <section>
    <h2>Détail par réponse</h2>
    <p class="muted">Triées du plus faible au meilleur score. Cliquer pour voir la conversation, la réponse et les verdicts.</p>
    ${sorted.map((r) => caseDetails(r, caseById.get(r.id), stats.null_test)).join("")}
  </section>

  <p class="muted">Tokens — modèle testé : ${stats.cost.model.input_tokens} en entrée hors cache, ${stats.cost.model.cache_creation_input_tokens} écrits dans le cache, ${stats.cost.model.cache_read_input_tokens} relus depuis le cache, ${stats.cost.model.output_tokens} en sortie (${fmtUsd(stats.null_test ? 0 : stats.cost.model.usd)}) · juge : ${stats.cost.judge.input_tokens} / ${stats.cost.judge.output_tokens} (${fmtUsd(stats.cost.judge.usd)}). Coûts estimés à partir des prix publics.</p>
</main>
</body>
</html>
`;
}
