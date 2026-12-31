# Delegation

> **Cours :** AI Fluency: Framework & Foundations (Anthropic Academy)
> **Leçons :** [A closer look at Delegation](#a-closer-look-at-delegation) · [Project planning and Delegation](#project-planning-and-delegation)
> **Objectif certification :** Claude Certified Architect – Foundations

**Marqueurs :** 📖 = hors leçon, tiré d'une source citée en bas. 💡 = exemple ou conseil ajouté pour cette fiche.

---

## À retenir

1. **Delegation** = décider ce que tu fais seul, avec l'IA, ou ce que l'IA fait seule.
2. Trois composantes, dans cet ordre : **Problem Awareness**, **Platform Awareness**, **Task Delegation**.
3. Le problème d'abord, l'IA ensuite : clarifie l'objectif **avant** d'ouvrir un chat.
4. Il faut à la fois l'**expertise du domaine** et la connaissance des capacités de l'IA.
5. Le but n'est pas de tout automatiser, mais de trouver la meilleure répartition pour chaque tâche.

---

## A closer look at Delegation

```mermaid
flowchart LR
    P["1. Problem Awareness<br/>Quel but ? Quel travail ?"] --> L["2. Platform Awareness<br/>Que sait faire chaque IA ?"] --> T["3. Task Delegation<br/>Qui fait quoi ?"]
    T --> H["Humain seul"]
    T --> C["Ensemble"]
    T --> I["IA seule"]
```

| Composante | Ce que tu dois savoir | Erreur typique 💡 |
|---|---|---|
| **Problem Awareness** | Ton objectif et le travail pour l'atteindre | Demander « fais-moi une présentation » sans savoir pour qui |
| **Platform Awareness** | Ce que les différents systèmes savent et ne savent pas faire | Demander des chiffres du jour à un modèle sans recherche web |
| **Task Delegation** | La répartition selon les forces de chacun | Déléguer la décision finale, garder la mise en forme |

📖 Côté plateforme, le framework cite aussi le budget, les contraintes d'exploitation et la réglementation.

### Exercice du cours : analyser une tâche avec Claude

1. Choisir une petite tâche : un e-mail, le plan d'une présentation, une réunion.
2. La présenter à Claude et lui demander un plan de délégation. Exemple 💡 :

```text
Je dois [tâche]. Aide-moi à construire un plan de délégation :
quelles parties te confier, lesquelles garder ?
Pose-moi d'abord des questions sur mon objectif.
```

3. Discuter : à quoi ressemble un bon résultat ? Quel travail faut-il ? Quelles parties exigent expertise, créativité ou jugement humain ?
4. Écrire un plan simple.

Le cours insiste sur une vraie conversation, pas un échange de listes.

**Questions de réflexion :** comment aurais-tu abordé autrement un projet IA récent ? Quelles tâches gagneraient le plus à une collaboration ?

## Project planning and Delegation

La leçon lance le **projet fil rouge**, réutilisé jusqu'à Diligence.

**1. Choisir un projet.** Environ une heure, plusieurs types de tâches, un sujet qui compte pour toi.

| Catégorie | Idées du cours |
|---|---|
| Communication | Présentation, série de posts, proposition, bio |
| Recherche | Synthèse d'une technologie, analyse de données, comparaison d'options |
| Création | Plan de nouvelle, structure de site, concept de produit |
| Apprentissage | Plan d'étude, tutoriel, support de révision |

**2. Définir la vision.** Demander à Claude de te questionner jusqu'à pouvoir dire ce qu'est un succès.

**3. Découper et répartir.** Pour chaque tâche : compétences nécessaires, part humaine, part IA, part commune. Exemple 💡 :

| Tâche | Qui | Pourquoi |
|---|---|---|
| Choisir le message central | Humain | Dépend de ton objectif |
| Trouver des angles | Ensemble | L'IA propose, tu tries |
| Écrire le premier jet | IA | Rapide, facile à corriger |
| Vérifier les chiffres | Humain | Risque d'hallucination |

**4. Garder le plan.** Il sert dans [The Description-Discernment loop](08-the-description-discernment-loop.md).

**Questions de réflexion :** qu'as-tu découvert pendant la planification ? Quelle sera la partie la plus difficile ? Que te manque-t-il pour mieux déléguer ?

---

## Questions de vérification

**Q1.** Quelles sont les trois composantes de Delegation ?
<details><summary>Réponse</summary>Problem Awareness, Platform Awareness, Task Delegation.</details>

**Q2.** Une équipe choisit un modèle, puis cherche à quoi il pourrait servir. Quelle composante a été sautée ?
<details><summary>Réponse</summary>Problem Awareness : l'objectif et le travail à faire viennent avant l'IA.</details>

**Q3.** Savoir qu'un modèle ne peut pas consulter une base interne sans outil relève de quelle composante ?
<details><summary>Réponse</summary>Platform Awareness.</details>

**Q4.** Une bonne délégation confie-t-elle le maximum à l'IA ?
<details><summary>Réponse</summary>Non. Elle cherche la répartition la plus efficace, tâche par tâche.</details>

**Q5.** Pourquoi l'expertise du domaine reste-t-elle nécessaire ?
<details><summary>Réponse</summary>Pour définir un bon résultat, repérer ce qui demande un jugement humain et évaluer la sortie.</details>

---

## Pour aller plus loin (hors leçon)

📖 Le résumé publié par Ringling College nomme la première composante **Goal and Task Awareness**. Le cours et son glossaire disent **Problem Awareness** : c'est ce terme qu'il faut retenir.

## Sources

- A closer look at Delegation : <https://academy.claude.com/courses/ai-fluency-framework-foundations/a-closer-look-at-delegation>
- Project planning and Delegation : <https://academy.claude.com/courses/ai-fluency-framework-foundations/project-planning-and-delegation>
- 📖 Glossaire officiel du cours (PDF) : <https://assets.claude.com/4396730ed190e691a3712cf2fd6bfe35509deca2.pdf>
- 📖 Résumé du framework, Ringling College : <https://ringling.libguides.com/ai/framework>
