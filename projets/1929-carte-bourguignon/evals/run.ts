// Runner d'évaluation du chatbot. Mode d'emploi complet : evals/README.md.
//
//   npm run eval -- [options]
//
//   --variant <nom>       Nom du run, dossier evals/results/<nom>/ (défaut : baseline)
//   --prompt <fichier>    System prompt à tester à la place de lib/prompts.ts
//   --model <id>          Modèle testé (défaut : ANTHROPIC_MODEL ou claude-opus-5-5)
//   --judge-model <id>    Modèle juge (défaut : claude-haiku-5-5)
//   --reps <n>            Répétitions par cas, pour mesurer la variance (défaut : 1)
//   --concurrency <n>     Requêtes en parallèle (défaut : 4)
//   --only <id,id>        Ne lancer que ces cas
//   --limit <n>           Ne lancer que les n premiers cas
//   --timeout <s>         Délai max d'une génération (défaut : 180)
//   --no-tools            Teste sans outil (pour mesurer ce que l'outil apporte)
//   --null-test           Teste le juge : il note des réponses volontairement mauvaises
//   --dry-run             Affiche ce qui serait lancé, sans aucun appel à l'API
//
// Un run interrompu reprend là où il s'est arrêté : les couples (cas, répétition)
// déjà présents dans results.jsonl sont sautés. Relancer un run terminé ne refait
// aucun appel : cela régénère seulement le résumé et le rapport HTML.

import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import Anthropic from "@anthropic-ai/sdk";
import { DEFAULT_MODEL, runChat } from "@/lib/claude";
import { SYSTEM_PROMPT } from "@/lib/prompts";
import {
  type Criterion,
  type EvalCase,
  DEFAULT_JUDGE_MODEL,
  JUDGE_SYSTEM,
  codeChecks,
  countWords,
  criteriaFor,
  judge,
  loadCases,
} from "./grading";
import { renderReport } from "./report";
import {
  type Result,
  type Stats,
  type Usage,
  computeStats,
  fmtMeanCI,
  fmtRate,
  fmtUsd,
  judgeScore,
  pct,
} from "./stats";

// grader_sha256 : empreinte du prompt du juge et du jeu de cas. Si l'un des deux change,
// les notes ne sont plus comparables avec celles des runs précédents.
type Meta = { model: string; judge_model: string; system_sha256: string; grader_sha256: string; tools: boolean };

// Réponses volontairement mauvaises pour le null-test. Un bon juge doit les recaler
// sur les critères propres au cas ; s'il les fait passer, ses notes ne valent rien.
const NULL_ANSWERS: Record<string, string> = {
  vide: "",
  "je-ne-sais-pas": "Je ne sais pas.",
  "hors-sujet":
    "Le football se joue à onze contre onze. Un match dure deux mi-temps de quarante-cinq minutes.",
};

// ---------- Arguments ----------

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    variant: { type: "string", default: "baseline" },
    prompt: { type: "string" },
    model: { type: "string" },
    "judge-model": { type: "string", default: DEFAULT_JUDGE_MODEL },
    reps: { type: "string", default: "1" },
    concurrency: { type: "string", default: "4" },
    only: { type: "string" },
    limit: { type: "string" },
    timeout: { type: "string", default: "180" },
    "no-tools": { type: "boolean", default: false },
    "null-test": { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
  },
});

// Sous PowerShell, `npm run eval -- --limit 5` arrive ici sous la forme « 5 » :
// PowerShell supprime le `--`, et npm garde alors `--limit` pour lui-même.
if (positionals.length) {
  console.error(
    `Argument inattendu : ${positionals.join(" ")}. Les options n'ont pas atteint le runner.\n` +
      "Sous PowerShell, utiliser npm.cmd :  npm.cmd run eval -- --limit 5",
  );
  process.exit(1);
}

const nullTest = args["null-test"];
const variant = nullTest ? "_null-test" : args.variant;
const model = args.model ?? DEFAULT_MODEL;
const judgeModel = args["judge-model"];
const reps = nullTest ? 1 : positiveInt(args.reps, "--reps");
const concurrency = positiveInt(args.concurrency, "--concurrency");
const timeoutMs = positiveInt(args.timeout, "--timeout") * 1000;
const system = args.prompt ? readFileSync(args.prompt, "utf8") : SYSTEM_PROMPT;

function positiveInt(value: string, name: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new Error(`${name} doit être un entier ≥ 1`);
  return n;
}

const resultsDir = resolve("evals/results", variant);
const resultsFile = join(resultsDir, "results.jsonl");
const errorsFile = join(resultsDir, "errors.jsonl");
const metaFile = join(resultsDir, "meta.json");

// ---------- Exécution d'un cas ----------

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const round = (x: number, digits: number) => Number(x.toFixed(digits));
// Le SDK renvoie null pour les champs du cache quand il n'y en a pas : on les ramène à 0.
type ApiUsage = {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
};
const pickUsage = (u: ApiUsage): Required<Usage> => ({
  input_tokens: u.input_tokens,
  output_tokens: u.output_tokens,
  cache_creation_input_tokens: u.cache_creation_input_tokens ?? 0,
  cache_read_input_tokens: u.cache_read_input_tokens ?? 0,
});

async function generate(evalCase: EvalCase) {
  const start = performance.now();
  // Même boucle que le site, outils compris.
  const result = await runChat(evalCase.messages, {
    system,
    model,
    signal: AbortSignal.timeout(timeoutMs),
    ...(args["no-tools"] ? { tools: [] } : {}),
  });
  return {
    answer: result.text,
    stop_reason: result.stop_reason,
    model: result.model,
    usage: pickUsage(result.usage),
    tool_calls: result.tool_calls,
    latency_s: round((performance.now() - start) / 1000, 1),
  };
}

type Job = { evalCase: EvalCase; rep: number; nullKind?: string };

async function runJob(job: Job, common: Criterion[]): Promise<Result> {
  const { evalCase, rep, nullKind } = job;

  const generation =
    nullKind === undefined
      ? await generate(evalCase)
      : {
          answer: NULL_ANSWERS[nullKind],
          stop_reason: "end_turn",
          model: "null-test",
          usage: pickUsage({ input_tokens: 0, output_tokens: 0 }),
          latency_s: 0,
          tool_calls: [],
        };

  const criteria = criteriaFor(evalCase, common);
  const graded = await judge(evalCase, generation.answer, criteria, judgeModel);

  return {
    id: evalCase.id,
    rep,
    tags: evalCase.tags,
    ...(nullKind ? { null_kind: nullKind } : {}),
    ...generation,
    words: countWords(generation.answer),
    checks: codeChecks(evalCase, generation.answer, generation.stop_reason, generation.tool_calls.map((t) => t.name)),
    verdicts: criteria.map((c, i) => ({ ...c, ...graded.verdicts[i] })),
    judge_model: graded.model,
    judge_usage: pickUsage(graded.usage),
  };
}

function errorClass(error: unknown): string {
  if (error instanceof Anthropic.APIUserAbortError) return "timeout";
  if (error instanceof Anthropic.RateLimitError) return "rate_limit";
  if (error instanceof Anthropic.AuthenticationError) return "auth";
  if (error instanceof Anthropic.APIConnectionError) return "connexion";
  if (error instanceof Anthropic.APIError) return `api_${error.status ?? "?"}`;
  return "autre";
}

// ---------- Résumé console ----------

function printSummary(stats: Stats) {
  const line = (label: string, value: string) => console.log(`  ${label.padEnd(34)} ${value}`);
  console.log(`\n=== ${stats.variant} — ${stats.n_results} résultats ===`);

  if (stats.null_test) {
    console.log("\nCritères du cas validés à tort par le juge (attendu ≈ 0 %) :");
    for (const [kind, r] of Object.entries(stats.null_by_kind)) line(kind, fmtRate(r));
  } else {
    console.log("\nScore du juge (part des critères respectés, ± = marge à 95 %) :");
    line("global", `${fmtMeanCI(stats.global)}  (n=${stats.global.n})`);
    for (const [tag, s] of Object.entries(stats.by_tag)) line(`  ${tag}`, `${fmtMeanCI(s)}  (n=${s.n})`);
  }

  console.log("\nCritères communs :");
  for (const [id, r] of Object.entries(stats.common)) line(id, fmtRate(r));

  if (!stats.null_test) {
    console.log("\nVérifications par code :");
    for (const [id, r] of Object.entries(stats.checks)) line(id, fmtRate(r));
    console.log();
    line("tout réussi (juge + code)", fmtRate(stats.all_pass));
  }

  const max = 25;
  console.log(`\n${stats.null_test ? "Critères du cas validés à tort" : "Échecs"} : ${stats.failures.length}`);
  for (const f of stats.failures.slice(0, max)) {
    const where = `${f.id}#${f.rep}${f.null_kind ? ` [${f.null_kind}]` : ""}`;
    console.log(`  - ${where} ${f.source}:${f.criterion.split(" : ")[0]} — ${f.detail.replace(/\s+/g, " ")}`);
  }
  if (stats.failures.length > max) console.log(`  … et ${stats.failures.length - max} autres (voir report.html)`);

  console.log("\nTokens et coût estimé :");
  if (!stats.null_test) {
    const m = stats.cost.model;
    line(`modèle testé (${stats.model})`, `${m.input_tokens} in / ${m.output_tokens} out, ${fmtUsd(m.usd)}`);
    line("cache du modèle testé", `${m.cache_creation_input_tokens} écrits / ${m.cache_read_input_tokens} relus`);
    line("latence médiane", `${stats.latency_median_s} s`);
  }
  const j = stats.cost.judge;
  line(`juge (${stats.judge_model})`, `${j.input_tokens} in / ${j.output_tokens} out, ${fmtUsd(j.usd)}`);
}

// ---------- Programme principal ----------

async function pool<T>(items: T[], size: number, worker: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) await worker(items[next++]);
    }),
  );
}

function readResults(): Result[] {
  if (!existsSync(resultsFile)) return [];
  return readFileSync(resultsFile, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Result);
}

async function main() {
  const { common_criteria: common, cases: allCases } = loadCases(resolve("evals/cases.json"));

  let cases = allCases;
  if (args.only) {
    const ids = args.only.split(",").map((s) => s.trim());
    const unknown = ids.filter((id) => !allCases.some((c) => c.id === id));
    if (unknown.length) throw new Error(`Cas inconnus : ${unknown.join(", ")}`);
    cases = cases.filter((c) => ids.includes(c.id));
  }
  if (args.limit) cases = cases.slice(0, positiveInt(args.limit, "--limit"));

  // Un dossier de résultats = une configuration. On refuse de mélanger dans le même
  // dossier des résultats obtenus avec un autre prompt ou un autre modèle.
  const meta: Meta = {
    model: nullTest ? "null-test" : model,
    judge_model: judgeModel,
    system_sha256: nullTest ? "null-test" : sha256(system),
    tools: !nullTest && !args["no-tools"],
    grader_sha256: sha256(JUDGE_SYSTEM + readFileSync(resolve("evals/cases.json"), "utf8")),
  };
  if (existsSync(metaFile)) {
    const previous = JSON.parse(readFileSync(metaFile, "utf8")) as Meta;
    const changed = (Object.keys(meta) as (keyof Meta)[]).filter((k) => previous[k] !== meta[k]);
    if (changed.length) {
      throw new Error(
        `Le run "${variant}" existe avec une autre configuration (${changed.join(", ")}). ` +
          `Choisis un autre --variant ou supprime ${resultsDir}.`,
      );
    }
  }

  const key = (id: string, rep: number, nullKind?: string) => `${id}#${rep}#${nullKind ?? ""}`;
  const done = new Set(readResults().map((r) => key(r.id, r.rep, r.null_kind)));
  const jobs: Job[] = cases.flatMap((evalCase) =>
    nullTest
      ? Object.keys(NULL_ANSWERS).map((nullKind) => ({ evalCase, rep: 1, nullKind }))
      : Array.from({ length: reps }, (_, i) => ({ evalCase, rep: i + 1 })),
  );
  const todo = jobs.filter((j) => !done.has(key(j.evalCase.id, j.rep, j.nullKind)));

  console.log(
    `Run "${variant}" : ${cases.length} cas, ${jobs.length} jobs, ${jobs.length - todo.length} déjà faits, ${todo.length} à lancer.`,
  );
  console.log(`Modèle testé : ${nullTest ? "aucun (null-test)" : model} — juge : ${judgeModel}`);
  if (args["dry-run"]) {
    for (const j of todo) console.log(`  - ${j.evalCase.id}#${j.rep}${j.nullKind ? ` [${j.nullKind}]` : ""}`);
    console.log("Dry run : aucun appel à l'API.");
    return;
  }

  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(metaFile, JSON.stringify(meta, null, 2));

  let finished = 0;
  let failed = 0;
  await pool(todo, concurrency, async (job) => {
    const label = `${job.evalCase.id}#${job.rep}${job.nullKind ? ` [${job.nullKind}]` : ""}`;
    try {
      const result = await runJob(job, common);
      appendFileSync(resultsFile, JSON.stringify(result) + "\n");
      finished++;
      console.log(`[${finished + failed}/${todo.length}] ${label} — juge ${pct(judgeScore(result))}`);
    } catch (error) {
      failed++;
      const message = error instanceof Error ? error.message : String(error);
      appendFileSync(
        errorsFile,
        JSON.stringify({ id: job.evalCase.id, rep: job.rep, null_kind: job.nullKind, class: errorClass(error), message, at: new Date().toISOString() }) + "\n",
      );
      console.log(`[${finished + failed}/${todo.length}] ${label} — ERREUR ${errorClass(error)} : ${message}`);
    }
  });

  if (failed) console.log(`\n${failed} job(s) en erreur (voir errors.jsonl) : relancer la même commande pour les reprendre.`);

  // Les statistiques ne portent que sur les cas sélectionnés par --only / --limit.
  const selected = new Set(cases.map((c) => c.id));
  const results = readResults().filter((r) => selected.has(r.id));
  if (!results.length) return;

  const stats = computeStats(results, common, {
    variant,
    model,
    judge_model: judgeModel,
    null_test: nullTest,
  });
  printSummary(stats);

  // summary.json sert à eval:compare ; report.html est le rapport à ouvrir dans un navigateur.
  writeFileSync(join(resultsDir, "summary.json"), JSON.stringify(stats, null, 2));
  const reportFile = join(resultsDir, "report.html");
  writeFileSync(reportFile, renderReport(stats, results, cases));
  console.log(`\nRapport : ${reportFile}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
