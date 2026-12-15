# Accessing the API

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçon :** Accessing the API (vidéo conceptuelle, sans code)
> **Objectif certification :** Claude Certified Architect – Foundations

---

## À retenir

1. Le client (navigateur, app) **n'appelle jamais l'API Anthropic directement** : il passe par **ton serveur**, qui détient la **clé API**.
2. Le serveur envoie à l'API : **clé API, `model`, `messages`, `max_tokens`**.
3. Le modèle traite le texte en 4 temps : **tokenisation → embeddings → contextualisation → génération**.
4. La génération s'arrête sur un **token de fin** ou quand **`max_tokens`** est atteint.
5. L'API renvoie : le **message généré**, l'**`usage`** (tokens consommés) et le **`stop_reason`**.

---

## Le flux complet en 5 étapes

```mermaid
flowchart LR
    C["Client"] -->|"1. Requête"| S["Ton serveur<br/>(détient la clé API)"]
    S -->|"2. Requête API<br/>clé, model, messages, max_tokens"| A["API Anthropic"]
    A -->|"3. Traitement<br/>4. Arrêt"| A
    A -->|"5. Réponse<br/>message, usage, stop_reason"| S
    S -->|"Réponse"| C
```

### 1. Requête vers ton serveur

Le client envoie le texte de l'utilisateur à **ton** backend, pas à Anthropic.

**Pourquoi ?** Une requête vers l'API nécessite la clé API. Si le client l'appelait directement, la clé serait dans le code client, donc lisible par n'importe qui. La clé reste sur le serveur.

### 2. Requête vers l'API Anthropic

Le serveur appelle l'API (en pratique avec le SDK) en envoyant :

| Élément      | Rôle                                               |
| ------------ | -------------------------------------------------- |
| Clé API      | Identifie et authentifie ton compte                |
| `model`      | Nom du modèle à utiliser                           |
| `messages`   | Le texte à traiter (la conversation)               |
| `max_tokens` | Limite du nombre de tokens que Claude peut générer |

### 3. Traitement par le modèle

```mermaid
flowchart LR
    T["Texte"] --> TK["Tokenisation<br/>texte découpé en tokens"]
    TK --> EM["Embeddings<br/>chaque token → liste de nombres<br/>(ses sens possibles)"]
    EM --> CX["Contextualisation<br/>sens ajusté selon<br/>les tokens voisins"]
    CX --> GN["Génération<br/>probabilité de chaque<br/>token suivant → choix"]
    GN -->|"token ajouté,<br/>on recommence"| GN
```

- **Tokenisation** : le texte est découpé en tokens (mots, morceaux de mots, ponctuation).
- **Embeddings** : chaque token devient une longue liste de nombres qui encode tous ses sens possibles.
- **Contextualisation** : chaque embedding est ajusté selon les tokens voisins, pour retenir le sens correct dans ce contexte.
- **Génération** : le modèle calcule la probabilité de chaque token suivant possible, en choisit un, l'ajoute au texte et recommence. **Un token à la fois.**

### 4. Arrêt

```mermaid
flowchart TD
    G["Token généré"] --> Q1{"Token de fin ?"}
    Q1 -->|oui| E1["Arrêt : réponse terminée"]
    Q1 -->|non| Q2{"max_tokens atteint ?"}
    Q2 -->|oui| E2["Arrêt : réponse coupée"]
    Q2 -->|non| G
```

### 5. Réponse

L'API renvoie au serveur :

- **le message** généré ;
- **`usage`** : nombre de tokens en entrée et en sortie (ce qui est facturé) ;
- **`stop_reason`** : pourquoi la génération s'est arrêtée (`end_turn` = fin naturelle, `max_tokens` = limite atteinte).

Le serveur renvoie ensuite le texte au client.

---

## Questions de vérification

**Q1.** Pourquoi une app web ne doit-elle pas appeler l'API Anthropic depuis le navigateur ?

<details><summary>Réponse</summary>La clé API serait exposée dans le code client. Les appels passent par un serveur qui garde la clé.</details>

**Q2.** Quels éléments le serveur envoie-t-il à l'API ?

<details><summary>Réponse</summary>Clé API, <code>model</code>, <code>messages</code>, <code>max_tokens</code>.</details>

**Q3.** Ordre des étapes de traitement du modèle ?

<details><summary>Réponse</summary>Tokenisation → embeddings → contextualisation → génération.</details>

**Q4.** `stop_reason` vaut `max_tokens`. Que s'est-il passé ?

<details><summary>Réponse</summary>La génération a atteint la limite fixée : la réponse est probablement coupée. Une fin naturelle donne <code>end_turn</code>.</details>

**Q5.** Que contient la réponse de l'API ?

<details><summary>Réponse</summary>Le message généré, <code>usage</code> (tokens d'entrée/sortie) et <code>stop_reason</code>.</details>

---

## Pour aller plus loin (hors vidéo)

Ces points ne sont pas dans la leçon mais servent pour l'examen et les leçons suivantes :

- Endpoint : `POST https://api.anthropic.com/v1/messages`. La clé est envoyée dans le header `x-api-key`.
- `content` dans la réponse est une **liste de blocs** typés (`text`, `thinking`, `tool_use`…), pas une chaîne.
- Autres valeurs de `stop_reason` (vues plus tard) : `stop_sequence`, `tool_use`, `pause_turn`, `refusal`, `model_context_window_exceeded`.
- L'API est **sans état** : pour une conversation, on renvoie tout l'historique à chaque appel (leçon multi-turn).
- Le cours utilise `anthropic-version: 2023-06-01`. Les SDK récents envoient `2026-10-21`, version avec laquelle `temperature`, `top_p` et `top_k` provoquent une erreur 400.

Source doc : <https://platform.claude.com/docs/en/api/messages>
