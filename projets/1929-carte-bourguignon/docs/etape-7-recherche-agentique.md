# Étape 7 : recherche agentique dans un livre de recettes anciennes

> **Statut :** à faire, solution retenue mais pas encore implémentée.
> **Notion du cours :** RAG and Agentic Search (`modules/01-building-with-the-claude-api/05-rag-and-agentic-search.md`).

## Objectif

Le chatbot peut s'appuyer sur un vrai livre de recettes régionales de l'époque de la carte. Il cite sa source, par exemple : « D'après Austin de Croze (1928), la pochouse se prépare avec… ».

Aujourd'hui, une recette vient des connaissances générales de Claude. Le chatbot ne peut pas dire ce qu'en disait un ouvrage de 1928.

## Choix retenu : recherche agentique, pas RAG systématique

| | RAG classique | Recherche agentique (retenue) |
| --- | --- | --- |
| Qui décide de chercher | Le code, à chaque question | Claude, quand il en a besoin |
| Comment | Le code colle les extraits dans le prompt | Claude appelle un outil et choisit les mots à chercher |
| « Bonjour » ou « c'est quoi un roux ? » | Recherche inutile, extraits qui polluent le prompt | Pas de recherche |
| Résultat insuffisant | Rien à faire | Claude relance avec d'autres mots |

**Pourquoi :** la plupart des questions n'ont pas besoin du livre. Le mécanisme est celui de l'étape 6 (`plats_par_region`), déjà en place dans `lib/claude.ts` : boucle sur `stop_reason === "tool_use"`, exécution côté serveur, statut affiché dans le navigateur. Il suffit d'ajouter un deuxième outil.

**Pourquoi pas sur `regions.json` :** ce fichier fait quelques centaines de tokens et se lit par clé exacte (la province). Sous environ 200 000 tokens, on met tout dans le prompt ou on fait une lecture exacte, sans RAG. Le RAG ne se justifie que sur un gros texte libre.

## Corpus

**Candidat :** Austin de Croze, *Les Plats régionaux de France* (1928), des centaines de recettes classées par province.

À vérifier avant de commencer :

- [ ] **Droits :** l'auteur est mort en 1937, l'œuvre devrait donc être dans le domaine public en France (70 ans après la mort). Confirmer, et vérifier les conditions de réutilisation de Gallica (usage non commercial libre, mention de la source).
- [ ] **Texte disponible :** chercher l'ouvrage sur Gallica et vérifier que le mode texte (OCR) existe et qu'il est lisible.
- [ ] **Taille :** estimer le nombre de tokens. Si le livre tient sous environ 200 000 tokens, le RAG reste pertinent pour le coût par question, mais l'argument « ça ne rentre pas dans le prompt » tombe.

Le texte brut ne va **pas** dans `public/` : il ne doit pas être servi par le site.

## Architecture

Deux temps séparés.

### 1. Indexation : une seule fois, avant l'utilisation

Script lancé à la main, `npm run index`, à relancer seulement si le corpus change.

1. **Récupérer** le texte OCR depuis Gallica et le ranger dans `data/corpus/de-croze-1928.txt`.
2. **Nettoyer** : césures de fin de ligne, en-têtes et numéros de page, erreurs d'OCR fréquentes. C'est le gros du travail : relire un échantillon.
3. **Découper par structure** : un chunk = une recette. Garder avec chaque chunk son titre, sa province et sa page, pour que Claude puisse citer précisément.
4. **(Niveau 2 seulement) Calculer les embeddings** avec Voyage (`input_type: "document"`).
5. **Sauvegarder** dans `data/index-recettes.json`.

Format d'un chunk :

```json
{
  "id": "bourgogne-pochouse",
  "titre": "Pochouse",
  "province": "Bourgogne",
  "page": 87,
  "texte": "…"
}
```

### 2. Recherche : à chaque appel de l'outil

1. Le visiteur pose sa question.
2. Claude lit la description de l'outil et décide s'il en a besoin.
3. S'il en a besoin, Claude renvoie un bloc `tool_use` avec sa requête, par exemple `{ "requete": "pochouse", "province": "Bourgogne" }`.
4. Le serveur cherche dans l'index (BM25, plus les vecteurs au niveau 2) et renvoie les 3 meilleurs chunks dans un `tool_result`.
5. Claude répond en s'appuyant sur ces extraits, ou relance une recherche si le résultat ne convient pas. `MAX_ROUNDS` (4) borne déjà le nombre de tours.

## Deux niveaux

**Niveau 1, à faire d'abord : BM25 seul.**
- Calcul local en TypeScript, sans clé ni coût supplémentaire.
- L'index BM25 est si rapide à construire qu'on peut le calculer au démarrage du serveur à partir des chunks.
- BM25 est fort sur les noms de plats, qui sont des termes exacts et rares : pochouse, gougère, meurette.
- Le tokenizer doit retirer les accents (comme `normalize` dans `lib/tools.ts`), sinon « pâté » et « pate » ne se trouvent pas.

**Niveau 2, seulement si les évals le justifient : recherche hybride.**
- Ajouter des embeddings Voyage (`voyage-4-large`) et fusionner les deux classements par Reciprocal Rank Fusion (k = 60).
- Utile pour les questions floues, sans nom de plat : « un plat d'hiver avec du chou ».
- Il faut un compte Voyage séparé et une clé `VOYAGE_API_KEY` dans `.env.local`, côté serveur seulement. Le compte inclut 200 millions de tokens gratuits, donc un coût quasi nul ici.
- Les embeddings des chunks sont précalculés pendant l'indexation. Seule la question est envoyée à Voyage à chaque recherche (`input_type: "query"`).

## Fichiers à créer ou modifier

| Fichier | Changement |
| --- | --- |
| `data/corpus/de-croze-1928.txt` | Texte nettoyé |
| `data/index-recettes.json` | Chunks (et vecteurs au niveau 2) |
| `scripts/index.ts` | Pipeline d'indexation |
| `lib/search.ts` | `BM25Index`, puis `VectorIndex` et RRF au niveau 2. Même interface `search(requete, k)` pour pouvoir les combiner |
| `lib/tools.ts` | Nouvel outil `chercher_recettes_1928`, ajouté à `TOOLS` et à `TOOL_STATUS` |
| `lib/prompts.ts` + `evals/prompts/v7-recherche.txt` | Règle d'utilisation de l'outil |
| `evals/cases.json` | Nouveaux cas, tag `livre` |
| `package.json` | Script `"index": "tsx scripts/index.ts"` |

## Définition de l'outil (ébauche)

```ts
export const CHERCHER_RECETTES_1928: Anthropic.Tool = {
  name: "chercher_recettes_1928",
  description:
    "Cherche dans « Les Plats régionaux de France » d'Austin de Croze (1928) et renvoie les " +
    "extraits les plus pertinents, avec leur titre, leur province et leur page. " +
    "Utilise cet outil quand l'utilisateur demande une recette régionale traditionnelle, comment " +
    "un plat se préparait autrefois, ou ce qu'en disait un ouvrage de l'époque. Mets dans la " +
    "requête le nom du plat ou ses ingrédients principaux. Si les extraits ne correspondent pas, " +
    "reformule la requête une fois. " +
    "Ne l'utilise pas pour une question de cuisine moderne ou générale, ni pour ce que montre la " +
    "carte de 1929 (utilise plats_par_region).",
  input_schema: {
    type: "object",
    properties: {
      requete: {
        type: "string",
        description: "Nom du plat ou ingrédients, en français. Exemple : « pochouse » ou « chou lard hiver ».",
      },
      province: {
        type: "string",
        description: "Facultatif : limite la recherche à une province.",
      },
    },
    required: ["requete"],
  },
};
```

- **Citations natives :** renvoyer les extraits dans le `tool_result` sous forme de blocs `search_result` (`source` = référence de la page Gallica, `title` = titre de la recette, `citations: { enabled: true }`). Claude attache alors à sa réponse des citations vérifiables (`cited_text`, `search_result_index`), affichables en [1] avec le passage au survol. Un `tool_result` qui contient un `search_result` ne doit contenir que des `search_result`. Doc : <https://platform.claude.com/docs/en/build-with-claude/search-results>
- `TOOL_STATUS` : `chercher_recettes_1928: "Le chef feuillette son livre de 1928…"`.
- Le résultat doit contenir la source et un avertissement : texte issu d'un OCR, quantités et techniques d'époque.
- Aucun résultat pertinent : renvoyer une liste vide avec un message clair, et non une erreur. Claude dit alors que le livre ne contient pas ce plat, puis répond avec ses connaissances en le précisant.

## Règle à ajouter au system prompt (v7)

À placer dans `<limites>`, puis à tester avec l'éval avant de l'adopter :

> Pour une recette traditionnelle, consulte l'outil chercher_recettes_1928. Si tu t'appuies sur un extrait, cite l'ouvrage et la page, et signale ce qui a changé depuis 1928 (quantités, ingrédients introuvables, cuisson). N'attribue jamais au livre ce que les extraits ne disent pas.

## Évaluation

Deux choses à mesurer séparément. Si le bon chunk n'est pas retrouvé, Claude ne peut pas bien répondre, et changer le prompt ne servira à rien.

1. **Récupération, sans appel à Claude :** une liste de couples (requête, id du chunk attendu). Mesurer le taux de présence dans le top 3. C'est rapide et gratuit, à lancer à chaque changement du tokenizer ou du découpage.
2. **Réponse, avec le runner existant :** nouveaux cas avec `expect_tool: true` (« Comment faisait-on la pochouse en 1928 ? ») et `expect_tool: false` (« Combien de temps cuire un œuf mollet ? »). Le juge vérifie que la citation correspond à l'extrait.
3. **Comparer** v6 et v7 avec `npm.cmd run eval:compare -- v6 v7`. Passer au niveau 2 seulement si la récupération rate des questions floues.

## Risques

- **OCR sale :** un nom de plat mal lu ne sera jamais trouvé par BM25. D'où la relecture pendant le nettoyage.
- **Recettes d'époque :** quantités, matériel et ingrédients ont changé. Le prompt doit le faire signaler.
- **Claude n'appelle pas l'outil**, ou l'appelle trop : à régler dans la description de l'outil, mesuré par `expect_tool` dans l'éval.
- **Droits :** confirmer le statut de l'œuvre avant de publier le site.

## Checklist

- [ ] Vérifier droits, disponibilité du texte et taille du corpus
- [ ] Récupérer et nettoyer le texte
- [ ] Script d'indexation et découpage par recette
- [ ] `lib/search.ts` avec BM25
- [ ] Éval de récupération (top 3)
- [ ] Outil `chercher_recettes_1928` et statut dans le navigateur
- [ ] Extraits en blocs `search_result` avec citations, affichées en [1] dans l'interface
- [ ] Prompt v7 et cas d'éval, comparaison avec v6
- [ ] (Si justifié) Niveau 2 : embeddings Voyage et RRF
- [ ] Cocher l'étape 7 dans le README
