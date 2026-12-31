# Description

> **Cours :** AI Fluency: Framework & Foundations (Anthropic Academy)
> **Leçon :** [A closer look at Description](#a-closer-look-at-description)
> **Objectif certification :** Claude Certified Architect – Foundations

**Marqueurs :** 📖 = hors leçon, tiré d'une source citée en bas. 💡 = exemple ou conseil ajouté pour cette fiche.

---

## À retenir

1. **Description** = communiquer avec l'IA pour créer un bon cadre de travail. C'est plus large qu'écrire un prompt.
2. **Product** : ce que tu veux. **Process** : comment l'IA doit s'y prendre. **Performance** : comment elle doit se comporter.
3. Le process compte parfois autant que le résultat visé.
4. L'IA ne lit pas dans tes pensées : la qualité dépend souvent de la clarté de la demande.
5. C'est un partenaire interactif, pas une base de données ni un distributeur automatique.

---

## A closer look at Description

| Composante | Tu précises | Exemple 💡 |
|---|---|---|
| **Product** | Sortie, format, public, style | « Un résumé d'une page pour un client non technique » |
| **Process** | Méthode, étapes, ordre | « Liste d'abord les risques, puis classe-les, puis rédige » |
| **Performance** | Comportement pendant l'échange | « Sois concis et conteste mes hypothèses » |

> **Piège :** Performance ne veut pas dire « qualité du résultat » ou « vitesse ». C'est le **comportement** de l'IA : concise ou détaillée, critique ou encourageante.

### Avant / après 💡

```text
Avant : Parle-moi de notre architecture.
```

```text
Après :
Rédige une note d'une page sur l'architecture décrite ci-dessous,
pour un directeur financier.                                      ← Product
Repère d'abord les trois postes de coût, puis explique chacun.    ← Process
Si une information manque, demande-la au lieu de la supposer.     ← Performance
```

### Exercice du cours : Bad Prompt Makeover

1. Demander à Claude de mauvais prompts à améliorer.
2. Corriger chacun avec les trois composantes.
3. Comparer avant et après avec Claude : qu'est-ce qui change dans sa réponse ?
4. Après environ 5 minutes, inverser les rôles et observer ce que Claude ajoute et comment il l'organise.

### Questions de réflexion du cours

- Quelle composante oublies-tu le plus souvent ?
- Reprends un échange décevant : quelle description l'aurait amélioré ?

---

## Questions de vérification

**Q1.** « Réponds en tableau de trois colonnes. » Quelle composante ?
<details><summary>Réponse</summary>Product : c'est le format de la sortie.</details>

**Q2.** « Compare les options avant de conclure. » Quelle composante ?
<details><summary>Réponse</summary>Process : c'est la méthode à suivre.</details>

**Q3.** « Joue l'avocat du diable. » Quelle composante ?
<details><summary>Réponse</summary>Performance : c'est le comportement attendu.</details>

**Q4.** Dans un system prompt de chatbot, quelle composante prend une place particulière, et pourquoi ?
<details><summary>Réponse</summary>Performance : en mode Agency, tu définis un comportement pour des échanges que tu ne verras pas.</details>

**Q5.** Pourquoi le cours refuse-t-il l'image du distributeur automatique ?
<details><summary>Réponse</summary>Parce que l'échange est interactif : on précise, on corrige, on collabore.</details>

---

## Pour aller plus loin (hors leçon)

💡 Côté API, le **system prompt** porte souvent Performance, et le message utilisateur porte Product et Process. Ce n'est pas une règle. Pour la rédaction détaillée, voir [Prompt Engineering Techniques](../03-prompt-engineering-techniques/prompt-engineering.md).

## Sources

- A closer look at Description : <https://academy.claude.com/courses/ai-fluency-framework-foundations/a-closer-look-at-description>
