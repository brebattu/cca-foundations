# Prompt Engineering Techniques

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçons :** [Prompt Engineering](#prompt-engineering) · [Being clear and direct](#being-clear-and-direct) · [Being specific](#being-specific) · [Structure with XML tags](#structure-with-xml-tags) · [Providing examples](#providing-examples)
> **Objectif certification :** Claude Certified Architect – Foundations

---

## À retenir

1. Le prompt engineering est **itératif** : prompt basique → eval → **une** technique → nouvelle eval → on garde si le score monte.
2. **Clair et direct** : la **première ligne** est la plus importante. Un **verbe d'action** + la tâche + le format attendu. Une instruction, pas une question.
3. **Spécifique** : ajouter des consignes. Deux types : **qualités de la sortie** (longueur, format, contenu) et **étapes à suivre** (raisonnement).
4. Qualités de la sortie : dans **presque tous** les prompts. Étapes : pour les problèmes **complexes**.
5. **Balises XML** : délimiter chaque contenu injecté dans le prompt. Noms **descriptifs**, libres, sans liste officielle.
6. **Exemples** : _one-shot_ = 1 exemple, _multi-shot_ = plusieurs. Utiles pour les **cas limites** et les **formats complexes**.
7. Les meilleurs exemples viennent de l'eval : reprendre les sorties les **mieux notées** et expliquer **pourquoi** elles sont bonnes.

---

## Prompt Engineering

### La boucle d'amélioration

```mermaid
flowchart LR
    G["1. Fixer<br/>un objectif"] --> P["2. Écrire un<br/>prompt basique"]
    P --> E["3. Évaluer"]
    E --> T["4. Appliquer<br/>une technique"]
    T --> R["5. Réévaluer"]
    R -->|"on recommence"| T
```

Une seule technique à la fois : sinon, impossible de savoir laquelle a fait bouger le score. L'eval est celle du [module 02](../02-prompt-evaluation/prompt-evaluation.md).

### L'exemple fil rouge

Générer un **plan de repas d'une journée pour un athlète**, à partir de 4 entrées : `height`, `weight`, `goal`, `restrictions`.

Le cours fournit une classe `PromptEvaluator` (code du notebook, **pas** une classe du SDK) qui génère le dataset, exécute le prompt et note les réponses :

```python
evaluator = PromptEvaluator(max_concurrent_tasks=3)   # à baisser en cas d'erreurs de rate limit

dataset = evaluator.generate_dataset(
    task_description="Write a compact, concise 1 day meal plan for a single athlete",
    prompt_inputs_spec={
        "height": "Athlete's height in cm",
        "weight": "Athlete's weight in kg",
        "goal": "Goal of the athlete",
        "restrictions": "Dietary restrictions of the athlete",
    },
    output_file="dataset.json",
    num_cases=3,                                      # 2-3 en développement, plus pour la validation finale
)

results = evaluator.run_evaluation(
    run_prompt_function=run_prompt,
    dataset_file="dataset.json",
    extra_criteria="""
The output should include:
- Daily caloric total
- Macronutrient breakdown
- Meals with exact foods, portions, and timing
""",
)
```

`extra_criteria` ajoute des exigences propres à la tâche, transmises au grader.

### Le prompt de départ (volontairement mauvais)

```python
def run_prompt(prompt_inputs):
    prompt = f"""
What should this person eat?

- Height: {prompt_inputs["height"]}
- Weight: {prompt_inputs["weight"]}
- Goal: {prompt_inputs["goal"]}
- Dietary restrictions: {prompt_inputs["restrictions"]}
"""
    messages = []
    add_user_message(messages, prompt)
    return chat(messages)
```

### Évolution du score

| Version | Technique ajoutée | Score du cours |
| ------- | ----------------- | -------------- |
| v1      | Aucune            | 2.32           |
| v2      | Clair et direct   | 3.92           |
| v3      | Spécifique        | 7.86           |

Ces chiffres varient d'un run à l'autre et selon le modèle. C'est la **progression** qui compte.

---

## Being clear and direct

Tout se joue sur la **première ligne** du prompt.

| Principe   | À faire                                                                  | À éviter                            |
| ---------- | ------------------------------------------------------------------------ | ----------------------------------- |
| **Clair**  | Langage simple, tâche énoncée sans détour                                | Formulation vague, contexte inutile |
| **Direct** | Une **instruction** avec un verbe d'action (_Write, Generate, Identify_) | Une question                        |

| ❌ Vague                                                              | ✅ Clair et direct                                      |
| --------------------------------------------------------------------- | ------------------------------------------------------- |
| « I want to know about that thing on the roof that uses sunlight... » | « Write three paragraphs about how solar panels work. » |

Sur le fil rouge, seule la première ligne change :

```diff
- What should this person eat?
+ Generate a one-day meal plan for an athlete that meets their dietary restrictions.
```

La ligne donne l'**action** (generate), le **livrable** (plan d'une journée), le **sujet** (un athlète) et la **contrainte** (restrictions). Score : **2.32 → 3.92**.

---

## Being specific

Une tâche claire laisse encore beaucoup de liberté : « écris une nouvelle » ne dit ni la longueur, ni le ton, ni le nombre de personnages. On cadre avec des consignes.

### Deux types de consignes

|                    | A. Qualités de la sortie                          | B. Étapes à suivre                                                                   |
| ------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Décrit             | **À quoi** ressemble le résultat                  | **Comment** y arriver                                                                |
| Contenu            | Longueur, structure, format, éléments requis, ton | Suite d'étapes numérotées                                                            |
| Exemple (nouvelle) | « Moins de 1 000 mots, une scène d'action »       | « 1. Trouve 3 idées de talents. 2. Choisis la meilleure. 3. Esquisse la scène clé. » |
| Quand              | **Presque toujours**                              | Problème complexe : diagnostic, décision, analyse sous plusieurs angles              |

Les deux se combinent. Exemple : analyser une baisse des ventes → étapes pour couvrir tous les angles (marché, équipe, clients) + consignes de format pour le rapport.

### Sur le fil rouge (type A)

```text
Generate a one-day meal plan for an athlete that meets their dietary restrictions.

- Height: {height}
- Weight: {weight}
- Goal: {goal}
- Dietary restrictions: {restrictions}

Guidelines:
1. Include accurate daily calorie amount
2. Show protein, fat, and carb amounts
3. Specify when to eat each meal
4. Use only foods that fit restrictions
5. List all portion sizes in grams
6. Keep budget-friendly if mentioned
```

Score : **3.92 → 7.86**, le plus gros gain des étapes chiffrées.

---

## Structure with XML tags

Quand un prompt mélange instructions et données, Claude peut mal voir où finit l'un et où commence l'autre. On entoure chaque contenu de balises.

**Exemple : déboguer du code avec une documentation**

```text
Fix the bug in my code, using the documentation.

<my_code>
{code}
</my_code>

<docs>
{documentation}
</docs>
```

Sans balises, impossible de distinguer à coup sûr le code à corriger des extraits de code de la doc.

**Règles**

- Noms **descriptifs** : `<sales_records>` plutôt que `<data>`.
- Noms **libres** : aucune balise « magique » reconnue par Claude.
- Surtout utile avec **beaucoup de contenu** ou **plusieurs types** de contenu. Même sur un contenu court, la balise clarifie la limite.

**Sur le fil rouge**

```text
<athlete_information>
- Height: {height}
- Weight: {weight}
- Goal: {goal}
- Dietary restrictions: {restrictions}
</athlete_information>
```

---

## Providing examples

Montrer une paire **entrée → sortie idéale** est souvent plus efficace que la décrire.

| Terme                        | Sens                                           |
| ---------------------------- | ---------------------------------------------- |
| **One-shot**                 | 1 exemple                                      |
| **Multi-shot** (ou few-shot) | Plusieurs exemples, pour couvrir plusieurs cas |

**Exemple : analyse de sentiment avec sarcasme**

```text
Categorize the sentiment of the tweet below as Positive or Negative.

<tweet>
{tweet}
</tweet>

Here is an example. Be especially careful with sarcasm.

<sample_input>
Wow, the flight delay tonight really helped me out! Great!
</sample_input>
<ideal_output>
Negative
</ideal_output>

This tweet is sarcastic: the words are positive, but the author is complaining.
```

**Quand les utiliser**

- cas limites (sarcasme, entrée ambiguë) ;
- format de sortie complexe (ex. JSON imbriqué) ;
- ton ou style précis.

**Bonnes pratiques**

1. Entourer les exemples de **balises XML**.
2. Les placer **après** les instructions et consignes.
3. Dire **pourquoi** la sortie est idéale.
4. Récupérer les sorties **les mieux notées** (idéalement 10) dans le rapport d'eval.

Sur le fil rouge, on ajoute à la fin du prompt un `<sample_input>` (un athlète du dataset), un `<ideal_output>` (son plan le mieux noté), puis les raisons de sa bonne note.

> ⚠️ Claude imite **tout** dans l'exemple, y compris sa longueur. Un exemple bien noté mais trop long rend les réponses trop longues.

---

## Le prompt final

```mermaid
flowchart TD
    A["1. Instruction claire<br/>verbe d'action + livrable"] --> B["2. Données<br/>dans des balises XML"]
    B --> C["3. Consignes<br/>qualités de la sortie, étapes si besoin"]
    C --> D["4. Exemples<br/>sample_input / ideal_output + pourquoi"]
```

| Symptôme dans l'eval                                       | Technique             |
| ---------------------------------------------------------- | --------------------- |
| Claude répond à côté de la tâche                           | Clair et direct       |
| Tâche comprise, mais format, longueur ou contenu variables | Spécifique (qualités) |
| Analyse superficielle, angles oubliés                      | Spécifique (étapes)   |
| Instructions et données confondues                         | Balises XML           |
| Échec sur un cas limite ou un format complexe              | Exemples              |

---

## Questions de vérification

**Q1.** Pourquoi n'appliquer qu'une technique à la fois ?

<details><summary>Réponse</summary>Pour attribuer la variation du score à cette technique. L'eval est relancée sur le même dataset après chaque changement.</details>

**Q2.** Quelle partie du prompt compte le plus, et que doit-elle contenir ?

<details><summary>Réponse</summary>La première ligne : un verbe d'action, la tâche et le livrable attendu, en langage simple.</details>

**Q3.** Réécris « What should this person eat? » de façon claire et directe.

<details><summary>Réponse</summary>« Generate a one-day meal plan for an athlete that meets their dietary restrictions. » : une instruction au lieu d'une question, avec le livrable et la contrainte.</details>

**Q4.** Quels sont les deux types de consignes, et quand utiliser chacun ?

<details><summary>Réponse</summary>Les qualités de la sortie (longueur, format, contenu, ton) : presque toujours. Les étapes à suivre : pour les problèmes complexes où Claude doit examiner plusieurs angles.</details>

**Q5.** Un prompt contient 20 pages de ventes et des instructions. Quelle technique en priorité ?

<details><summary>Réponse</summary>Les balises XML, par exemple <code>&lt;sales_records&gt;</code>, pour séparer les données des instructions.</details>

**Q6.** Existe-t-il une liste officielle de balises XML à respecter ?

<details><summary>Réponse</summary>Non. Les noms sont libres : ils doivent être descriptifs et cohérents dans tout le prompt.</details>

**Q7.** Un classifieur de sentiment se trompe sur les tweets sarcastiques. Que faire ?

<details><summary>Réponse</summary>Ajouter un ou plusieurs exemples de tweets sarcastiques avec la sortie idéale et l'explication, dans des balises XML.</details>

**Q8.** Où trouver de bons exemples à mettre dans un prompt ?

<details><summary>Réponse</summary>Dans les résultats de l'eval : les sorties les mieux notées, avec le raisonnement du grader pour expliquer pourquoi elles sont bonnes.</details>

---

## Pour aller plus loin (hors vidéo)

Compléments de la doc officielle (décembre 2026) :

- **Test du collègue** : montrer le prompt à quelqu'un qui connaît peu le contexte. S'il est perdu, Claude le sera aussi.
- **Expliquer le pourquoi** d'une consigne : « jamais de points de suspension, car le texte sera lu par une synthèse vocale » fonctionne mieux que « JAMAIS de points de suspension ».
- **3 à 5 exemples** recommandés : pertinents, variés, dans des balises `<example>`, regroupées dans `<examples>`. Le cours utilise `<sample_input>` / `<ideal_output>` : les deux conviennent, les noms sont libres.
- **Imbriquer** les balises si le contenu est hiérarchique : `<documents>` → `<document index="1">`.
- **Rôle** : une phrase dans le `system` prompt (« You are a sports nutritionist ») oriente le comportement et le ton.

Sources :

- Prompting best practices : <https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices>
- Scores et exemples du cours, recoupés via des notes publiques (la leçon Skilljar demande une connexion) : <https://note.com/aiontechjp/n/n14508d47f3ae>
