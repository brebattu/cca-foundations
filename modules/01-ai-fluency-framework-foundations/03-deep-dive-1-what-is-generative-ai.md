# The AI Fluency Framework

> **Cours :** AI Fluency: Framework & Foundations (Anthropic Academy)
> **Leçons :** [Why do we need AI Fluency?](#why-do-we-need-ai-fluency) · [The 4D Framework](#the-4d-framework)
> **Objectif certification :** Claude Certified Architect – Foundations

**Marqueurs :** 📖 = hors leçon, tiré d'une source citée en bas. 💡 = exemple ou conseil ajouté pour cette fiche.

---

## À retenir

1. Trois modes d'interaction : **Automation** (l'IA exécute), **Augmentation** (on travaille ensemble), **Agency** (l'IA agit seule pour toi).
2. Ce qui change en Agency : tu configures des **connaissances et un comportement**, pas une action précise.
3. **Delegation** : qui fait quoi. **Description** : bien communiquer. **Discernment** : bien évaluer. **Diligence** : assumer la responsabilité.
4. Les 4D s'appliquent dans **les trois modes**.

---

## Why do we need AI Fluency?

L'AI Fluency réunit des compétences pratiques, des connaissances, des intuitions et des valeurs. Elle sert dans trois façons de travailler avec l'IA :

| Mode | Qui fait quoi | Exemples 📖 |
|---|---|---|
| **Automation** | Tu donnes une instruction, l'IA exécute la tâche | E-mail, résumé, code simple |
| **Augmentation** | Vous réfléchissez et produisez ensemble, par allers-retours | Article de recherche, code complexe |
| **Agency** | Tu configures l'IA pour qu'elle agisse seule plus tard, y compris avec d'autres personnes | Chatbot, tuteur, personnage de jeu |

```mermaid
flowchart TD
    A{"Qui réalise<br/>la tâche ?"} -->|"L'IA, sur une<br/>instruction précise"| B["Automation"]
    A -->|"Les deux,<br/>par itérations"| C["Augmentation"]
    A -->|"L'IA, seule, selon le<br/>comportement configuré"| D["Agency"]
```

📖 Un même projet passe souvent d'un mode à l'autre.

> 💡 **Lien avec la certification :** ne pas confondre avec *workflow* et *agent* du cours [Agents and workflows](../09-agents-and-workflows/agents-and-workflows.md). Ici on décrit la relation entre l'humain et l'IA. Là-bas, on décrit qui choisit les étapes, le code ou Claude.

## The 4D Framework

| Compétence | Question à se poser | Trois composantes |
|---|---|---|
| **[Delegation](04-delegation.md)** | Que faire avec l'IA, que faire moi-même ? | Problem Awareness, Platform Awareness, Task Delegation |
| **[Description](05-description.md)** | Ai-je dit clairement ce que je veux ? | Product, Process, Performance |
| **[Discernment](07-discernment.md)** | Est-ce que le résultat est bon ? | Product, Process, Performance |
| **[Diligence](09-diligence.md)** | Puis-je en répondre ? | Creation, Transparency, Deployment |

Description et Discernment ont les **mêmes trois composantes** : ce que tu décris d'un côté, tu l'évalues de l'autre.

### Exercice du cours : appliquer les 4D

Choisir un scénario et le passer aux quatre D.

| | E-mails marketing | Analyse d'un gros dataset | Personnages de fiction |
|---|---|---|---|
| **Delegation** | Que garder, que partager ? | Comment répartir l'analyse ? | Quels éléments explorer avec l'IA ? |
| **Description** | Ton, but, critères de succès | Contexte de la question de recherche | L'univers de l'histoire |
| **Discernment** | Selon quels critères juger les brouillons ? | Comment vérifier l'exactitude ? | Que garder, modifier, jeter ? |
| **Diligence** | Transparence, responsabilité | Éthique de la publication | Comment mentionner l'IA ? |

### Questions de réflexion du cours

- Quel D maîtrises-tu le mieux ? Lequel est à travailler ?
- Dans quelle interaction récente le framework t'aurait-il aidé ?
- Quelles compétences amélioreraient le plus ton travail ?

---

## Questions de vérification

**Q1.** Tu demandes à Claude de traduire un paragraphe. Quel mode ?
<details><summary>Réponse</summary>Automation : une tâche précise, une instruction, une exécution.</details>

**Q2.** Tu écris le system prompt d'un assistant qui répondra à tes clients. Quel mode ?
<details><summary>Réponse</summary>Agency : tu configures un comportement pour des échanges futurs auxquels tu ne participeras pas.</details>

**Q3.** Tu construis un plan d'architecture avec Claude en plusieurs échanges. Quel mode ?
<details><summary>Réponse</summary>Augmentation : vous réfléchissez ensemble, par itérations.</details>

**Q4.** Quelles compétences partagent les composantes Product, Process, Performance ?
<details><summary>Réponse</summary>Description et Discernment.</details>

**Q5.** Les 4D ne concernent-ils que l'Augmentation ?
<details><summary>Réponse</summary>Non, ils s'appliquent aux trois modes.</details>

## Sources

- Why do we need AI Fluency? : <https://academy.claude.com/courses/ai-fluency-framework-foundations/why-do-we-need-ai-fluency>
- The 4D Framework : <https://academy.claude.com/courses/ai-fluency-framework-foundations/the-4d-framework>
- 📖 Résumé du framework, Ringling College : <https://ringling.libguides.com/ai/framework>
