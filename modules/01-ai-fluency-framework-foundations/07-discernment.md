# Deep Dive 2: Effective prompting techniques

> **Cours :** AI Fluency: Framework & Foundations (Anthropic Academy)
> **Leçon :** [Effective prompting techniques](#effective-prompting-techniques)
> **Objectif certification :** Claude Certified Architect – Foundations

**Marqueurs :** 📖 = hors leçon, tiré d'une source citée en bas. 💡 = exemple ou conseil ajouté pour cette fiche.

---

## À retenir

1. **Prompt engineering** = concevoir des instructions efficaces pour une IA. Il mêle communication humaine classique et particularités de l'IA.
2. Six techniques : **contexte, exemples, contraintes, étapes, réflexion d'abord, rôle ou ton**.
3. L'« arme secrète » du cours : demander à l'IA **d'améliorer ton prompt**.
4. Le prompting est **itératif** : le premier jet est rarement le bon.

---

## Effective prompting techniques

| # | Technique | Exemple 💡 |
|---|---|---|
| 1 | **Give context** : quoi, pourquoi, quel arrière-plan | « Je prépare une démo pour des artisans qui n'ont jamais utilisé d'IA. » |
| 2 | **Show examples** : montrer le style ou le format | « Voici deux descriptions de produit réussies : … » |
| 3 | **Specify constraints** : format, longueur, exigences | « 100 mots maximum, sans jargon, en JSON. » |
| 4 | **Break complex tasks into steps** : guider étape par étape | « 1. Extrais les dates. 2. Trie-les. 3. Signale les conflits. » |
| 5 | **Ask the AI to think first** : laisser travailler le raisonnement | « Analyse les options avant de recommander. » |
| 6 | **Define the AI's role or tone** : façon de communiquer | « Réponds comme un expert UX. » |

**Ne pas confondre 4 et 5 :** en 4, **tu** écris les étapes. En 5, tu laisses à l'IA la place de construire son raisonnement.

### Les six ensemble 💡

```text
Tu es consultant en sécurité, direct et factuel.               (6 rôle)
Nous ouvrons notre API à des partenaires le mois prochain.     (1 contexte)

1. Relève les risques dans la spec ci-dessous.                 (4 étapes)
2. Classe-les par gravité.
3. Propose une correction pour chacun.

Réfléchis aux scénarios d'attaque avant de répondre.           (5 réflexion)
Rends un tableau de 10 lignes maximum.                         (3 contraintes)
Exemple de ligne : « Token sans expiration | Élevée | 1 h »    (2 exemple)
```

### Quand la réponse déçoit

```mermaid
flowchart LR
    P["Prompt"] --> R["Réponse"] --> Q{"Satisfaisante ?"}
    Q -->|"Non"| D["Trouver ce qui manque<br/>parmi les 6 techniques"] --> P
    Q -->|"Oui"| S["Garder le prompt"]
    D -.->|"Bloqué ?"| A["Demander à l'IA<br/>d'améliorer le prompt"] -.-> P
```

Exemple 💡 : « Voici mon prompt et ta réponse. Il me fallait X. Que changer dans le prompt pour l'obtenir ? »

**Ce qui revient dans les prompts réussis :** une vue d'ensemble claire de la tâche, un format précisé, des contraintes explicites, l'arrière-plan utile.

### Lien avec Description 💡

| Composante | Techniques surtout concernées |
|---|---|
| Product | Contexte, exemples, contraintes |
| Process | Étapes, réflexion d'abord |
| Performance | Rôle ou ton |

### Questions de réflexion du cours

- Laquelle des six techniques t'aiderait le plus aujourd'hui ?
- Laquelle aurait sauvé un échange récent ?
- Quel lien vois-tu avec Description ?

---

## Questions de vérification

**Q1.** Cite les six techniques.
<details><summary>Réponse</summary>Contexte, exemples, contraintes, étapes, réflexion d'abord, rôle ou ton.</details>

**Q2.** Claude a compris la tâche, mais le format varie d'une réponse à l'autre. Quelles techniques d'abord ?
<details><summary>Réponse</summary>Montrer des exemples et préciser les contraintes de format.</details>

**Q3.** Quelle est l'« arme secrète » du cours ?
<details><summary>Réponse</summary>Demander à l'IA elle-même d'aider à améliorer le prompt.</details>

**Q4.** Qu'est-ce que le few-shot prompting ?
<details><summary>Réponse</summary>Donner quelques exemples du couple entrée-sortie attendu. C'est la technique « Show examples ».</details>

**Q5.** Un premier prompt donne un résultat moyen. Est-ce un échec ?
<details><summary>Réponse</summary>Non. Le prompting est itératif : on corrige à partir du résultat.</details>

---

## Pour aller plus loin (hors leçon)

- 📖 Vocabulaire officiel : **few-shot / n-shot** = donner N exemples ; **chain-of-thought** = demander un travail étape par étape.
- 💡 Version API et mesurée de ces techniques : [Prompt Engineering Techniques](../03-prompt-engineering-techniques/prompt-engineering.md). Pour noter un prompt plutôt que le juger à l'œil : [Prompt Evaluation](../02-prompt-evaluation/prompt-evaluation.md).

## Sources

- Effective prompting techniques : <https://academy.claude.com/courses/ai-fluency-framework-foundations/effective-prompting-techniques>
- 📖 Glossaire officiel du cours (PDF) : <https://assets.claude.com/4396730ed190e691a3712cf2fd6bfe35509deca2.pdf>
