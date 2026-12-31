# Discernment

> **Cours :** AI Fluency: Framework & Foundations (Anthropic Academy)
> **Leçon :** [A closer look at Discernment](#a-closer-look-at-discernment)
> **Objectif certification :** Claude Certified Architect – Foundations

**Marqueurs :** 📖 = hors leçon, tiré d'une source citée en bas. 💡 = exemple ou conseil ajouté pour cette fiche.

---

## À retenir

1. **Discernment** = évaluer avec un regard critique ce que l'IA produit, comment elle y arrive et comment elle se comporte.
2. C'est le pendant de **Description** : mêmes composantes, Product, Process, Performance.
3. **Product** : exactitude, pertinence, cohérence, adéquation. **Process** : logique du raisonnement. **Performance** : style d'échange.
4. Même un modèle avancé a besoin d'un contrôle humain.

---

## A closer look at Discernment

| Composante | Tu évalues | Signaux d'alerte |
|---|---|---|
| **Product** | La qualité de la sortie | Fait inexact, hors sujet, incohérence, ton inadapté |
| **Process** | La façon d'y arriver | Erreur de logique, oubli d'une partie de la demande, raisonnement inapproprié |
| **Performance** | Le comportement pendant l'échange | Trop long, trop complaisant 💡, ne pose pas les bonnes questions |

> **Piège :** un résultat juste peut venir d'un raisonnement faux. Product passe, Process échoue, et l'erreur reviendra sur un autre cas. 💡

### Diagnostiquer, puis corriger 💡

```mermaid
flowchart TD
    A{"Où est le problème ?"} -->|"Le contenu"| B["Product"] --> B1["Préciser format, public,<br/>critères"]
    A -->|"Le raisonnement"| C["Process"] --> C1["Imposer une méthode<br/>ou des étapes"]
    A -->|"L'attitude"| D["Performance"] --> D1["Redéfinir le comportement<br/>attendu"]
```

La composante en défaut indique quelle partie de la description reprendre.

### Exercice du cours : Expert Discernment

1. Prendre un sujet que tu **connais bien**.
2. Dans un nouveau chat, demander trois explications différentes d'un même aspect.
3. Évaluer chacune selon Product, Process et Performance.
4. Désigner la plus forte et la plus faible, puis faire améliorer la faible.
5. Observer à quoi ton expertise a servi.

### Questions de réflexion du cours

- Quelle composante est la plus difficile à appliquer ?
- Comment Discernment et Description se complètent-ils ?
- Quels signaux montrent qu'une sortie demande plus d'attention ?

💡 Pour la dernière : chiffres ou citations sans source, sujet récent, domaine que tu connais mal, enjeu élevé, réponse très assurée sur un point discutable.

---

## Questions de vérification

**Q1.** La réponse est exacte, mais Claude a ignoré la moitié du document. Quelle composante ?
<details><summary>Réponse</summary>Process : c'est un défaut d'attention dans la façon de travailler.</details>

**Q2.** Le résumé contient une date fausse. Quelle composante ?
<details><summary>Réponse</summary>Product : l'exactitude de la sortie.</details>

**Q3.** Claude approuve toutes tes idées alors que tu voulais une critique. Quelle composante ?
<details><summary>Réponse</summary>Performance : son comportement ne convient pas au besoin.</details>

**Q4.** Pourquoi l'exercice demande-t-il un sujet que tu maîtrises ?
<details><summary>Réponse</summary>L'expertise permet de voir les erreurs plausibles. Sans elle, une réponse fluide paraît juste.</details>

**Q5.** Discernment intervient-il seulement à la fin ?
<details><summary>Réponse</summary>Non. Il forme une boucle continue avec Description.</details>

---

## Pour aller plus loin (hors leçon)

- 💡 Dans une application, Discernment s'automatise en partie avec des **graders** : voir [Prompt Evaluation](../02-prompt-evaluation/prompt-evaluation.md).
- 📖 Le résumé de Ringling College définit Process Discernment un peu autrement : juger si la **collaboration** est productive. Le cours et le glossaire visent la façon dont l'IA est arrivée au résultat.

## Sources

- A closer look at Discernment : <https://academy.claude.com/courses/ai-fluency-framework-foundations/a-closer-look-at-discernment>
- 📖 Glossaire officiel du cours (PDF) : <https://assets.claude.com/4396730ed190e691a3712cf2fd6bfe35509deca2.pdf>
- 📖 Résumé du framework, Ringling College : <https://ringling.libguides.com/ai/framework>
