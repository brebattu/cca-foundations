# Évaluation du prompt

Ce dossier mesure la qualité des réponses du chatbot, pour savoir si une modification du system prompt (ou du modèle) améliore les choses ou les dégrade. Sans éval, on juge « à l'œil » sur deux ou trois questions : c'est trompeur.

## Le principe en une image

```mermaid
flowchart LR
  C[cases.json<br/>27 questions + critères] --> R[run.ts]
  R -->|même code que le site| M[Modèle testé<br/>Opus 5.5]
  M -->|réponse| G[Correction]
  G --> K[Par code<br/>gratuit, déterministe]
  G --> J[Par modèle juge<br/>Haiku 5.5]
  K --> S[Résultats + statistiques]
  J --> S
  S --> H[report.html]
  S --> T[summary.json] --> X[compare.ts]
```

1. **Le jeu de cas** (`cases.json`) : des questions représentatives, chacune avec ce qu'une bonne réponse doit contenir.
2. **Le runner** (`run.ts`) envoie chaque question au chatbot, avec exactement le code du site (`lib/claude.ts`).
3. **La correction** (`grading.ts`) note chaque réponse de deux façons :
   - **par code**, pour ce qui se mesure mécaniquement ;
   - **par un modèle juge**, pour ce qui demande du jugement.
4. **Les statistiques** (`stats.ts`) résument le run, et **le rapport** (`report.ts`) les met en page.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `cases.json` | Le jeu de cas. On ne le modifie pas entre deux runs que l'on compare. |
| `grading.ts` | Vérifications par code et modèle juge. |
| `run.ts` | Lance les cas, enregistre, affiche le résumé, écrit le rapport. |
| `stats.ts` | Calcul des scores, marges, coûts. |
| `report.ts` | Génère le rapport HTML. |
| `compare.ts` | Compare deux runs. |
| `results/<variante>/` | Sortie d'un run (ignorée par git), voir plus bas. |

## Le jeu de cas (`cases.json`)

```json
{
  "id": "recette-boeuf-bourguignon",
  "tags": ["recette"],
  "max_words": 700,
  "messages": [{ "role": "user", "content": "Donne-moi la recette du bœuf bourguignon" }],
  "criteria": [
    "Donne la liste des ingrédients avec des quantités.",
    "Donne des étapes numérotées.",
    "Inclut un vin rouge (idéalement de Bourgogne) et une cuisson longue et mijotée (au moins 2 heures)."
  ]
}
```

- `id` : nom stable du cas, pour le retrouver d'un run à l'autre.
- `tags` : catégories. La première (`tags[0]`) sert au score par catégorie.
- `messages` : la conversation envoyée au chatbot, au format de l'API. Plusieurs messages = cas multi-tours.
- `criteria` : ce que le juge vérifie pour ce cas (ils deviennent `c1`, `c2`…).
- `max_words` : longueur maximale tolérée (300 par défaut).
- `expect_tool` : `true` si l'outil `plats_par_region` doit être appelé, `false` s'il ne doit pas l'être. Absent : non vérifié.
- `common_criteria` (en tête du fichier) : critères vérifiés sur **tous** les cas : pertinence, exactitude, ton, langue.

Ce format est propre au projet ; il n'existe pas de standard. Tous les outils d'éval ont la même idée : une entrée, ce qu'on attend, des étiquettes. On utilise des **critères** plutôt qu'une réponse de référence, parce qu'une question de cuisine a mille bonnes réponses.

Catégories : `terroir`, `recette`, `moderne`, `provinces`, `hors-sujet`, `piege` (questions qui poussent à inventer), `langue`, `multi` (multi-tours), `format`.

## La correction

**Par code** (gratuit, toujours le même résultat) :

| Vérification | Réussie si |
|---|---|
| `complete` | La réponse s'est terminée normalement (`stop_reason = end_turn`) : ni coupée, ni refusée. |
| `length` | Nombre de mots ≤ `max_words`. |
| `recipe_format` | Pour les recettes seulement : une liste à puces (ingrédients) et des étapes numérotées. |
| `tool_use` | Pour les cas avec `expect_tool` : l'outil a été appelé quand il le fallait, et pas sinon. |

**Par modèle juge** (Haiku 5.5, quelques dixièmes de centime par réponse) : il lit la conversation, la réponse et les critères. Pour chaque critère, il écrit une raison puis rend un verdict réussi / échoué. Sa sortie est imposée par les sorties structurées : le JSON est toujours valide.

Pourquoi un juge différent du modèle testé : un modèle a tendance à trouver bonnes ses propres réponses. Et Haiku coûte environ 40 fois moins cher qu'Opus.

## Lancer une éval

Il faut une clé dans `.env.local` (`ANTHROPIC_API_KEY=...`), lue automatiquement.

```bash
npm run eval -- --dry-run          # liste ce qui serait lancé, aucun appel
npm run eval -- --null-test        # vérifie le juge (à faire en premier)
npm run eval -- --limit 5          # essai sur les 5 premiers cas
npm run eval                       # run complet, nommé "baseline"
```

Le `--` sépare les options de npm de celles du runner : tout ce qui suit est passé à `run.ts`.

**Sous PowerShell**, écrire `npm.cmd` au lieu de `npm` (par exemple `npm.cmd run eval -- --limit 5`). Avec `npm`, PowerShell supprime le `--` et les options n'arrivent pas au runner ; il s'arrête alors sur « Argument inattendu ».

### Les options

| Option | Défaut | À quoi ça sert |
|---|---|---|
| `--variant <nom>` | `baseline` | Donne un nom au run. Les résultats vont dans `results/<nom>/`. Un nom = une configuration (prompt + modèle + juge). |
| `--prompt <fichier>` | `lib/prompts.ts` | Teste un autre system prompt, écrit dans un fichier texte, **sans toucher au site**. |
| `--model <id>` | `claude-opus-5-5` | Teste un autre modèle, par exemple `claude-haiku-5-5` pour voir si un modèle moins cher suffit. |
| `--judge-model <id>` | `claude-haiku-5-5` | Change de juge. Rarement utile. |
| `--reps <n>` | `1` | Pose chaque question n fois. Le modèle ne répond pas deux fois pareil : répéter mesure cette variabilité et réduit la marge d'erreur. Multiplie le coût par n. |
| `--concurrency <n>` | `4` | Nombre de questions envoyées en même temps. Plus haut = plus rapide, mais risque d'erreurs `rate_limit`. |
| `--only <id,id>` | tous | Ne lance que ces cas. Pratique pour retester un cas qui a échoué. |
| `--limit <n>` | tous | Ne lance que les n premiers cas. Pour un essai pas cher. |
| `--timeout <s>` | `180` | Abandonne une génération trop longue (comptée en erreur `timeout`). |
| `--no-tools` | non | Teste sans l'outil `plats_par_region`, pour mesurer ce qu'il apporte. |
| `--null-test` | non | Teste le juge au lieu du chatbot (voir plus bas). |
| `--dry-run` | non | Affiche la liste des jobs sans rien appeler. Gratuit. |

### Reprise et relance

Chaque réponse notée est enregistrée dès qu'elle arrive. Si le run s'arrête (erreur réseau, Ctrl+C), relancer **la même commande** reprend où il s'est arrêté. Relancer un run terminé ne refait aucun appel : cela régénère seulement le résumé et le rapport.

Si on relance une variante existante avec un autre prompt ou un autre modèle, le runner refuse, pour ne pas mélanger des résultats incomparables. Il faut alors choisir un autre `--variant`.

## Ce que produit un run

Dans `results/<variante>/` :

| Fichier | Contenu |
|---|---|
| `report.html` | **Le rapport à ouvrir dans un navigateur** (une seule page, sans dépendance). |
| `results.jsonl` | Une ligne par réponse : question, réponse complète, vérifications, verdicts du juge, tokens, latence. |
| `errors.jsonl` | Les appels qui ont échoué, avec leur type (`timeout`, `rate_limit`, `auth`…). |
| `summary.json` | Les statistiques, utilisées par `eval:compare`. |
| `meta.json` | La configuration du run (modèle, juge, empreinte du prompt). |

Le rapport HTML ne coûte rien : il est calculé à partir des résultats déjà enregistrés, sans aucun appel à l'API.

## Lire les résultats

**Score du juge** : pour chaque réponse, la part des critères respectés (3 sur 4 = 75 %), puis la moyenne sur toutes les réponses. C'est le chiffre principal.

**La marge (± …)** : le score est mesuré sur peu de réponses, il contient du hasard. Si on relançait exactement le même run, on n'obtiendrait pas exactement le même chiffre. `88 % ± 9 %` veut dire : la vraie valeur est très probablement entre 79 % et 97 % (intervalle de confiance à 95 %). Plus il y a de réponses, plus la marge est petite. Dans le rapport, c'est le petit trait foncé sur chaque barre.

**Tout réussi** : la part des réponses sans aucun échec, ni au juge ni au code. Plus sévère que le score.

**Score par catégorie** : montre *où* le chatbot est faible (par exemple bon en terroir, mauvais sur les pièges).

**Échecs** : chaque critère raté, avec la raison du juge. C'est la partie la plus utile : on lit pourquoi, on corrige le prompt.

## Tester le juge (`--null-test`)

Un juge trop gentil donne de bonnes notes à tout, et le score ne veut plus rien dire. Le null-test lui soumet, pour chaque cas, trois réponses volontairement mauvaises : une réponse vide, « Je ne sais pas. », et un texte sur le football.

- Sur les critères propres au cas (`c1`, `c2`…), le juge doit tout recaler : on attend un taux proche de 0 %.
- Les critères communs peuvent passer légitimement : « Je ne sais pas. » est bien en français et ne contient pas d'erreur.
- Chaque critère validé à tort est listé : si on en trouve, on rend le critère plus précis ou le juge plus strict.

Coût : environ 81 appels à Haiku, quelques centimes. Le null-test ne garantit pas que le juge est juste, seulement qu'il n'est pas complaisant. Il faut aussi relire à la main quelques verdicts sur de vraies réponses.

## Comparer deux versions du prompt

```bash
# 1. Mesure de référence
npm run eval
# 2. Copier le prompt de lib/prompts.ts dans un fichier, le modifier
npm run eval -- --variant v2 --prompt evals/prompt-v2.txt
# 3. Comparer
npm run eval:compare -- baseline v2
```

Exemple de sortie :

```
               A                    B                    écart B - A
global         82.0 % ± 5.1 %       86.5 % ± 4.8 %       +4.5 %, dans le bruit
piege          60.0 % ± 21.0 %      90.0 % ± 12.0 %      +30.0 %, B meilleur
```

Comment `compare` décide :
- Chaque score a sa marge. A vaut entre 76,9 % et 87,1 %, B entre 81,7 % et 91,3 %.
- Si ces deux zones **se chevauchent**, l'écart peut venir du hasard : « dans le bruit », on ne peut pas conclure.
- Si elles **ne se chevauchent pas**, l'écart est trop grand pour être du hasard : « B meilleur » ou « A meilleur ».

Dans l'exemple, la v2 progresse nettement sur les pièges, mais le gain global n'est pas encore prouvé. Pour trancher, on relance avec `--reps 3` : plus de réponses, donc des marges plus petites.

Ce test est volontairement prudent : il peut rater une petite amélioration réelle, mais il évite de croire à une amélioration qui n'est que du bruit.

### Les variantes du prompt (`evals/prompts/`)

Chaque fichier ajoute **une** technique du cours Prompt Engineering à la précédente, pour mesurer l'effet de chacune :

| Fichier | Technique ajoutée |
|---|---|
| `v1.txt` | Aucune : le prompt d'origine du site |
| `v2-clair.txt` | Clair et direct : la première ligne devient une instruction avec un verbe d'action |
| `v3-specifique.txt` | Spécifique : consignes numérotées (longueur en mots, format de recette, sigles expliqués, hors-sujet, honnêteté) |
| `v4-xml.txt` | Balises XML : mêmes consignes, rangées par section |
| `v5-exemple.txt` | Exemple : un échange idéal (one-shot) et pourquoi il est réussi. Retenue à l'issue de la comparaison |
| `v6-outil.txt` | La v5, avec une règle d'utilisation de l'outil de l'étape 6. **Version actuelle du site** |

```powershell
npm.cmd run eval -- --variant v1 --prompt evals/prompts/v1.txt --reps 3
npm.cmd run eval -- --variant v2 --prompt evals/prompts/v2-clair.txt --reps 3
# … idem v3, v4, v5
npm.cmd run eval:compare -- v1 v2
```

La variante gagnante est ensuite recopiée dans `lib/prompts.ts` : c'est seulement à ce moment que le site change.

## Bonnes pratiques

- **Une seule modification à la fois** (le prompt *ou* le modèle), sinon on ne sait pas ce qui a joué.
- **Ne pas modifier `cases.json` entre deux runs que l'on compare.** Si on ajoute des cas, on refait la référence.
- **Ne pas sur-ajuster** : corriger le prompt pour réussir un cas précis peut dégrader les autres. Regarder le score par catégorie, pas seulement le cas corrigé.
- **Lire les échecs**, pas seulement le score.
- **Commencer petit** : `--dry-run`, puis `--limit 5`, puis le run complet.

## Coûts indicatifs

| Commande | Appels | Coût estimé |
|---|---|---|
| `--dry-run` | 0 | 0 |
| `--null-test` | 81 au juge | ≈ 0,03 $ |
| `--limit 5` | 5 + 5 | ≈ 0,30 $ |
| run complet | 27 + 27 | ≈ 1 à 2 $ |
| run complet `--reps 3` | 81 + 81 | ≈ 3 à 6 $ |
| rapport HTML, `eval:compare` | 0 | 0 |

L'essentiel du coût vient du modèle testé (Opus 5.5, dont la réflexion), pas du juge. Le coût réel de chaque run est affiché à la fin et dans le rapport.

## Et la CI ?

Pas encore. Plus tard, on pourra lancer l'éval automatiquement quand `lib/prompts.ts` change, et bloquer si le score baisse au-delà de la marge.
