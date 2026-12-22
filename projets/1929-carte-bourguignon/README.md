# 1929-carte-bourguignon

Petit site autour de la gastronomie française, avec un **chatbot** pour échanger sur les plats, leurs régions, les recettes, les produits et les saveurs.

Clin d'œil à la _Carte gastronomique de la France_ d'A. Bourguignon (1929), qui sert de référence pour les régions et leurs spécialités.

> Projet d'entraînement de la préparation [cca-foundations](../../README.md). Usage local uniquement.

---

## Objectif pédagogique

Mettre en pratique les leçons du module **Building with the Claude API** sur un cas concret, en ajoutant une fonctionnalité à chaque leçon.

## Architecture

```mermaid
flowchart LR
    U["Navigateur<br/>IHM chat (CSR, 'use client')<br/>garde l'historique messages"] -->|"POST /api/chat<br/>{ messages }"| R["Next.js – Route Handler<br/>app/api/chat/route.ts"]
    R -->|"SDK TypeScript<br/>+ clé API (.env.local)"| A["API Anthropic<br/>/v1/messages"]
    A -->|"réponse"| R
    R -->|"flux NDJSON (streaming)"| U
```

- **IHM** : composants client (`'use client'`), exécutés dans le navigateur.
- **Backend** : un Route Handler Next.js, seul endroit qui connaît la clé API.
- **Multi-turn** : l'historique `messages` est conservé côté client et renvoyé en entier à chaque appel.
- **Pas d'export statique** (`output: 'export'`) : il supprimerait le serveur Next et donc le Route Handler.

## Stack

| Élément    | Choix                                                 |
| ---------- | ----------------------------------------------------- |
| Framework  | Next.js (App Router)                                  |
| Langage    | TypeScript                                            |
| SDK Claude | `@anthropic-ai/sdk`                                   |
| Données    | `data/regions.json` (régions → plats, produits, vins) |

## Structure

```
1929-carte-bourguignon/
├── app/
│   ├── page.tsx              # page d'accueil + carte
│   ├── components/
│   │   └── Chat.tsx          # 'use client' : saisie, liste des messages
│   └── api/
│       └── chat/
│           └── route.ts      # POST : appelle l'API Claude
├── lib/
│   └── prompts.ts            # system prompt
├── data/
│   └── regions.json          # données tirées de la carte
├── public/
│   └── carte-1929.png        # image de la carte (test local)
├── .env.example
├── .env.local                # non commité
└── README.md
```

## Feuille de route

| Étape | Fonctionnalité                                   | Notion du cours                  |
| ----- | ------------------------------------------------ | -------------------------------- |
| 1     | Envoyer une question, afficher la réponse        | Making a request                 |
| 2     | Conversation avec historique                     | Multi-turn conversations         |
| 3     | Personnalité « expert en gastronomie française » | System prompt                    |
| 4     | Affichage de la réponse mot par mot              | Streaming                        |
| 5     | Recette renvoyée dans un format structuré (JSON) | Sorties structurées              |
| 6     | Outil `plats_par_region` qui lit `regions.json`  | Tool use                         |
| 7     | Réponses appuyées sur les données de la carte    | Recherche dans ses données (RAG) |

Cocher au fur et à mesure :

- [x] Étape 1
- [x] Étape 2
- [x] Étape 3
- [x] Étape 4
- [ ] Étape 5
- [ ] Étape 6
- [ ] Étape 7

## Lancer le projet

```bash
npm install
cp .env.example .env.local   # puis renseigner la clé
npm run dev                  # http://localhost:3000
```

`.env.example` :

```
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-opus-5-5
```

`ANTHROPIC_MODEL` permet de changer de modèle sans toucher au code (ex. `claude-haiku-5-5`, beaucoup moins cher, pour les tests).

## Évaluer le prompt

Mode d'emploi complet (principe, options, lecture des résultats, coûts) : [evals/README.md](evals/README.md). Chaque run écrit un rapport HTML d'une page dans `evals/results/<variante>/report.html` (dossier ignoré par git).

```bash
npm run eval -- --dry-run                     # liste les jobs, aucun appel API
npm run eval -- --null-test                   # vérifie que le juge recale de mauvaises réponses
npm run eval -- --limit 5                     # pilote sur 5 cas
npm run eval                                  # run complet "baseline"
npm run eval -- --variant v2 --prompt evals/prompt-v2.txt --reps 3
npm run eval:compare -- baseline v2
```

Méthode : lancer le null-test avant de faire confiance au juge, lire quelques notes à la main, puis ne changer qu'une chose à la fois (prompt *ou* modèle) et conclure seulement si l'écart dépasse l'intervalle de confiance. Un run interrompu reprend où il s'est arrêté.

## Points d'attention

- La clé API ne doit **jamais** apparaître dans un composant client ni dans une variable `NEXT_PUBLIC_*` (ces variables sont envoyées au navigateur).
- Chaque tour renvoie tout l'historique : les tokens d'entrée, donc le coût, augmentent avec la longueur de la conversation.
- L'image de la carte est utilisée pour un test local. Vérifier ses droits avant toute mise en ligne.

## Ressources

- [Documentation API Claude](https://platform.claude.com/docs)
- [SDK TypeScript](https://github.com/anthropics/anthropic-sdk-typescript)
- [Next.js – Route Handlers](https://nextjs.org/docs/app/api-reference/file-conventions/route)
