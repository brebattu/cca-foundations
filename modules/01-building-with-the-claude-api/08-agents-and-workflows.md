# Agents and workflows

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçons :** [Agents and workflows](#agents-and-workflows-1) · [Parallelization workflows](#parallelization-workflows) · [Chaining workflows](#chaining-workflows) · [Routing workflows](#routing-workflows) · [Agents and tools](#agents-and-tools) · [Environment inspection](#environment-inspection) · [Workflows vs agents](#workflows-vs-agents)
> **Objectif certification :** Claude Certified Architect – Foundations

**D'où vient le contenu :** les pages publiques des 7 leçons (Claude Academy), lues sous forme de résumés, sans les vidéos.

- 📖 = tiré de l'article d'Anthropic _Building effective agents_, hors leçon. Consulté le 29/12/2026.
- 🧪 = code écrit pour cette fiche (les leçons n'en contiennent pas). Exécuté avec le SDK Python face à une API simulée, pas avec le vrai Claude.

---

## À retenir

1. **Workflow** = ton code fixe la suite d'appels à Claude. **Agent** = tu donnes un objectif et des tools, Claude décide des étapes.
2. **Critère de choix :** tu peux écrire les étapes à l'avance → workflow. Tu ne peux pas → agent.
3. **Par défaut, workflow.** Il est plus fiable et plus facile à tester. L'agent se justifie quand sa flexibilité est vraiment nécessaire.
4. Quatre patterns de workflow dans le cours : **evaluator-optimizer** (produire, noter, corriger), **parallelization** (découper, lancer en même temps, agréger), **chaining** (étapes successives), **routing** (classer, puis un seul chemin spécialisé).
5. Un agent a besoin de tools **génériques et combinables** (`bash`, `read`, `edit`), pas d'une tool par cas d'usage.
6. Un agent doit **observer le résultat** de ses actions. Question à se poser : « comment Claude saura-t-il que ça a marché ? »

---

## Agents and workflows

Les deux servent aux tâches qu'une seule requête à Claude ne suffit pas à traiter. La boucle de [tool use](../04-tool-use-with-claude/tool-use-with-claude.md#implementing-multiple-turns) du module 04 était déjà un agent : Claude y choisissait ses tools.

|                       | Workflow                                                | Agent                                   |
| --------------------- | ------------------------------------------------------- | --------------------------------------- |
| Qui décide des étapes | Ton code                                                | Claude                                  |
| Quand                 | Étapes connues, ou interface limitée à des tâches fixes | Tâche ou paramètres inconnus à l'avance |

### Exemple : d'une image à un modèle 3D

L'utilisateur dépose la photo d'une pièce métallique, l'application produit un fichier STEP (format 3D standard).

```mermaid
flowchart LR
    I["Image"] --> D["1. Claude décrit<br/>l'objet"] --> M["2. Claude le modélise<br/>avec CadQuery"] --> R["3. Rendu<br/>du modèle"] --> G{"4. Claude compare<br/>rendu et image"}
    G -->|"Problèmes"| M
    G -->|"Conforme"| F["Fichier STEP"]
```

Les étapes sont connues, donc c'est un **workflow**, même avec une boucle.

### Le pattern evaluator-optimizer

L'exemple précédent suit ce pattern :

| Rôle         | Fait quoi                               | Dans l'exemple                        |
| ------------ | --------------------------------------- | ------------------------------------- |
| **Producer** | Crée une sortie                         | Écrit le code CadQuery, d'où le rendu |
| **Grader**   | Juge la sortie selon des critères       | Compare le rendu à l'image            |
| **Feedback** | Repart vers le producer si c'est refusé | Liste des problèmes                   |

La boucle s'arrête quand le grader accepte. 📖 Le pattern convient si les critères sont clairs et si un retour améliore vraiment le résultat. En pratique, ajoute un **nombre maximum de tours**, sinon la boucle peut ne jamais finir.

> Un pattern est une recette, pas une fonctionnalité de l'API : c'est à toi d'écrire le code.

## Parallelization workflows

**Le problème :** recommander un matériau (métal, polymère, céramique, composite…) d'après la photo d'une pièce. Un seul prompt avec tous les critères de tous les matériaux oblige Claude à tout peser à la fois.

**La solution :** une requête par matériau, en même temps, puis une requête qui compare.

```mermaid
flowchart LR
    I["Image"] --> A["Critères métal"]
    I --> B["Critères polymère"]
    I --> C["Critères céramique"]
    A --> AG["Agrégation :<br/>Claude compare"]
    B --> AG
    C --> AG
    AG --> O["Recommandation"]
```

- Les sous-tâches peuvent être différentes : chacune a son prompt, ses tools, ses critères.
- **Avantages :** attention sur un seul sujet, prompts testables séparément, ajout d'un matériau sans toucher aux autres.
- **Condition :** les sous-tâches sont **indépendantes**. Si B a besoin du résultat de A, c'est du chaining.
- **Coût :** le temps d'attente baisse, pas le nombre de tokens. Ici l'image est envoyée à chaque requête.

📖 Deux variantes : **sectioning** (sous-tâches différentes, comme ici) et **voting** (la même tâche plusieurs fois, pour croiser les avis).

## Chaining workflows

Des étapes **successives**, où chacune utilise la précédente. Exemple du cours, un outil qui publie des vidéos :

```mermaid
flowchart LR
    A["Tendances<br/>sur Twitter"] --> B["Choisir un sujet<br/>(Claude)"] --> C["Rechercher<br/>(Claude)"] --> D["Écrire le script<br/>(Claude)"] --> E["Créer la vidéo<br/>avatar + voix"] --> F["Publier"]
```

Du code ordinaire peut s'intercaler entre les appels. 📖 S'il vérifie la sortie avant de continuer, on parle de **gate**.

### Le cas du prompt trop long

Tu demandes un article technique avec beaucoup de contraintes (pas d'emoji, ne pas dire que l'auteur est une IA, ton professionnel), et Claude en oublie. Plutôt que d'allonger le prompt :

1. **Générer** l'article, en acceptant un premier jet imparfait.
2. **Réviser** : renvoyer ce texte avec seulement les corrections à faire.

Au second appel, Claude ne fait plus que corriger.

**À utiliser quand :** la tâche a plusieurs exigences, Claude ignore régulièrement des contraintes, ou une sortie doit être traitée ou validée entre deux étapes.

## Routing workflows

**Le problème :** un script vidéo sur la programmation doit être pédagogique, un script sur le surf doit être divertissant. Un prompt générique fait mal les deux.

```mermaid
flowchart LR
    U["Python functions"] --> R{"Router :<br/>Claude classe"}
    R -->|"Educational"| E["Prompt pédagogique"] --> S["Script"]
    R -.-> C["Prompt comédie"]
    R -.-> V["Prompt vlog"]
```

1. **Classer :** un premier appel choisit une catégorie dans une liste fermée. Celles du cours : entertainment, educational, comedy, personal vlog, reviews, storytelling.
2. **Traiter :** ton code prend le prompt de cette catégorie et fait le second appel.

L'entrée suit **un seul** chemin, alors que la parallelization les lance tous. Un chemin peut avoir son propre prompt, ses tools ou son workflow.

**À utiliser quand :** les demandes sont variées, les catégories sont nettes, Claude classe de façon fiable, et le gain vaut l'appel supplémentaire. Cas typique : le service client. 📖 On peut aussi router selon la difficulté : petit modèle pour le simple, grand modèle pour le reste.

### Les trois patterns en code 🧪

```python
import asyncio
from typing import Literal

from anthropic import AsyncAnthropic
from pydantic import BaseModel

client = AsyncAnthropic()
MODEL = "claude-opus-5-6"


async def ask(prompt: str) -> str:
    response = await client.messages.create(
        model=MODEL,
        max_tokens=4000,
        messages=[{"role": "user", "content": prompt}],
    )
    return "".join(b.text for b in response.content if b.type == "text")


# Parallelization : appels simultanés, puis agrégation
async def recommend_material(part: str, criteria: dict[str, str]) -> str:
    analyses = await asyncio.gather(*[
        ask(f"Évalue le matériau {name} pour cette pièce : {part}\nCritères : {rules}")
        for name, rules in criteria.items()
    ])
    return await ask("Compare ces analyses et recommande un matériau :\n\n" + "\n\n".join(analyses))


# Chaining : le 2e appel reçoit la sortie du 1er
async def write_article(topic: str) -> str:
    draft = await ask(f"Écris un article technique sur {topic}.")
    return await ask(
        "Révise cet article : retire les emojis et toute mention d'un auteur IA.\n"
        f"<article>{draft}</article>"
    )


# Routing : classer, puis un seul prompt spécialisé
class Route(BaseModel):
    category: Literal["educational", "entertainment"]


TEMPLATES = {
    "educational": "Écris un script vidéo clair, avec des exemples concrets, sur : {topic}",
    "entertainment": "Écris un script vidéo énergique et visuel sur : {topic}",
}


async def write_script(topic: str) -> str:
    route = await client.messages.parse(
        model=MODEL,
        max_tokens=4000,
        messages=[{"role": "user", "content": f"Classe ce sujet de vidéo : <topic>{topic}</topic>"}],
        output_format=Route,
    )
    return await ask(TEMPLATES[route.parsed_output.category].format(topic=topic))
```

Dans les trois cas, l'enchaînement est écrit **en Python** : c'est ce qui en fait des workflows. `recommend_material` prend une description en texte pour rester court ; le cours envoie l'image.

## Agents and tools

Un agent reçoit un objectif et des tools, puis trouve lui-même la combinaison. Avec les trois tools du module 04 :

| Demande                                    | Ce que fait Claude                                  |
| ------------------------------------------ | --------------------------------------------------- |
| « Quelle heure est-il ? »                  | `get_current_datetime`                              |
| « Quel jour serons-nous dans 11 jours ? »  | `get_current_datetime` → `add_duration_to_datetime` |
| « Rappelle-moi la gym mercredi prochain »  | Les deux précédentes → `set_reminder`               |
| « Quand expire ma garantie de 90 jours ? » | Demande d'abord la date d'achat                     |

Aucun de ces enchaînements n'est codé.

### Des tools génériques

Claude Code dispose de `bash`, `read`, `write`, `edit`, `glob`, `grep`. Il n'a **pas** de tool « refactoriser » ou « installer les dépendances » : il y arrive avec les tools de base, y compris dans des cas que personne n'avait prévus.

Autre exemple du cours, un agent vidéo : `bash` (pour FFmpeg), `generate_image`, `text_to_speech`, `post_media`. Il peut créer et publier une vidéo d'un trait, ou montrer d'abord une image et attendre l'accord de l'utilisateur.

> ⚠️ Générique ne veut pas dire sans limites : `bash` peut tout faire, y compris des dégâts. 📖 Tester en sandbox, et prévoir garde-fous et condition d'arrêt (nombre maximum d'itérations).

## Environment inspection

Après une action, Claude ne sait pas ce qui s'est passé si rien ne le lui montre.

```mermaid
flowchart LR
    O["Observer"] --> A["Agir"] --> V["Vérifier<br/>le résultat"]
    V -->|"Pas bon"| O
    V -->|"Bon"| F["Terminé"]
```

| Contexte             | Comment Claude observe                                                               |
| -------------------- | ------------------------------------------------------------------------------------ |
| Computer use         | Une capture d'écran après chaque clic ou saisie                                      |
| Modification de code | **Lire le fichier avant** de l'éditer                                                |
| Appel d'API          | Vérifier que la réponse contient les données attendues                               |
| Création de vidéo    | Sous-titres horodatés avec whisper.cpp, captures à intervalles réguliers avec FFmpeg |

On peut le demander dans le **system prompt** : « après avoir généré la vidéo, extrais des captures et compare-les à la demande ».

**Ce que ça apporte :** suivre l'avancement, détecter les erreurs, contrôler la qualité avant de conclure, changer d'approche si besoin.

## Workflows vs agents

|                            | Workflow                    | Agent                                   |
| -------------------------- | --------------------------- | --------------------------------------- |
| **Fiabilité**              | Plus élevée, tâches ciblées | Taux de réussite plus faible            |
| **Test et évaluation**     | Simples : étapes connues    | Difficiles : étapes variables           |
| **Flexibilité**            | Faible : un type de tâche   | Forte : cas non prévus                  |
| **Expérience utilisateur** | Entrées contraintes         | Libre, l'agent peut poser des questions |
| **Travail en amont**       | Plus de conception          | Surtout les tools et les garde-fous     |

**La recommandation du cours :** workflow dès que possible, agent seulement si c'est nécessaire. Les utilisateurs veulent un produit qui marche, pas un agent sophistiqué.

### Comment choisir

```mermaid
flowchart TD
    A{"Un seul appel<br/>suffit ?"} -->|"Oui"| B["Un bon prompt"]
    A -->|"Non"| C{"Étapes connues<br/>à l'avance ?"}
    C -->|"Non"| D["Agent"]
    C -->|"Oui"| E{"Quelle forme ?"}
    E -->|"Étapes dépendantes"| F["Chaining"]
    E -->|"Analyses indépendantes"| G["Parallelization"]
    E -->|"Types de demandes différents"| H["Routing"]
    E -->|"Sortie à noter et corriger"| I["Evaluator-optimizer"]
```

Les patterns se combinent : un router peut envoyer vers une chaîne, dont une étape est parallélisée.

---

## Questions de vérification

**Q1.** Qu'est-ce qui distingue un workflow d'un agent ?

<details><summary>Réponse</summary>Qui décide des étapes : ton code pour un workflow, Claude pour un agent.</details>

**Q2.** Un système boucle jusqu'à ce qu'un grader accepte la sortie. Est-ce forcément un agent ?

<details><summary>Réponse</summary>Non. Si la boucle est codée à l'avance, c'est un workflow de type evaluator-optimizer.</details>

**Q3.** Tu dois évaluer un contrat sous trois angles sans lien entre eux : juridique, financier, sécurité. Quel pattern ?

<details><summary>Réponse</summary>Parallelization : trois analyses indépendantes, puis une agrégation.</details>

**Q4.** Claude oublie régulièrement 2 contraintes sur 10 dans un long prompt. Que faire ?

<details><summary>Réponse</summary>Chaining : générer d'abord, puis réviser avec un second appel centré sur les contraintes.</details>

**Q5.** Quelle différence entre routing et parallelization ?

<details><summary>Réponse</summary>Le routing envoie l'entrée vers un seul chemin. La parallelization lance toutes les sous-tâches et agrège les résultats.</details>

**Q6.** Un support client reçoit des remboursements, des bugs et des questions commerciales. Quel pattern, et à quelle condition ?

<details><summary>Réponse</summary>Routing, à condition que les catégories soient nettes et que Claude les reconnaisse de façon fiable.</details>

**Q7.** Pour un agent de code, vaut-il mieux une tool <code>refactor_code</code> ou <code>read</code> + <code>edit</code> + <code>bash</code> ?

<details><summary>Réponse</summary>Les tools génériques : elles se combinent et couvrent des cas non prévus.</details>

**Q8.** Un agent modifie un fichier et casse une fonction existante. Quelle étape manquait probablement ?

<details><summary>Réponse</summary>L'environment inspection : lire le fichier avant de l'éditer, puis vérifier le résultat, par exemple avec les tests.</details>

**Q9.** Une facture suit toujours les mêmes étapes : extraire, valider, enregistrer. Workflow ou agent ?

<details><summary>Réponse</summary>Workflow (chaining) : les étapes sont connues. Un agent serait moins prévisible et plus difficile à tester, sans rien apporter.</details>

**Q10.** Pourquoi un agent est-il plus difficile à évaluer ?

<details><summary>Réponse</summary>La suite d'étapes n'est pas connue d'avance et peut changer d'une exécution à l'autre.</details>

---

## Pour aller plus loin (hors leçons)

- 📖 **Orchestrator-workers**, un cinquième pattern absent des leçons : un Claude central découpe la tâche **pendant l'exécution**, délègue à d'autres appels, puis assemble. Différence avec la parallelization : les sous-tâches ne sont pas fixées dans ton code. Exemple : une modification qui touche un nombre inconnu de fichiers.
- 📖 **Commencer simple :** un seul appel bien conçu suffit souvent. N'ajouter de la complexité que si le gain se mesure, avec les [evals](../02-prompt-evaluation/prompt-evaluation.md) du module 02.
- 📖 **Erreurs cumulées :** un agent coûte plus cher, et une erreur au début se propage aux étapes suivantes.
- 📖 **Soigner les tools autant que les prompts :** exemples, cas limites, paramètres difficiles à mal utiliser. Anthropic a par exemple supprimé des erreurs en imposant des chemins de fichiers absolus.

## Sources

- Leçons du module : <https://academy.claude.com/courses/building-with-the-claude-api/agents-and-workflows> et les six suivantes
- Building effective agents : <https://www.anthropic.com/research/building-effective-agents>
