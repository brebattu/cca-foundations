# Deep Dive 1: What is Generative AI?

> **Cours :** AI Fluency: Framework & Foundations (Anthropic Academy)
> **Leçons :** [Generative AI fundamentals](#generative-ai-fundamentals) · [Capabilities & limitations](#capabilities--limitations)
> **Objectif certification :** Claude Certified Architect – Foundations

**Marqueurs :** 📖 = hors leçon, tiré d'une source citée en bas. 💡 = exemple ou conseil ajouté pour cette fiche.

---

## À retenir

1. L'IA générative **crée** du contenu. L'IA traditionnelle analyse ou classe l'existant.
2. Trois causes : l'architecture **transformer**, de grandes quantités de **texte numérique**, la **puissance de calcul**.
3. Deux étapes d'entraînement : **pre-training** (prédire la suite) puis **fine-tuning** (suivre des instructions, être utile).
4. Le modèle **génère** sa réponse, il ne va pas la chercher dans une base.
5. **Context window** = mémoire de travail. Ce qui n'y est pas n'est pas pris en compte.
6. Quatre limites : **knowledge cutoff**, **hallucinations**, **context window**, **raisonnement complexe**.

---

## Generative AI fundamentals

| | IA traditionnelle | IA générative |
|---|---|---|
| Fait quoi | Analyse, classe | Crée du contenu |
| Exemple du cours | Classer un e-mail en spam | Écrire l'e-mail |

### Ce qui l'a rendue possible

1. **Le transformer.** 📖 Architecture de 2017 : elle traite le texte en parallèle et relie des mots éloignés dans un long passage.
2. **Les données :** de très grands volumes de texte numérique.
3. **Le calcul :** la puissance nécessaire pour entraîner sur ce texte.

📖 **Scaling laws :** les performances progressent de façon prévisible avec la taille, les données et le calcul. Des **capacités émergentes** peuvent apparaître à certains seuils.

### L'entraînement

```mermaid
flowchart LR
    T["Texte en<br/>grande quantité"] --> P["Pre-training<br/>prédire la suite"] --> B["Modèle qui connaît<br/>les motifs du langage"] --> F["Fine-tuning<br/>suivre des instructions"] --> A["Assistant utile"]
```

### À l'utilisation

- La réponse est produite au fur et à mesure, à partir du prompt. C'est pourquoi une réponse peut être fluide **et** fausse.
- La context window contient la conversation et les documents fournis. Un outil comme la recherche web permet d'y faire entrer des informations extérieures.

## Capabilities & limitations

**Points forts :** polyvalence sur les tâches de langage, suivi de la conversation, passage d'une tâche à l'autre sans réentraînement, connexion à des outils externes.

| Limite | Ce que c'est | Parade 💡 | Fiche liée |
|---|---|---|---|
| **Knowledge cutoff** | Aucune connaissance intégrée après une certaine date | Recherche web, documents fournis | [Web search tool](../04-tool-use-with-claude/tool-use-with-claude.md#the-web-search-tool) |
| **Hallucination** | Information fausse, énoncée avec assurance | Sources, citations, vérification | [Citations](../06-features-of-claude/features-of-claude.md#citations) |
| **Context window** | Quantité d'information limitée | Ne fournir que l'utile, RAG | [RAG](../05-rag-and-agentic-search/rag-and-agentic-search.md) |
| **Raisonnement complexe** | Erreurs sur les problèmes à plusieurs étapes | Découper, laisser réfléchir | [Extended thinking](../06-features-of-claude/features-of-claude.md#extended-thinking) |

**La conclusion du cours :** les meilleurs résultats combinent les deux. L'humain apporte l'esprit critique, le jugement, la créativité et le contrôle éthique.

### Questions de réflexion du cours

- Connaître le pre-training et le fine-tuning change-t-il ta façon d'utiliser ces systèmes ?
- Quelles questions éthiques cela soulève-t-il ?

---

## Questions de vérification

**Q1.** Un filtre anti-spam classique est-il une IA générative ?
<details><summary>Réponse</summary>Non : il classe un contenu existant, il n'en crée pas.</details>

**Q2.** Quelle est la différence entre pre-training et fine-tuning ?
<details><summary>Réponse</summary>Le pre-training apprend les motifs du langage en prédisant la suite. Le fine-tuning apprend à suivre des instructions et à être utile.</details>

**Q3.** Claude donne une référence d'article précise, mais inexistante. Comment s'appelle cette limite, et pourquoi arrive-t-elle ?
<details><summary>Réponse</summary>Une hallucination. Le modèle génère un texte plausible, il ne consulte pas une base de références.</details>

**Q4.** Claude ignore un événement de la semaine dernière. Quelle limite, quelle parade ?
<details><summary>Réponse</summary>Le knowledge cutoff. Donner l'information dans le prompt ou activer la recherche web.</details>

**Q5.** Cite les trois facteurs qui ont permis les LLM.
<details><summary>Réponse</summary>L'architecture transformer, les données textuelles, la puissance de calcul.</details>

---

## Pour aller plus loin (hors leçon)

Autres termes du glossaire officiel :

- 📖 **Parameters :** les valeurs numériques qui déterminent comment le modèle traite le langage. Des milliards dans les LLM modernes.
- 📖 **Temperature :** règle le caractère aléatoire des réponses. Voir la fiche [Temperature](../01-building-with-the-claude-api/temperature.md), qui précise les restrictions sur les modèles récents.
- 📖 **RAG :** relier le modèle à des sources externes pour améliorer l'exactitude.
- 📖 **Bias :** tendance systématique qui favorise ou défavorise un groupe ou un point de vue, souvent héritée des données.

## Sources

- Generative AI fundamentals : <https://academy.claude.com/courses/ai-fluency-framework-foundations/generative-ai-fundamentals>
- Capabilities & limitations : <https://academy.claude.com/courses/ai-fluency-framework-foundations/capabilities-limitations>
- 📖 Glossaire officiel du cours (PDF) : <https://assets.claude.com/4396730ed190e691a3712cf2fd6bfe35509deca2.pdf>
