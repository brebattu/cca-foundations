# cca-foundations

Préparation à la certification **Claude Certified Architect – Foundations** (Anthropic).

Ce dépôt réunit mes notes de cours, mes exercices et des projets d'entraînement construits avec l'API Claude.

> Notes personnelles, rédigées avec mes propres mots. Ce ne sont pas des supports officiels d'Anthropic.

---

## Structure

```
cca-foundations/
├── README.md
├── cours/                 # une fiche .md par leçon, regroupées par module
│   └── 01-building-with-the-claude-api/
│       ├── README.md      # index des leçons du module + statut
│       └── accessing-the-api.md
├── exercices/             # mêmes noms de modules que cours/
│   └── 01-building-with-the-claude-api/
│       └── 01-<exercice>/
│           ├── README.md  # énoncé
│           └── solution/
├── projets/               # projets d'entraînement multi-modules
│   └── <nom-projet>/
│       ├── README.md      # pitch, specs, critères de réussite
│       ├── src/
│       └── tests/
├── revisions/
│   ├── fiches-synthese.md # blocs « À retenir » de toutes les leçons
│   ├── quiz.md            # questions type examen
│   └── glossaire.md
├── .env.example
└── .gitignore
```

## Conventions

- **Modules** : préfixe numéroté `NN-nom-du-module`, identique dans `cours/` et `exercices/`.
- **Fiches de cours** : nom de la leçon en kebab-case (`accessing-the-api.md`). Chaque fiche suit le même plan :
  1. **À retenir** : 3 à 7 points clés ;
  2. **Contenu** : explications et schémas Mermaid ;
  3. **Questions de vérification** : réponses repliées dans des balises `<details>` ;
  4. **Pour aller plus loin** : compléments hors leçon, si besoin.
- **Exercices** : un dossier par exercice, avec énoncé et solution séparés.
- **Projets** : chaque projet a un README avec les modules qu'il mobilise.

## Progression

| #   | Module                       | Cours                                           | Exercices                                               | Statut   |
| --- | ---------------------------- | ----------------------------------------------- | ------------------------------------------------------- | -------- |
| 01  | Building with the Claude API | [cours](cours/01-building-with-the-claude-api/) | [exercices](exercices/01-building-with-the-claude-api/) | En cours |
| 02  | _à compléter_                |                                                 |                                                         |          |

## Projets d'entraînement

| Projet        | Modules mobilisés | Statut |
| ------------- | ----------------- | ------ |
| [1929-carte-bourguignon](projets/1929-carte-bourguignon/) | 01 – Building with the Claude API | En cours (étapes 1-2) |

## Clé API

Les exercices et projets appellent l'API Claude avec une clé créée dans la [Console Claude](https://platform.claude.com/).

```bash
cp .env.example .env   # puis renseigner ANTHROPIC_API_KEY
```

**Le fichier `.env` n'est jamais commité** (il est listé dans `.gitignore`).

## Ressources

- [Anthropic Academy](https://anthropic.skilljar.com/)
- [Documentation API Claude](https://platform.claude.com/docs)
- [SDK officiels](https://platform.claude.com/docs/en/api/client-sdks)
