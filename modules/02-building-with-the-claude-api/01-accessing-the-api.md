# Accessing the API

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçons :** Accessing the API · Making a request · Multi-turn conversations
> **Objectif certification :** Claude Certified Architect – Foundations

---

## À retenir

1. Le client (navigateur, app) **n'appelle jamais l'API Anthropic directement** : il passe par **ton serveur**, qui détient la **clé API**.
2. Le serveur envoie à l'API : **clé API, `model`, `messages`, `max_tokens`**.
3. Le modèle traite le texte en 4 temps : **tokenisation → embeddings → contextualisation → génération**.
4. La génération s'arrête sur un **token de fin** ou quand **`max_tokens`** est atteint.
5. L'API renvoie : le **message généré**, l'**`usage`** (tokens consommés) et le **`stop_reason`**.
6. `messages` est une **liste de messages** `{role, content}`, avec `role` = `user` ou `assistant`.
7. **L'API ne garde rien en mémoire** : pour une conversation, tu stockes l'historique et tu le renvoies **en entier** à chaque requête.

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

## Making a request

Préparation (une fois) :

- installer le **SDK Anthropic** de ton langage ;
- mettre la clé API dans un fichier **`.env`** (`ANTHROPIC_API_KEY=...`), jamais dans le code ni sur Git ;
- créer un **client** : il lit la clé et s'occupe des appels HTTP.

Puis un appel = `messages.create` avec les 3 paramètres obligatoires. Ce que le SDK envoie :

```json
{
  "model": "<nom-du-modele>",
  "max_tokens": 1000,
  "messages": [
    {
      "role": "user",
      "content": "What is quantum computing? Answer in one sentence."
    }
  ]
}
```

Les 2 rôles d'un message :

| `role`      | Qui parle                               |
| ----------- | --------------------------------------- |
| `user`      | Le texte que tu envoies (l'utilisateur) |
| `assistant` | Le texte généré par Claude              |

Le texte de la réponse se lit dans le **premier bloc de `content`** (`content[0].text` dans le cours).

---

## Multi-turn conversations

**L'API ne stocke aucun message.** Chaque requête est indépendante : si tu envoies seulement la nouvelle question, Claude n'a aucun contexte.

Pour tenir une conversation, ton code :

1. garde une **liste `messages`** ;
2. ajoute le message **`user`** ;
3. envoie **toute la liste** à l'API ;
4. ajoute la réponse de Claude en message **`assistant`** ;
5. recommence au 2 pour la question suivante.

```mermaid
sequenceDiagram
    participant S as Ton code
    participant API as API Anthropic
    S->>API: [user: Q1]
    API-->>S: R1
    Note over S: messages = [user: Q1, assistant: R1]
    S->>API: [user: Q1, assistant: R1, user: Q2]
    API-->>S: R2
    Note over S: messages = [..., user: Q2, assistant: R2]
```

Exemple de 2ᵉ requête :

```json
"messages": [
  { "role": "user",      "content": "Define quantum computing in one sentence." },
  { "role": "assistant", "content": "Quantum computing uses qubits..." },
  { "role": "user",      "content": "Write another sentence." }
]
```

Dans le cours, ça se fait avec 3 petites fonctions : ajouter un message `user`, ajouter un message `assistant`, et `chat` (appelle l'API avec la liste).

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

**Q6.** Quelles sont les deux valeurs possibles de `role` dans `messages` ?

<details><summary>Réponse</summary><code>user</code> (ton texte) et <code>assistant</code> (la réponse de Claude).</details>

**Q7.** Où doit être stockée la clé API dans un projet ?

<details><summary>Réponse</summary>Dans une variable d'environnement, via un fichier <code>.env</code> exclu de Git. Jamais en dur dans le code.</details>

**Q8.** Au 2ᵉ message, Claude ne se souvient pas du 1ᵉʳ. Pourquoi ?

<details><summary>Réponse</summary>L'API ne garde aucun historique. Il faut renvoyer toute la conversation (messages <code>user</code> et <code>assistant</code>) à chaque requête.</details>

**Q9.** Conséquence de renvoyer tout l'historique à chaque tour ?

<details><summary>Réponse</summary>Les tokens d'entrée (et donc le coût) augmentent à chaque tour.</details>

---

## Pour aller plus loin (hors vidéo)

Ces points ne sont pas dans la leçon mais servent pour l'examen et les leçons suivantes :

- Endpoint : `POST https://api.anthropic.com/v1/messages`. La clé est envoyée dans le header `x-api-key`.
- `content` dans la réponse est une **liste de blocs** typés (`text`, `thinking`, `tool_use`…), pas une chaîne. Sur les modèles récents, le premier bloc peut être `thinking` : filtrer sur `type == "text"` est plus sûr que `content[0].text`.
- Autres valeurs de `stop_reason` (vues plus tard) : `stop_sequence`, `tool_use`, `pause_turn`, `refusal`, `model_context_window_exceeded`.
- Le cours utilise `anthropic-version: 2023-06-01`. Les SDK récents envoient `2026-10-21`, version avec laquelle `temperature`, `top_p` et `top_k` provoquent une erreur 400.

Source doc : <https://platform.claude.com/docs/en/api/messages>
