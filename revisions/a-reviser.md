# À réviser

Sujets pas encore maîtrisés, à revoir avant l'examen. Cocher quand c'est acquis : savoir l'expliquer sans notes et répondre aux questions de vérification de la fiche.

## Module 01 – Building with the Claude API

### Prompt caching

Fiche : [06-features-of-claude.md](../modules/01-building-with-the-claude-api/06-features-of-claude.md#prompt-caching), sections *Prompt caching*, *Rules of prompt caching* et *Prompt caching in action*.

- [ ] Un breakpoint (`cache_control`) enregistre **tout depuis le début de la requête** jusqu'au bloc marqué, pas seulement ce bloc.
- [ ] Ordre de lecture : tools, puis system, puis messages. Un changement invalide le cache de tout ce qui suit.
- [ ] Où poser les breakpoints : dernier bloc stable ; dans une conversation, un fixe à la fin du system et un mobile sur le dernier message.
- [ ] Règles : identique au caractère près, 4 breakpoints maximum, taille minimale (512 tokens sur Haiku 5.5 et Opus 5.5), 5 minutes ou 1 heure, recherche limitée à 20 blocs en arrière.
- [ ] Lire `usage` : `input_tokens` ne compte que la partie hors cache ; `cache_creation_input_tokens` (écriture, 1,25×) ; `cache_read_input_tokens` (lecture, 0,1× ou moins).
- [ ] Savoir pourquoi le cache reste à 0, sans erreur.
- [ ] Questions de vérification Q5 à Q9, Q13 et Q14.

**Pour pratiquer :** compléter les deux `TODO` de [003_caching.ipynb](../projets/features-of-claudes-scripts/003_caching.ipynb), ou ajouter le cache au projet 1929 (`projets/1929-carte-bourguignon/lib/claude.ts`) et observer `usage`.

### Code execution et Files API

Fiche : [06-features-of-claude.md](../modules/01-building-with-the-claude-api/06-features-of-claude.md#code-execution-and-the-files-api), section *Code execution and the Files API*.

- [ ] Rôles séparés : la Files API stocke les fichiers (c'est ton code qui agit) ; la code execution donne à Claude un conteneur isolé (c'est Claude qui agit).
- [ ] La code execution est une *server tool* : aucun `tool_result` à renvoyer.
- [ ] Le conteneur n'a pas internet : la Files API est le seul moyen d'y faire entrer et sortir des fichiers.
- [ ] `container_upload` (le fichier va dans le conteneur, pour du code) ou `document` / `image` (le fichier va dans le contexte, pour être lu).
- [ ] Seuls les fichiers produits par Claude sont téléchargeables ; un fichier uploadé a `downloadable: false`.
- [ ] Durées de vie : variables Python, fichiers du conteneur, conteneur (`container=response.container.id`, 30 jours), fichiers de la Files API (jusqu'à suppression).
- [ ] Sécurité : un `file_id` est visible par tout le workspace, ne jamais en accepter un venant d'un utilisateur.
- [ ] Questions de vérification Q10 à Q12.

**Pour pratiquer :** relancer [005_code_execution.ipynb](../projets/features-of-claudes-scripts/005_code_execution.ipynb) après avoir retiré `temperature` de `params`, et comparer le résultat de Claude aux repères de la fiche (38,6 % de churn).
