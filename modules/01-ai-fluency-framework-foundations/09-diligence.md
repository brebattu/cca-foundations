# The Description-Discernment loop

> **Cours :** AI Fluency: Framework & Foundations (Anthropic Academy)
> **Leçon :** [The Description-Discernment loop](#the-description-discernment-loop-1)
> **Objectif certification :** Claude Certified Architect – Foundations

**Marqueurs :** 📖 = hors leçon, tiré d'une source citée en bas. 💡 = exemple ou conseil ajouté pour cette fiche.

---

## À retenir

1. Description et Discernment forment une **boucle** : décrire, évaluer, affiner, recommencer.
2. Quatre temps par tâche : **Describe, Discern, Refine, Integrate**.
3. **Integrate** revient à l'humain : ajouter son expertise, trier, assumer le résultat.
4. Objectif : un résultat que ni l'humain ni l'IA n'aurait obtenu seul.

---

## The Description-Discernment loop

Leçon pratique : on exécute le projet choisi dans [Delegation](04-delegation.md#project-planning-and-delegation).

**Étape 1. Relire le plan.** Vérifier la répartition humain, IA, commun, et l'ajuster.

**Étape 2. Préparer la description.**

- *Product* : format, style, longueur, niveau de détail ;
- *Process* : méthode ou étapes ;
- *Performance* : concis ou détaillé, critique ou encourageant, orienté idées ou analyse.

**Étape 3. Exécuter, tâche par tâche.**

```mermaid
flowchart LR
    D["1. Describe<br/>produit, process,<br/>performance"] --> E["2. Discern<br/>sortie, approche,<br/>comportement"]
    E -->|"À améliorer"| R["3. Refine<br/>feedback, description<br/>ajustée"] --> D
    E -->|"Satisfaisant"| I["4. Integrate<br/>expertise, tri,<br/>responsabilité"]
```

### Un tour de boucle 💡

| Temps | Exemple : note de cadrage |
|---|---|
| **Describe** | « Une page pour la direction, commence par les risques, sois direct » |
| **Discern** | Format correct, mais un risque est inventé et le ton est hésitant |
| **Refine** | « N'utilise que les risques du document joint. Supprime les formules prudentes. » |
| **Integrate** | Ajouter une contrainte interne que Claude ignorait, retirer un point, valider |

💡 Un feedback utile dit **ce qui** ne va pas et **ce qu'il faut** à la place. « Refais mieux » n'apprend rien au modèle.

### Questions de réflexion du cours

- Quelles descriptions ont donné les meilleurs résultats ?
- Qu'est-ce qui t'a demandé le plus d'effort, décrire ou évaluer ?
- En quoi l'exécution s'est-elle écartée du plan ?

---

## Questions de vérification

**Q1.** Quels sont les quatre temps de la boucle ?
<details><summary>Réponse</summary>Describe, Discern, Refine, Integrate.</details>

**Q2.** Quel temps ne se délègue pas, et pourquoi ?
<details><summary>Réponse</summary>Integrate : tu apportes ton expertise, tu tries et tu prends la responsabilité du résultat.</details>

**Q3.** Après trois tours, la même erreur revient. Que revoir ?
<details><summary>Réponse</summary>La description elle-même (process, contexte manquant), et peut-être la délégation : la tâche ne convient pas forcément à l'IA.</details>

**Q4.** Quel pattern de workflow ressemble à cette boucle ?
<details><summary>Réponse</summary>Evaluator-optimizer : produire, évaluer, corriger. Ici, l'évaluateur est un humain.</details>

---

## Pour aller plus loin (hors leçon)

💡 Voir [le pattern evaluator-optimizer](../09-agents-and-workflows/agents-and-workflows.md#le-pattern-evaluator-optimizer) : c'est la version codée de la boucle, avec un grader à la place de l'humain.

## Sources

- The Description-Discernment loop : <https://academy.claude.com/courses/ai-fluency-framework-foundations/the-description-discernment-loop>
