// Compare deux runs d'évaluation à partir de leur summary.json.
//
//   npm run eval:compare -- baseline prompt-v2
//
// Chaque score est une moyenne mesurée sur un petit nombre de réponses : il contient
// du hasard. La marge (±) dit de combien il pourrait bouger si on relançait le run.
// On ne conclut qu'un run est meilleur que si l'écart dépasse ce hasard, c'est-à-dire
// si les deux intervalles [score - marge, score + marge] ne se chevauchent pas.
// Ce test est volontairement prudent : il peut rater une petite amélioration réelle,
// mais il évite de croire à une amélioration qui n'est que du bruit.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type MeanCI, type Stats, fmtMeanCI, pct } from "./stats";

const [a, b] = process.argv.slice(2);
if (!a || !b) {
  console.error("Usage : npm run eval:compare -- <variante A> <variante B>");
  process.exit(1);
}

const load = (variant: string) =>
  JSON.parse(readFileSync(resolve("evals/results", variant, "summary.json"), "utf8")) as Stats;

const A = load(a);
const B = load(b);

function verdict(x?: MeanCI, y?: MeanCI): string {
  if (!x || !y) return "absent d'un des runs";
  const diff = y.mean - x.mean;
  const sign = diff >= 0 ? "+" : "";
  if (x.half === null || y.half === null) return `${sign}${pct(diff)}, pas de marge (n < 2)`;
  if (Math.abs(diff) <= x.half + y.half) return `${sign}${pct(diff)}, dans le bruit`;
  return `${sign}${pct(diff)}, ${diff > 0 ? "B meilleur" : "A meilleur"}`;
}

const cell = (s?: MeanCI) => (s ? fmtMeanCI(s) : "—").padEnd(20);
const row = (label: string, x?: MeanCI, y?: MeanCI) =>
  console.log(`${label.padEnd(14)} ${cell(x)} ${cell(y)} ${verdict(x, y)}`);

console.log(`A = ${A.variant} (${A.model})`);
console.log(`B = ${B.variant} (${B.model})\n`);
console.log(`${"".padEnd(14)} ${"A".padEnd(20)} ${"B".padEnd(20)} écart B - A`);
row("global", A.global, B.global);
for (const tag of [...new Set([...Object.keys(A.by_tag), ...Object.keys(B.by_tag)])]) {
  row(tag, A.by_tag[tag], B.by_tag[tag]);
}
console.log(
  "\n« dans le bruit » : l'écart est plus petit que la marge d'erreur, on ne peut pas conclure." +
    "\nPour réduire la marge : plus de répétitions (--reps 3) ou plus de cas.",
);
