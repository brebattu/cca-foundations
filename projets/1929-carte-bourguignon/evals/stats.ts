// Calcul des statistiques d'un run, à partir des lignes de results.jsonl.
// Utilisé par le résumé console (run.ts), le rapport HTML (report.ts)
// et la comparaison de deux runs (compare.ts, via summary.json).

import type { CodeChecks, Criterion } from "./grading";

/** Champs du cache absents des résultats d'avant le prompt caching : ils comptent alors pour 0. */
export type Usage = {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
};

export type Verdict = Criterion & { reason: string; pass: boolean };

/** Une ligne de results.jsonl : un cas, une répétition, une réponse notée. */
export type Result = {
  id: string;
  rep: number;
  tags: string[];
  /** Pour le null-test : le type de mauvaise réponse soumise au juge. */
  null_kind?: string;
  answer: string;
  stop_reason: string | null;
  model: string;
  usage: Usage;
  latency_s: number;
  /** Outils appelés pendant la génération (absent dans les résultats d'avant l'étape 6). */
  tool_calls?: { name: string; input: unknown; is_error: boolean }[];
  words: number;
  checks: CodeChecks;
  verdicts: Verdict[];
  judge_model: string;
  judge_usage: Usage;
};

/** Moyenne et demi-largeur de l'intervalle de confiance à 95 % (null si n < 2). */
export type MeanCI = { n: number; mean: number; half: number | null };

/** Nombre de réussites sur un total. */
export type Rate = { passed: number; total: number };

export type Failure = {
  id: string;
  rep: number;
  null_kind?: string;
  /** "code" : vérification par code ; "juge" : critère noté par le modèle juge. */
  source: "code" | "juge";
  criterion: string;
  detail: string;
};

export type Stats = {
  variant: string;
  model: string;
  judge_model: string;
  null_test: boolean;
  generated_at: string;
  n_results: number;
  /** Part moyenne des critères du juge respectés par réponse. */
  global: MeanCI;
  by_tag: Record<string, MeanCI>;
  common: Record<string, Rate>;
  checks: { complete: Rate; length: Rate; recipe_format: Rate; tool_use: Rate };
  /** Réponses qui réussissent tous les critères du juge et toutes les vérifications par code. */
  all_pass: Rate;
  /** Null-test : critères propres au cas validés, par type de mauvaise réponse (attendu ≈ 0). */
  null_by_kind: Record<string, Rate>;
  /** Échecs (run normal) ou critères validés à tort (null-test). */
  failures: Failure[];
  cost: {
    model: Required<Usage> & { usd: number | null };
    judge: Required<Usage> & { usd: number | null };
  };
  latency_median_s: number | null;
};

// Prix en dollars par million de tokens, pour estimer le coût d'un run (page Pricing de la
// doc Anthropic, lue le 27/12/2026). cache_write : écriture 5 minutes (1,25 × l'entrée) ;
// cache_read : lecture (0,05 × l'entrée sur Opus et Sonnet 5.5, 0,1 × sur Haiku 5.5).
// Haiku 5.5 : tarif des prompts de 100 000 tokens au plus.
const PRICES: Record<string, { input: number; cache_write: number; cache_read: number; output: number }> = {
  "claude-opus-5-5": { input: 4, cache_write: 5, cache_read: 0.2, output: 20 },
  "claude-sonnet-5-5": { input: 2, cache_write: 2.5, cache_read: 0.1, output: 10 },
  "claude-haiku-5-5": { input: 0.1, cache_write: 0.125, cache_read: 0.01, output: 0.5 },
};

export function meanCI(xs: number[]): MeanCI {
  const n = xs.length;
  if (n === 0) return { n, mean: 0, half: null };
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  if (n < 2) return { n, mean, half: null };
  const variance = xs.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1);
  // Approximation normale : moyenne ± 1,96 × écart-type / √n.
  return { n, mean, half: (1.96 * Math.sqrt(variance)) / Math.sqrt(n) };
}

/** Part des critères du juge respectés pour un résultat (0 à 1). */
export const judgeScore = (r: Result) =>
  r.verdicts.filter((v) => v.pass).length / r.verdicts.length;

/** Les critères propres au cas ont des id c1, c2… ; les autres sont les critères communs. */
export const isCaseCriterion = (id: string) => /^c\d+$/.test(id);

const toRate = (flags: boolean[]): Rate => ({
  passed: flags.filter(Boolean).length,
  total: flags.length,
});

function sumUsage(usages: Usage[]): Required<Usage> {
  return usages.reduce<Required<Usage>>(
    (a, u) => ({
      input_tokens: a.input_tokens + u.input_tokens,
      output_tokens: a.output_tokens + u.output_tokens,
      cache_creation_input_tokens: a.cache_creation_input_tokens + (u.cache_creation_input_tokens ?? 0),
      cache_read_input_tokens: a.cache_read_input_tokens + (u.cache_read_input_tokens ?? 0),
    }),
    { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
  );
}

function withCost(modelId: string, usage: Required<Usage>) {
  const price = PRICES[modelId];
  const usd = price
    ? (usage.input_tokens * price.input +
        usage.cache_creation_input_tokens * price.cache_write +
        usage.cache_read_input_tokens * price.cache_read +
        usage.output_tokens * price.output) /
      1e6
    : null;
  return { ...usage, usd };
}

export function computeStats(
  results: Result[],
  common: Criterion[],
  run: { variant: string; model: string; judge_model: string; null_test: boolean },
): Stats {
  const tags = [...new Set(results.map((r) => r.tags[0]))];
  const verdictsFor = (id: string) =>
    results.flatMap((r) => r.verdicts.filter((v) => v.id === id).map((v) => v.pass));

  const failures: Failure[] = run.null_test
    ? results.flatMap((r) =>
        r.verdicts
          .filter((v) => v.pass && isCaseCriterion(v.id))
          .map((v) => ({
            id: r.id,
            rep: r.rep,
            null_kind: r.null_kind,
            source: "juge" as const,
            criterion: `${v.id} : ${v.text}`,
            detail: v.reason,
          })),
      )
    : results.flatMap((r) => [
        ...Object.entries(r.checks)
          .filter(([, ok]) => ok === false)
          .map(([name]) => ({
            id: r.id,
            rep: r.rep,
            source: "code" as const,
            criterion: name,
            detail:
              name === "length"
                ? `${r.words} mots`
                : name === "complete"
                  ? `stop_reason = ${r.stop_reason}`
                  : name === "tool_use"
                    ? `outils appelés : ${(r.tool_calls ?? []).map((t) => t.name).join(", ") || "aucun"}`
                    : "liste d'ingrédients ou étapes numérotées absentes",
          })),
        ...r.verdicts
          .filter((v) => !v.pass)
          .map((v) => ({
            id: r.id,
            rep: r.rep,
            source: "juge" as const,
            criterion: `${v.id} : ${v.text}`,
            detail: v.reason,
          })),
      ]);

  const latencies = results.map((r) => r.latency_s).sort((a, b) => a - b);

  return {
    ...run,
    generated_at: new Date().toISOString(),
    n_results: results.length,
    global: meanCI(results.map(judgeScore)),
    by_tag: Object.fromEntries(
      tags.map((tag) => [tag, meanCI(results.filter((r) => r.tags[0] === tag).map(judgeScore))]),
    ),
    common: Object.fromEntries(common.map((c) => [c.id, toRate(verdictsFor(c.id))])),
    checks: {
      complete: toRate(results.map((r) => r.checks.complete)),
      length: toRate(results.map((r) => r.checks.length)),
      recipe_format: toRate(
        results.flatMap((r) => (r.checks.recipe_format === null ? [] : [r.checks.recipe_format])),
      ),
      tool_use: toRate(
        results.flatMap((r) => (r.checks.tool_use == null ? [] : [r.checks.tool_use])),
      ),
    },
    all_pass: toRate(
      results.map(
        (r) =>
          r.verdicts.every((v) => v.pass) &&
          Object.values(r.checks).every((check) => check !== false),
      ),
    ),
    null_by_kind: run.null_test
      ? Object.fromEntries(
          [...new Set(results.map((r) => r.null_kind ?? ""))].map((kind) => [
            kind,
            toRate(
              results
                .filter((r) => r.null_kind === kind)
                .flatMap((r) => r.verdicts.filter((v) => isCaseCriterion(v.id)).map((v) => v.pass)),
            ),
          ]),
        )
      : {},
    failures,
    cost: {
      model: withCost(run.model, sumUsage(results.map((r) => r.usage))),
      judge: withCost(run.judge_model, sumUsage(results.map((r) => r.judge_usage))),
    },
    latency_median_s:
      run.null_test || latencies.length === 0 ? null : latencies[Math.floor(latencies.length / 2)],
  };
}

// ---------- Mise en forme partagée ----------

export const pct = (x: number) => `${(x * 100).toFixed(1)} %`;

export const fmtMeanCI = (s: MeanCI) =>
  `${pct(s.mean)}${s.half === null ? "" : ` ± ${pct(s.half)}`}`;

export const fmtRate = (r: Rate) =>
  r.total === 0 ? "n/a" : `${pct(r.passed / r.total)} (${r.passed}/${r.total})`;

export const fmtUsd = (usd: number | null) => (usd === null ? "prix inconnu" : `≈ $${usd.toFixed(4)}`);
