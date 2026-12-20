# Prompt Evaluation

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçons :** [Prompt Evaluation](#prompt-evaluation) · [A typical eval workflow](#a-typical-eval-workflow) · [Generating test datasets](#generating-test-datasets) · [Running the eval](#running-the-eval) · [Model based grading](#model-based-grading) · [Code based grading](#code-based-grading)
> **Objectif certification :** Claude Certified Architect – Foundations

---

## À retenir

1. **Prompt engineering** = les techniques pour _écrire_ un bon prompt. **Prompt evaluation** = le test _automatisé_ qui _mesure_ sa qualité avec des métriques objectives.
2. Les deux pièges : tester le prompt **une fois** et le déclarer bon, ou le tester **quelques fois** en corrigeant un ou deux cas limites. Dans les deux cas, il cassera en production sur des entrées non prévues.
3. Workflow type en 5 étapes : **prompt brouillon → dataset de test → exécution par Claude → notation par un grader → modification du prompt et nouvelle mesure**.
4. Un **dataset d'eval** est une liste d'entrées représentatives (JSON). On peut l'écrire à la main ou **le faire générer par Claude**, avec un modèle rapide et peu cher (Haiku).
5. Le prompt est un **template** : chaque cas de test est interpolé dedans (`{task}`), puis envoyé à Claude.
6. Code du cours : `run_prompt` (un appel) → `run_test_case` (appel + note) → `run_eval` (boucle sur le dataset). Chaque résultat contient `output`, `test_case`, `score`.
7. Trois types de **graders** : **code** (syntaxe, longueur, mots-clés : déterministe et gratuit), **modèle** (qualité, respect de la tâche : flexible mais coûteux), **humain** (le plus riche, mais lent). On définit **les critères d'évaluation avant** de choisir le grader.
8. **Model grader** : faire produire forces, faiblesses et raisonnement **avant** la note, sinon le modèle donne des notes moyennes et peu informatives (≈ 6).
9. **Code grader** : `json.loads`, `ast.parse`, `re.compile` → 10 si ça parse, 0 sinon. Le dataset porte un champ `format` pour choisir le validateur. Note finale du cours = **moyenne** note modèle + note syntaxe.

---

## Prompt Evaluation

### Les trois chemins après avoir écrit un prompt

```mermaid
flowchart TD
    P["Prompt écrit"] --> A["1. Tester une fois<br/>→ « ça marche »"]
    P --> B["2. Tester quelques fois<br/>+ patcher 1 ou 2 cas limites"]
    P --> C["3. Passer dans un<br/>pipeline d'évaluation"]
    A --> X["❌ Casse en production<br/>sur des entrées imprévues"]
    B --> X
    C --> S["Score objectif"] --> I["Itérer sur le prompt<br/>en comparant les scores"]
```

Le cours insiste : les options 1 et 2 sont des **pièges** classiques. Elles donnent une impression de fiabilité sans aucune mesure. L'option 3 transforme la qualité du prompt en **nombre**, ce qui permet de :

- savoir si une modification du prompt l'améliore **vraiment** ou le dégrade ;
- comparer deux versions (ou deux modèles) sur les mêmes entrées ;
- détecter les régressions avant la mise en production.

|          | Prompt engineering                                            | Prompt evaluation                       |
| -------- | ------------------------------------------------------------- | --------------------------------------- |
| Question | Comment écrire le prompt ?                                    | Le prompt est-il bon, et à quel point ? |
| Outils   | Techniques de rédaction (clarté, exemples, structure, XML...) | Dataset de test + grader + score        |
| Résultat | Un prompt                                                     | Une mesure objective du prompt          |

---

## A typical eval workflow

Il n'existe pas de méthode unique : beaucoup d'outils open source ou payants existent, mais on peut commencer avec un script maison simple. Le schéma général :

```mermaid
flowchart LR
    D["1. Prompt brouillon<br/>(template)"] --> DS["2. Dataset d'eval<br/>(entrées de test)"]
    DS --> R["3. Exécution<br/>template + entrée → Claude"]
    R --> G["4. Grader<br/>note chaque réponse"]
    G --> SC["Score moyen"]
    SC --> M["5. Modifier le prompt"]
    M -->|"on relance sur<br/>le même dataset"| R
```

### Les 5 étapes, sur l'exemple du cours

**1. Rédiger un prompt brouillon**

```text
Please answer the user's question:

{question}
```

**2. Créer un dataset d'eval** : les entrées que le prompt devra traiter.

```text
"What's 2+2?"
"How do I make oatmeal?"
"How far away is the moon?"
```

**3. Passer chaque entrée dans Claude** : on interpole l'entrée dans le template (`{question}`), on envoie, on récupère la réponse.

**4. Passer chaque réponse dans un grader** : il note chaque réponse (ex. de 1 à 10). On fait la **moyenne** → par exemple `7.66`.

**5. Modifier le prompt et recommencer**

```text
Please answer the user's question:

{question}

Answer the question with ample detail
```

Nouvelle exécution sur **le même dataset** → score `8.7`. La v2 est meilleure, et on le sait par une mesure, pas par une impression.

> Point clé : le dataset reste **fixe** entre deux versions du prompt. Sinon on compare des choses différentes.

---

## Generating test datasets

### Le cas d'usage du cours

Un prompt qui aide un utilisateur à écrire du code pour des tâches **AWS**, sous trois formes : **Python**, **JSON** (config) ou **regex**. On veut que la sortie soit **uniquement** le code / le JSON / la regex, sans explication.

Prompt v1 (volontairement basique) :

```text
Please provide a solution to the following task:
{task}
```

### Format du dataset

Un tableau JSON d'objets, un objet par cas de test :

```json
[
  {
    "task": "Write a Python function that lists all S3 buckets in an AWS account"
  },
  {
    "task": "Create a JSON IAM policy that allows read-only access to a DynamoDB table"
  },
  { "task": "Write a regex that matches a valid EC2 instance ID" }
]
```

### Deux façons de le constituer

|          | À la main | Généré par Claude                                 |
| -------- | --------- | ------------------------------------------------- |
| Effort   | Élevé     | Faible                                            |
| Volume   | Petit     | Aussi grand que voulu                             |
| Contrôle | Total     | Il faut relire / orienter le prompt de génération |

Le cours génère le dataset avec **Haiku** : c'est une tâche simple, un modèle rapide et peu cher suffit.

### Code du cours : `generate_dataset`

On réutilise les helpers vus au module 01 (`add_user_message`, `add_assistant_message`, `chat`) et la technique **prefill + stop sequence** de [Structured Data](../01-building-with-the-claude-api/response-streaming.md#structured-data) pour récupérer du JSON brut.

````python
import json

def generate_dataset():
    prompt = """
Generate an evaluation dataset for a prompt evaluation. The dataset will be used to evaluate prompts
that generate Python, JSON, or Regex specifically for AWS-related tasks. Generate an array of JSON objects,
each representing task that requires Python, JSON, or a Regex to complete.

Example output:
```json
[
    {
        "task": "Description of task",
    },
    ...additional
]
```

* Focus on tasks that can be solved by writing a single Python function, a single JSON object, or a single regex
* Focus on tasks that do not require writing much code

Please generate 3 objects.
"""
    messages = []
    add_user_message(messages, prompt)
    add_assistant_message(messages, "```json")          # prefill
    text = chat(messages, stop_sequences=["```"])       # coupe à la fin du bloc
    return json.loads(text)

dataset = generate_dataset()

with open("dataset.json", "w") as f:
    json.dump(dataset, f, indent=2)
````

Points à noter dans le prompt de génération :

- il décrit **à quoi servira** le dataset (contexte) ;
- il donne un **exemple de format** de sortie ;
- il **contraint** les tâches (une seule fonction / un seul objet / une seule regex, peu de code) pour qu'elles restent évaluables ;
- il fixe le **nombre** d'objets (3 pour la démo ; bien plus en réel).

Le dataset est **sauvegardé** dans `dataset.json` : on le génère une fois, puis on le réutilise à chaque run d'eval (condition pour comparer les versions du prompt).

> ⚠️ Comme dans [Structured Data](../01-building-with-the-claude-api/response-streaming.md#structured-data), le prefill `assistant` renvoie une **400** sur Claude Opus 4.6, Sonnet 4.6 et tous les modèles plus récents (dont Haiku 5.5). Il ne fonctionne plus que sur Claude 4.5 et antérieurs (ex. `claude-haiku-4-5`). Version actuelle ci-dessous.

### Équivalent actuel : structured outputs

```python
from anthropic import Anthropic
from pydantic import BaseModel

client = Anthropic()

class TestCase(BaseModel):
    task: str

class Dataset(BaseModel):
    test_cases: list[TestCase]

response = client.messages.parse(
    model="claude-haiku-5-5",
    max_tokens=4000,
    messages=[{"role": "user", "content": prompt}],   # même prompt, sans le bloc d'exemple JSON
    output_format=Dataset,
)

dataset = [tc.model_dump() for tc in response.parsed_output.test_cases]
```

Le JSON est garanti conforme au schéma : plus de prefill, plus de stop sequence, plus de `json.loads` qui plante sur une virgule en trop.

---

## Running the eval

### Architecture : trois fonctions emboîtées

```mermaid
flowchart TD
    E["run_eval(dataset)<br/>boucle sur tous les cas"] --> T["run_test_case(test_case)<br/>exécute + note un cas"]
    T --> P["run_prompt(test_case)<br/>template + appel Claude"]
    P --> O["output (texte)"]
    O --> G["grading<br/>(en dur pour l'instant : 10)"]
    G --> RES["{output, test_case, score}"]
    RES --> E
    E --> L["liste de résultats"]
```

| Fonction                   | Rôle                                              | Retour                             |
| -------------------------- | ------------------------------------------------- | ---------------------------------- |
| `run_prompt(test_case)`    | Interpole le cas dans le template, appelle Claude | Le texte de la réponse             |
| `run_test_case(test_case)` | Appelle `run_prompt`, puis note la sortie         | `{"output", "test_case", "score"}` |
| `run_eval(dataset)`        | Boucle sur tous les cas, collecte les résultats   | Liste de résultats                 |

### Code du cours

```python
import json

def run_prompt(test_case):
    """Merge le prompt et le cas de test, renvoie le résultat."""
    prompt = f"""
Please solve the following task:

{test_case["task"]}
"""
    messages = []
    add_user_message(messages, prompt)
    output = chat(messages)
    return output


def run_test_case(test_case):
    """Exécute un cas de test et note le résultat."""
    output = run_prompt(test_case)

    # TODO - Grading
    score = 10

    return {
        "output": output,
        "test_case": test_case,
        "score": score,
    }


def run_eval(dataset):
    """Charge le dataset et exécute chaque cas."""
    results = []
    for test_case in dataset:
        result = run_test_case(test_case)
        results.append(result)
    return results


with open("dataset.json", "r") as f:
    dataset = json.load(f)

results = run_eval(dataset)
print(json.dumps(results, indent=2))
```

### Ce qu'on observe au premier run

- L'exécution prend du temps : les appels sont **séquentiels** (un cas après l'autre).
- Les sorties sont **longues et bavardes** (explications, plusieurs variantes de code) : le prompt v1 ne dit rien sur le format attendu. C'est exactement ce que l'eval doit révéler et chiffrer.
- Tous les scores valent 10 : la note est factice. Les deux leçons suivantes construisent le **grader** pour remplacer le `TODO`.

Chaque résultat garde le `test_case` d'origine à côté de l'`output` : indispensable pour relire un cas mal noté et comprendre pourquoi.

---

## Model based grading

### Les trois types de graders

| Type       | Principe                                     | Ce qu'il mesure bien                                                                                | Limites                                                             |
| ---------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **Code**   | Une fonction vérifie la sortie par programme | Longueur, présence / absence de mots, **syntaxe valide** (JSON, Python, regex), score de lisibilité | Ne juge pas le fond                                                 |
| **Modèle** | Un second appel à Claude note la sortie      | Qualité de réponse, respect des instructions, complétude, utilité, sécurité                         | Coût d'un appel en plus, notation moins stable                      |
| **Humain** | Une personne relit et note                   | Qualité générale, exhaustivité, profondeur, concision, pertinence                                   | Très flexible mais **lent et fastidieux**, ne passe pas à l'échelle |

### D'abord : définir les critères d'évaluation

Avant d'écrire un grader, on fixe **ce qu'on évalue**. Pour le cas AWS du cours :

| Critère                 | Attendu                                                         | Grader adapté |
| ----------------------- | --------------------------------------------------------------- | ------------- |
| **Format**              | Uniquement du Python, du JSON ou une regex, sans explication    | Code          |
| **Syntaxe valide**      | Le code / JSON / regex se parse sans erreur                     | Code          |
| **Respect de la tâche** | La solution répond directement à la tâche, avec un code correct | Modèle        |

### Code du cours : `grade_by_model`

````python
def grade_by_model(test_case, output):
    eval_prompt = f"""
You are an expert AWS code reviewer. Your task is to evaluate the following AI-generated solution.

Original Task:
<task>
{test_case["task"]}
</task>

Solution to Evaluate:
<solution>
{output}
</solution>

Output Format
Provide your evaluation as a structured JSON object with the following fields, in this specific order:
- "strengths": An array of 1-3 key strengths
- "weaknesses": An array of 1-3 key areas for improvement
- "reasoning": A concise explanation of your overall assessment
- "score": A number between 1-10

Respond with JSON. Keep your response concise and direct.
"""
    messages = []
    add_user_message(messages, eval_prompt)
    add_assistant_message(messages, "```json")
    eval_text = chat(messages, stop_sequences=["```"])
    return json.loads(eval_text)
````

**Pourquoi demander forces, faiblesses et raisonnement _avant_ la note ?** Si on demande seulement un score, le modèle a tendance à donner une note **moyenne et peu informative** (autour de 6). En lui faisant d'abord lister forces et faiblesses puis argumenter, la note qui suit est **ancrée dans une analyse**. L'ordre des champs compte : la note est générée en dernier, après le raisonnement.

### Brancher le grader dans le pipeline

```python
from statistics import mean

def run_test_case(test_case):
    output = run_prompt(test_case)

    model_grade = grade_by_model(test_case, output)
    score = model_grade["score"]
    reasoning = model_grade["reasoning"]

    return {
        "output": output,
        "test_case": test_case,
        "score": score,
        "reasoning": reasoning,
    }

def run_eval(dataset):
    results = []
    for test_case in dataset:
        results.append(run_test_case(test_case))

    average_score = mean([result["score"] for result in results])
    print(f"Average score: {average_score}")
    return results
```

- Le résultat garde le `reasoning` du grader : on peut relire **pourquoi** un cas a été mal noté.
- `run_eval` affiche le **score moyen** : c'est le chiffre qu'on compare d'une version du prompt à l'autre.

> ⚠️ Même remarque que pour `generate_dataset` : le prefill ` ```json ` renvoie une 400 sur les modèles récents. Version actuelle :

```python
from pydantic import BaseModel

class Grade(BaseModel):
    strengths: list[str]
    weaknesses: list[str]
    reasoning: str
    score: int          # consigne 1-10 dans le prompt

def grade_by_model(test_case, output):
    response = client.messages.parse(
        model="claude-sonnet-5-5",          # idéalement un autre modèle que celui qui a produit la sortie
        max_tokens=2000,
        messages=[{"role": "user", "content": eval_prompt}],   # même prompt que ci-dessus
        output_format=Grade,
    )
    return response.parsed_output.model_dump()
```

L'ordre des champs du modèle Pydantic est conservé dans le schéma : `score` reste généré en dernier.

---

## Code based grading

Le grader modèle juge la **tâche**. Le grader code vérifie le **format** et la **syntaxe**, de façon déterministe et gratuite.

### Validateurs de syntaxe

Chaque validateur renvoie **10** si la sortie se parse, **0** sinon.

```python
import ast
import json
import re

def validate_json(text):
    try:
        json.loads(text.strip())
        return 10
    except json.JSONDecodeError:
        return 0

def validate_python(text):
    try:
        ast.parse(text.strip())
        return 10
    except SyntaxError:
        return 0

def validate_regex(text):
    try:
        re.compile(text.strip())
        return 10
    except re.error:
        return 0
```

`ast.parse` vérifie que le code Python est syntaxiquement valide **sans l'exécuter**.

### Savoir quel validateur appliquer : le champ `format`

Le grader doit savoir si la sortie attendue est du JSON, du Python ou une regex. On ajoute donc un champ **`format`** à chaque cas de test, en modifiant l'exemple de sortie du prompt de `generate_dataset` :

```json
[
  {
    "task": "Description of task",
    "format": "json" or "python" or "regex"
  }
]
```

Puis on **régénère** `dataset.json`.

```python
def grade_syntax(response, test_case):
    format = test_case["format"]
    if format == "json":
        return validate_json(response)
    elif format == "python":
        return validate_python(response)
    else:
        return validate_regex(response)
```

### Adapter le prompt testé pour qu'il produise du code brut

Les validateurs échouent si la sortie contient du texte autour du code. Le cours modifie donc `run_prompt` : consignes explicites + prefill ` ```code ` + stop sequence.

````python
def run_prompt(test_case):
    prompt = f"""
Please solve the following task:

{test_case["task"]}

* Respond only with Python, JSON, or a plain Regex
* Do not add any comments or commentary or explanation
"""
    messages = []
    add_user_message(messages, prompt)
    add_assistant_message(messages, "```code")
    output = chat(messages, stop_sequences=["```"])
    return output
````

### Combiner les deux notes

```python
def run_test_case(test_case):
    output = run_prompt(test_case)

    model_grade = grade_by_model(test_case, output)
    model_score = model_grade["score"]
    reasoning = model_grade["reasoning"]

    syntax_score = grade_syntax(output, test_case)

    score = (model_score + syntax_score) / 2

    return {
        "output": output,
        "test_case": test_case,
        "score": score,
        "reasoning": reasoning,
    }
```

```mermaid
flowchart LR
    TC["test_case<br/>{task, format}"] --> RP["run_prompt"]
    RP --> O["output"]
    O --> GM["grade_by_model<br/>(tâche) → 1-10"]
    O --> GS["grade_syntax<br/>(format) → 0 ou 10"]
    TC -. format .-> GS
    GM --> AVG["score = moyenne des deux"]
    GS --> AVG
```

Une sortie avec une erreur de syntaxe perd au moins la moitié de sa note, même si le modèle grader la juge bonne sur le fond.

> ⚠️ Prefill ` ```code ` sur un modèle récent → 400. Les structured outputs ne produisent que du JSON, ils ne règlent donc pas le cas Python / regex. Alternative : consigne de format dans le `system` prompt (« réponds uniquement par le code, sans balises markdown ») et, côté grader, retirer d'éventuelles balises ` ``` ` avant de valider. Pour les cas `json`, on peut aussi passer par les structured outputs.

---

## Questions de vérification

**Q1.** Quelle différence entre prompt engineering et prompt evaluation ?

<details><summary>Réponse</summary>Le prompt engineering regroupe les techniques pour écrire un prompt. La prompt evaluation est le test automatisé qui mesure la qualité de ce prompt avec des métriques objectives.</details>

**Q2.** Quels sont les deux pièges cités par le cours après l'écriture d'un prompt ?

<details><summary>Réponse</summary>Le tester une seule fois et le juger suffisant, ou le tester quelques fois en corrigeant un ou deux cas limites. Aucun des deux ne mesure le comportement sur des entrées imprévues.</details>

**Q3.** Donne les 5 étapes du workflow d'eval type.

<details><summary>Réponse</summary>1. Rédiger un prompt brouillon. 2. Créer un dataset d'entrées. 3. Passer chaque entrée (interpolée dans le template) à Claude. 4. Noter chaque réponse avec un grader et calculer un score moyen. 5. Modifier le prompt et relancer sur le même dataset pour comparer.</details>

**Q4.** Pourquoi le dataset doit-il rester identique entre deux versions du prompt ?

<details><summary>Réponse</summary>Pour que la différence de score reflète la modification du prompt, et non une différence d'entrées. C'est pour ça qu'on le sauvegarde dans <code>dataset.json</code>.</details>

**Q5.** Pourquoi générer le dataset avec Haiku plutôt qu'avec un modèle plus gros ?

<details><summary>Réponse</summary>La génération de cas de test est une tâche simple : un modèle rapide et peu cher suffit.</details>

**Q6.** Dans `generate_dataset`, à quoi servent le prefill ` ```json ` et `stop_sequences=["```"]` ? Fonctionnent-ils sur les modèles actuels ?

<details><summary>Réponse</summary>Ils font produire à Claude uniquement le tableau JSON, parsable avec <code>json.loads</code>. Le prefill renvoie une 400 à partir de Claude Opus 4.6 / Sonnet 4.6 : on le remplace par les structured outputs (<code>messages.parse</code> avec un modèle Pydantic, ou <code>output_config.format</code>).</details>

**Q7.** Que contient chaque élément renvoyé par `run_test_case` ?

<details><summary>Réponse</summary><code>output</code> (la réponse de Claude), <code>test_case</code> (le cas d'origine) et <code>score</code> (la note).</details>

**Q8.** Quel est le rôle de `run_prompt` ?

<details><summary>Réponse</summary>Interpoler le cas de test dans le template du prompt, envoyer le message à Claude et renvoyer le texte de la réponse.</details>

**Q9.** Au premier run, pourquoi les sorties sont-elles longues et pleines d'explications ?

<details><summary>Réponse</summary>Le prompt v1 ne précise pas le format attendu (uniquement du code, du JSON ou une regex). L'eval sert justement à mettre ce défaut en évidence, puis à mesurer l'effet de la correction.</details>

**Q10.** Pourquoi le score vaut-il toujours 10 à ce stade ?

<details><summary>Réponse</summary>Le grading n'est pas encore implémenté : la note est codée en dur en attendant le grader (model-based ou code-based) des leçons suivantes.</details>

**Q11.** Cite les trois types de graders et un critère adapté à chacun.

<details><summary>Réponse</summary>Code : syntaxe valide, longueur, présence de mots. Modèle : qualité de réponse, respect des instructions, complétude. Humain : qualité générale, profondeur, pertinence (flexible mais lent).</details>

**Q12.** Quelle étape précède l'écriture d'un grader ?

<details><summary>Réponse</summary>Définir les critères d'évaluation (dans le cours : format, syntaxe valide, respect de la tâche), puis choisir pour chacun le grader adapté.</details>

**Q13.** Pourquoi le prompt du model grader demande-t-il `strengths`, `weaknesses` et `reasoning` avant `score` ?

<details><summary>Réponse</summary>Sans analyse préalable, le modèle donne des notes moyennes peu discriminantes. Le raisonnement généré avant la note l'ancre et la rend plus utile. Le <code>reasoning</code> sert aussi à relire les cas mal notés.</details>

**Q14.** Comment valider la syntaxe d'une sortie Python sans l'exécuter ?

<details><summary>Réponse</summary><code>ast.parse(text)</code> : lève une <code>SyntaxError</code> si le code est invalide, n'exécute rien.</details>

**Q15.** Comment le grader code sait-il quel validateur appliquer ?

<details><summary>Réponse</summary>Chaque cas de test du dataset contient un champ <code>format</code> (<code>json</code>, <code>python</code> ou <code>regex</code>), ajouté au prompt de génération. <code>grade_syntax</code> choisit le validateur selon ce champ.</details>

**Q16.** Pourquoi le cours modifie-t-il `run_prompt` en même temps qu'il ajoute le grader de syntaxe ?

<details><summary>Réponse</summary>Une sortie avec du texte autour du code échoue au parsing. Le prompt ajoute donc « uniquement du Python, JSON ou regex, sans commentaire », un prefill <code>```code</code> et une stop sequence <code>```</code> pour obtenir le code seul.</details>

**Q17.** Comment est calculée la note finale d'un cas dans le cours ?

<details><summary>Réponse</summary>Moyenne de la note du model grader (1-10) et de la note de syntaxe (0 ou 10).</details>

---

## Pour aller plus loin (hors vidéo)

**Principes de la doc officielle** (« Define success criteria and build evaluations ») :

- **Critères de succès d'abord** : spécifiques, mesurables, atteignables, pertinents. « Bonne performance » ne suffit pas ; « classification de sentiment correcte à X % sur le jeu de test » oui.
- **Évals spécifiques à la tâche** : le dataset doit refléter la distribution réelle des entrées **et inclure des cas limites** (entrée vide ou hors sujet, entrée très longue, entrée ambiguë, entrée malveillante).
- **Automatiser** autant que possible : correspondance exacte, QCM, notation par code, notation par LLM.
- **Le volume prime sur la qualité** : beaucoup de cas notés automatiquement avec un signal un peu moins fin valent mieux que quelques cas notés à la main.
- **Grader avec un autre modèle** que celui qui a produit la sortie (recommandation de la doc pour la notation par LLM).

**Accélérer `run_eval`** :

- Paralléliser les appels (ex. `concurrent.futures.ThreadPoolExecutor`), en restant sous les rate limits de l'organisation.
- Pour de gros datasets non urgents : la **Message Batches API**, facturée **50 % moins cher** que les appels synchrones (doc Models overview, vérifié le 20/12/2026).

**Modèles actuels pour un dataset** (décembre 2026) : `claude-haiku-5-5` est présenté comme le modèle pour les tâches à fort volume et faible latence. Il n'accepte plus le prefill : utiliser les structured outputs.

Sources :

- Define success criteria and build evaluations : <https://platform.claude.com/docs/en/test-and-evaluate/develop-tests>
- Models overview (IDs, tarif Batch -50 %) : <https://platform.claude.com/docs/en/models/overview>
- Prefill et alternatives (400 après Claude 4.5) : <https://platform.claude.com/docs/en/build-with-claude/working-with-messages>
- Structured outputs : <https://platform.claude.com/docs/en/build-with-claude/structured-outputs>
