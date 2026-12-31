# Features of Claude

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçons :** [Extended thinking](#extended-thinking) · [Image support](#image-support) · [PDF support](#pdf-support) · [Citations](#citations) · [Prompt caching](#prompt-caching) · [Rules of prompt caching](#rules-of-prompt-caching) · [Prompt caching in action](#prompt-caching-in-action) · [Code execution and the Files API](#code-execution-and-the-files-api)
> **Objectif certification :** Claude Certified Architect – Foundations

**D'où vient le contenu :** les pages publiques des 8 leçons (Claude Academy), lues sous forme de résumés, sans les vidéos.

- 📓 = tiré des notebooks [003_caching.ipynb](003_caching.ipynb) et [005_code_execution.ipynb](005_code_execution.ipynb).
- 📖 = tiré de la doc officielle Anthropic, hors leçon. Prix et limites vérifiés le 27/12/2026, pour l'API Claude directe (Bedrock et Google Cloud ont parfois d'autres limites).
- 🧪 = testé en local, sans appel à l'API. Le code du caching, du thinking et de la Files API a tourné contre un faux serveur (SDK Python 2.25.0 et 0.125.0) : la forme des requêtes est vérifiée, pas les réponses réelles de Claude.

---

## À retenir

1. **Extended thinking** : Claude raisonne avant de répondre. Plus précis, plus lent, plus cher. À activer **après** avoir optimisé le prompt. `budget_tokens` ≥ 1024 et < `max_tokens`.
2. **Images et PDF** : blocs `image` et `document` dans un message `user`. Un bon prompt compte autant qu'avec du texte.
3. **Citations** : `citations: {"enabled": True}` sur le document. On obtient la **page** (PDF) ou la **position des caractères** (texte brut).
4. **Prompt caching** : l'API garde le travail fait sur le **début** du prompt. Lecture à 0,1× le prix d'entrée ou moins, écriture à 1,25×.
5. **Un breakpoint veut dire « enregistre tout depuis le début jusqu'ici »**. On le met donc sur le **dernier** bloc de la partie stable, par exemple la dernière tool.
6. Ordre de lecture : **tools → system → messages**. Modifier un élément invalide le cache de tout ce qui suit.
7. **Code execution** : Claude écrit et exécute du code dans un conteneur **chez Anthropic, sans internet**. La **Files API** sert à y faire entrer et en faire sortir les fichiers.

---

## Extended thinking

Claude produit un raisonnement avant sa réponse finale.

**Quand l'activer :** d'abord sans, avec un prompt optimisé et évalué. Si la précision reste insuffisante, on active le thinking.

| Gain                                          | Coût                                               |
| --------------------------------------------- | -------------------------------------------------- |
| Meilleure précision sur les tâches difficiles | Tokens de réflexion facturés **au prix de sortie** |
|                                               | Latence plus élevée                                |

```python
response = client.messages.create(
    model="claude-haiku-4-5",
    max_tokens=4000,                                        # doit dépasser le budget
    thinking={"type": "enabled", "budget_tokens": 1024},    # minimum : 1024
    messages=[{"role": "user", "content": "Write a one paragraph guide to recursion"}],
)
```

La réponse contient plusieurs blocs :

| Bloc                | Contenu                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| `thinking`          | Le raisonnement et une **`signature`**                                                                 |
| `redacted_thinking` | Raisonnement chiffré, quand un filtre de sécurité l'a signalé. Illisible, mais réutilisable par Claude |
| `text`              | La réponse finale                                                                                      |

- **Signature** : elle permet de détecter un raisonnement modifié. En multi-tours, on renvoie donc les blocs `thinking` et `redacted_thinking` **tels quels**, avec tout `response.content`.
- Ne pas lire `response.content[0].text` : le premier bloc peut être du `thinking`. Filtrer sur `block.type == "text"`.
- Limites : pas de **prefill** avec le thinking, réglages de `temperature` restreints, et `tool_choice` limité à `auto` ou `none` 📖.

> ⚠️ **`budget_tokens` est l'ancienne méthode.** 📖 À partir de Claude 4.7, il renvoie une erreur 400. On utilise l'**adaptive thinking** : Claude décide s'il réfléchit, et combien. On règle l'intensité avec `effort` (`low` à `max`).
>
> ```python
> client.messages.create(
>     model="claude-opus-5-6",
>     max_tokens=16000,
>     thinking={"type": "adaptive"},
>     output_config={"effort": "medium"},
>     messages=[...],
> )
> ```
>
> Le cours utilise Haiku 4.5, qui n'accepte que `budget_tokens`.

## Image support

```python
import base64

with open("image.png", "rb") as f:
    image_bytes = base64.standard_b64encode(f.read()).decode("utf-8")

messages = [{
    "role": "user",
    "content": [
        {"type": "image",
         "source": {"type": "base64", "media_type": "image/png", "data": image_bytes}},
        {"type": "text", "text": "What do you see in this image?"},
    ],
}]
```

`source` accepte trois formes : `base64`, `url` ou `file` (un `file_id` de la [Files API](#code-execution-and-the-files-api)). Placer l'image **avant** le texte donne de meilleurs résultats 📖.

| Limite 📖          | Valeur                                                                         |
| ------------------ | ------------------------------------------------------------------------------ |
| Formats            | JPEG, PNG, GIF (première image seulement), WebP                                |
| Images par requête | 600 (100 pour un modèle à contexte de 200k)                                    |
| Taille             | 10 Mo par image, une fois encodée en base64                                    |
| Dimensions         | 8000 × 8000 px. Au-delà de 20 images par requête, rester sous 3000 px par côté |

**Coût :** `⌈largeur / 28⌉ × ⌈hauteur / 28⌉` tokens. Une image de 1000 × 1000 px = 36 × 36 = **1296 tokens**. Les grandes images sont réduites automatiquement, ce qui plafonne le coût 📖.

**Le prompt fait la différence.** Exemple du cours : « combien de billes ? » donne un mauvais compte. Trois techniques corrigent le tir :

1. **Donner une méthode** : numéroter chaque bille, puis recompter dans un autre ordre.
2. **One-shot** : montrer une image similaire avec sa bonne réponse, puis l'image à traiter.
3. **Découper** la tâche en étapes.

**Cas réel du cours :** un assureur évalue le risque d'incendie d'une maison sur photo satellite. Le prompt impose 5 étapes : repérer la maison principale, mesurer les arbres au-dessus du toit, évaluer la vulnérabilité au feu, chercher une végétation continue jusqu'à la maison, puis donner une note de 1 à 4 avec des seuils précis.

## PDF support

Le code est presque celui des images. Seuls le type de bloc et le `media_type` changent :

```python
with open("earth.pdf", "rb") as f:
    file_bytes = base64.standard_b64encode(f.read()).decode("utf-8")

document_block = {
    "type": "document",                                    # et non "image"
    "source": {"type": "base64", "media_type": "application/pdf", "data": file_bytes},
}
```

- Claude lit le texte, mais aussi les **images, graphiques et tableaux** : chaque page est transmise en texte **et** en image 📖.
- Coût par page 📖 : 1 500 à 3 000 tokens de texte, **plus** l'image de la page (1 568 tokens au maximum).
- Limites par requête 📖 : 600 pages (100 si le contexte est inférieur à 1M de tokens) et 128 Mo.

## Citations

But : que l'utilisateur puisse **vérifier** d'où vient chaque affirmation.

```python
document_block = {
    "type": "document",
    "source": {"type": "base64", "media_type": "application/pdf", "data": file_bytes},
    "title": "earth.pdf",                # nom lisible, repris dans les citations
    "citations": {"enabled": True},
}
```

La réponse est découpée en plusieurs blocs `text`. Ceux qui s'appuient sur le document portent une liste `citations` :

| Champ            | Contenu                                     |
| ---------------- | ------------------------------------------- |
| `cited_text`     | Le passage exact de la source               |
| `document_index` | Quel document, à partir de 0                |
| `document_title` | Le `title` fourni                           |
| Position         | Dépend du type de document, voir ci-dessous |

| Source                                                      | Position renvoyée                                                         |
| ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| PDF                                                         | `start_page_number`, `end_page_number` (à partir de 1, fin **exclue** 📖) |
| Texte brut (`"type": "text"`, `"media_type": "text/plain"`) | `start_char_index`, `end_char_index` (à partir de 0, fin **exclue** 📖)   |

- Usage côté interface : un marqueur [1] après la phrase, et le passage source au survol.
- 📖 `cited_text` n'est **pas** facturé en tokens de sortie.
- 📖 Un PDF scanné sans texte extractible ne peut pas être cité.
- 📖 **Incompatible avec les structured outputs** (`output_config.format`) : erreur 400.

---

## Prompt caching

**Sans cache :** à chaque requête, Claude retraite tout le prompt, répond, puis jette ce travail. Si la requête suivante contient le même document de 50 pages, il recommence de zéro.

**Avec cache :** le travail fait sur le début du prompt est gardé. La requête suivante le réutilise si ce début est **identique**.

```mermaid
sequenceDiagram
    participant S as Ton code
    participant C as API Claude
    participant K as Cache (5 min)
    S->>C: Requête 1 : [gros prompt] + question A
    C->>K: Écrit [gros prompt] (1,25×)
    C-->>S: Réponse A
    S->>C: Requête 2 : [gros prompt] + question B
    K-->>C: Relit [gros prompt] (0,1×)
    Note over C,K: Le compteur de 5 min repart
    C-->>S: Réponse B
```

Ce n'est **pas** un cache de réponses : Claude génère une nouvelle réponse à chaque fois. Seule la lecture de l'entrée est économisée.

**Utile quand** le même gros contenu revient souvent : questions sur un document, agent avec beaucoup de tools, long system prompt. **Inutile** si le début du prompt change à chaque appel.

| Prix par million de tokens 📖   | Entrée normale | Écriture 5 min (1,25×) | Écriture 1 h (2×) | Lecture        |
| ------------------------------- | -------------- | ---------------------- | ----------------- | -------------- |
| Haiku 4.5 (modèle du cours)     | 1 $            | 1,25 $                 | 2 $               | 0,10 $ (0,1×)  |
| Haiku 5.5, prompt ≤ 100k tokens | 0,10 $         | 0,125 $                | 0,20 $            | 0,01 $ (0,1×)  |
| Sonnet 5.6                      | 2 $            | 2,50 $                 | 4 $               | 0,10 $ (0,05×) |
| Opus 5.6                        | 4 $            | 5 $                    | 8 $               | 0,20 $ (0,05×) |

**Exemple chiffré**, 7 700 tokens stables envoyés 10 fois en moins de 5 minutes à Haiku 4.5 :

- Sans cache : 77 000 × 1 $/M = **0,077 $**
- Avec cache : 7 700 × 1,25 $/M + 9 × 7 700 × 0,10 $/M = **0,0166 $**, soit −78 %

Avec le cache de 5 minutes, c'est rentable dès la **2e** requête (1,25 + 0,1 = 1,35, contre 2 sans cache).

## Rules of prompt caching

### Ce qu'est un breakpoint

Rien n'est mis en cache par défaut. On pose un marqueur, `cache_control`, sur un bloc :

```python
{"type": "text", "text": "...", "cache_control": {"type": "ephemeral"}}
```

Il ne veut **pas** dire « mets ce bloc en cache ». Il veut dire :

> **« Enregistre tout, depuis le tout début de la requête jusqu'à la fin de ce bloc. »**

C'est un **marque-page** : il couvre toutes les pages déjà lues, pas seulement celle où il est posé.

### Dans quel ordre l'API lit la requête

Toujours le même, quel que soit l'ordre dans ton code :

```mermaid
flowchart LR
    subgraph T["1. tools"]
        T1["tool 1"] --> T2["tool 2"] --> T3["tool 3<br/>🔖 breakpoint A"]
    end
    subgraph S["2. system"]
        S1["system prompt<br/>🔖 breakpoint B"]
    end
    subgraph M["3. messages"]
        M1["question<br/>(change à chaque fois)"]
    end
    T3 --> S1 --> M1
```

- Breakpoint A enregistre : tool 1 + tool 2 + tool 3.
- Breakpoint B enregistre : tool 1 + tool 2 + tool 3 + system prompt.

> **« tools » = les définitions**, c'est-à-dire la liste `tools=[...]` (nom, description, schéma) renvoyée au début de **chaque** requête. Les appels (`tool_use`) et leurs résultats (`tool_result`) n'en font pas partie : ils sont dans `messages`, avec la conversation.

### Pourquoi sur la **dernière** tool

| Breakpoint posé sur  | Ce qui est en cache | Résultat                                                        |
| -------------------- | ------------------- | --------------------------------------------------------------- |
| La 1re tool          | tool 1              | Tools 2 et 3 payées plein tarif à chaque fois                   |
| **La dernière tool** | **tools 1, 2 et 3** | **Toute la liste, avec un seul marqueur**                       |
| Chaque tool          | tools 1, 2 et 3     | Même couverture, mais 3 des 4 marqueurs autorisés sont dépensés |

« À la fin des tools » n'est donc pas une règle propre aux tools. La règle générale : **poser le breakpoint sur le dernier bloc qui ne change pas**. Tout ce qui varie (question, date, nom de l'utilisateur) va **après**.

**Et la question elle-même, avant ou après le breakpoint ?** Cela dépend de la requête suivante :

| Cas                                        | La requête suivante contient-elle encore cette question ? | Breakpoint                                                                         |
| ------------------------------------------ | --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Questions isolées** sur un même document | Non, elle est remplacée par une autre                     | **Avant** la question. Après, on paierait l'écriture à 1,25× sans jamais relire    |
| **Conversation**                           | Oui, elle reste dans l'historique                         | **Sur** la dernière question, voir [Dans une conversation](#dans-une-conversation) |

### Pourquoi un breakpoint sur les tools **et** un sur le system

B couvre déjà les tools. A sert quand **seul le system change** :

| Ce qui change                  | Cache A (tools) | Cache B (tools + system) |
| ------------------------------ | --------------- | ------------------------ |
| La question                    | ✅              | ✅ lu en entier          |
| Le system prompt               | ✅ **relu**     | ❌ réécrit               |
| Une tool (texte, ordre, ajout) | ❌              | ❌ tout est réécrit      |

Sans A, changer le system ferait aussi repayer les tools. Si ton system ne change jamais, B suffit.

### Les règles

1. **Identique au caractère près** jusqu'au breakpoint. Ajouter « please » suffit à tout invalider.
2. **4 breakpoints maximum** par requête.
3. **Taille minimale** du contenu cumulé jusqu'au breakpoint. En dessous, rien n'est mis en cache, et **sans erreur** :

   | Modèle 📖                                  | Minimum    |
   | ------------------------------------------ | ---------- |
   | Opus 5.6, Sonnet 5.6, Haiku 5.5, Fable 5.2 | 512 tokens |
   | Sonnet 5, Sonnet 4.6, Opus 4.8             | 1 024      |
   | Opus 4.7                                   | 2 048      |
   | **Haiku 4.5 (cours)**, Opus 4.6, Opus 4.5  | **4 096**  |

4. **Durée : 5 minutes**, remise à zéro gratuitement à chaque lecture. Option 1 heure : `{"type": "ephemeral", "ttl": "1h"}`.
5. **Forme longue obligatoire** : `"content": "texte"` ne peut pas porter `cache_control`, il faut une liste de blocs.
6. Peut se poser sur : tools, system, texte, images, documents, `tool_use`, `tool_result`. Pas directement sur un bloc `thinking` 📖.
7. Un breakpoint dans un message couvre aussi **tous les messages précédents**, en plus des tools et du system. C'est la base du cache [dans une conversation](#dans-une-conversation).
8. 📖 Depuis un breakpoint, l'API ne remonte que de **20 blocs** pour retrouver un cache existant. Au-delà, ajouter un breakpoint intermédiaire.

### Dans une conversation

L'API ne garde pas la conversation : chaque requête renvoie **tout** l'historique. Sans cache, on repaie donc tous les tours précédents à chaque message. La configuration classique utilise deux breakpoints :

- 🔴 1, **fixe**, à la fin du system. Il couvre tools + system.
- 🔵 2, **mobile**, sur le dernier message. Il couvre toute la conversation.

**Manche 1**

```text
tools      : [schéma A, schéma B]
system     : "Tu es un assistant..."   🔴 1
user       : "Question 1"              🔵 2
```

**Manche 2**

```text
tools      : [schéma A, schéma B]
system     : "Tu es un assistant..."   🔴 1
user       : "Question 1"
assistant  : "Réponse 1"
user       : "Question 2"              🔵 2
```

**Manche 3**

```text
tools      : [schéma A, schéma B]
system     : "Tu es un assistant..."   🔴 1
user       : "Question 1"
assistant  : "Réponse 1"
user       : "Question 2"
assistant  : "Réponse 2"
user       : "Question 3"              🔵 2
```

| Manche | Lu dans le cache              | Écrit dans le cache |
| ------ | ----------------------------- | ------------------- |
| 1      | Rien                          | tools + system + Q1 |
| 2      | tools + system + Q1           | R1 + Q2             |
| 3      | tools + system + Q1 + R1 + Q2 | R2 + Q3             |

Chaque manche relit tout ce que la précédente a enregistré et n'écrit que la nouveauté. Cela suppose d'atteindre la taille minimale (4 096 tokens sur Haiku 4.5) et d'envoyer la manche suivante avant l'expiration.

**Pourquoi 🔵 2 descend.** S'il restait sur Q1, les manches 2 et 3 paieraient R1, Q2, etc. au plein tarif. À la manche 2, plus besoin de marquer Q1 : l'API retrouve seule la sauvegarde faite à la manche 1.

**À quoi sert 🔴 1, si 🔵 2 couvre déjà tout ?** Aux **autres conversations**. Une sauvegarde n'est créée qu'à l'endroit d'un breakpoint, et ne se relit qu'en entier. Alice pose une question, puis Bob une autre, avec les mêmes tools et le même system :

|              | Sauvegardes créées par Alice                                | Ce que Bob relit                  |
| ------------ | ----------------------------------------------------------- | --------------------------------- |
| 🔵 2 seul    | `[tools + system + question d'Alice]`                       | Rien : sa question est différente |
| 🔴 1 et 🔵 2 | `[tools + system]` et `[tools + system + question d'Alice]` | `[tools + system]`                |

« Bob » peut aussi être toi, dans un nouveau chat.

**Faut-il remettre 🔴 1 à la manche 3 ?** Pas obligatoire. Pour cette conversation, 🔵 2 suffit : il faut **au moins un** `cache_control` par requête, pas forcément les deux. On le laisse quand même, car il ne coûte rien (les tokens déjà en cache ne sont pas réécrits), `chat()` reste identique à chaque tour, et il sert de secours :

- **historique modifié ou résumé** : 🔵 2 ne retrouve plus la conversation, 🔴 1 retrouve tools + system ;
- **plus de 20 blocs ajoutés** depuis la dernière requête : 🔵 2 ne remonte pas assez loin (règle 8) ;
- **cache expiré** : 🔴 1 recrée la sauvegarde partagée.

**Les 5 minutes.** Chaque lecture relance le compteur, gratuitement. Une conversation active garde donc aussi tools + system en cache pour les nouvelles conversations.

- Le compteur part du **début** de la requête, pas de la fin de la réponse 📖. Si Claude met 4 minutes à répondre, il reste environ 1 minute pour envoyer la suite.
- La doc dit que les blocs marqués à un tour précédent sont relus et rafraîchis sans être marqués à nouveau. Elle ne précise pas si 🔵 2 seul rafraîchit la sauvegarde `[tools + system]` de 🔴 1. Garder 🔴 1 à chaque tour évite la question.

**Le code.** Le plus simple est de laisser l'API placer 🔵 2 : un `cache_control` au niveau de la requête met le breakpoint sur le dernier bloc, et le fait donc avancer à chaque tour 📖.

```python
def chat_cached(messages, system, tools):
    return client.messages.create(
        model="claude-haiku-4-5",
        max_tokens=4000,
        tools=tools,
        system=[{"type": "text", "text": system,
                 "cache_control": {"type": "ephemeral"}}],   # 🔴 1 : fixe
        cache_control={"type": "ephemeral"},                 # 🔵 2 : dernier bloc, automatique
        messages=messages,
    )
```

> ⚠️ Si tu places 🔵 2 à la main, marque une **copie** du dernier message. En marquant l'historique lui-même, les anciens marqueurs s'accumulent et dépassent la limite de 4 : erreur 400.

## Prompt caching in action

📓 Le notebook contient environ 1,7k tokens de tools et 6k tokens de system prompt, et laisse deux `TODO` dans `chat()`. Voici le code attendu.

**Tools :** marqueur sur la dernière.

```python
if tools:
    tools_clone = tools.copy()                              # copie la liste
    last_tool = tools_clone[-1].copy()                      # copie la dernière tool
    last_tool["cache_control"] = {"type": "ephemeral"}
    tools_clone[-1] = last_tool
    params["tools"] = tools_clone
```

Pourquoi copier ? Sans copie, on modifierait le schéma d'origine. Si l'ordre des tools change ensuite, l'ancienne dernière garde son marqueur, la nouvelle en reçoit un, et on finit par dépasser la limite de 4.

**System :** passer de la chaîne à une liste d'un bloc.

```python
if system:
    params["system"] = [
        {"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}
    ]
```

**Appel :** la dernière cellule du notebook fait `chat(messages)`. Il faut passer les tools et le system, sinon rien n'est mis en cache :

```python
response = chat(messages, tools=tools, system=code_prompt)
print(response.usage)
```

**Lire `response.usage` :**

| Champ                         | Signification                                        |
| ----------------------------- | ---------------------------------------------------- |
| `cache_creation_input_tokens` | Écrits dans le cache (1,25×)                         |
| `cache_read_input_tokens`     | Relus depuis le cache (0,1× ou moins)                |
| `input_tokens`                | **Le reste seulement**, au plein tarif. Pas le total |

**Ce qu'on doit observer** (calcul d'après les tailles du notebook, ordres de grandeur) :

| Requête           | Haiku 4.5 (min. 4 096) | Modèle à minimum 512 |
| ----------------- | ---------------------- | -------------------- |
| 1. Premier appel  | écrit 7,7k             | écrit 7,7k           |
| 2. Autre question | lit 7,7k               | lit 7,7k             |
| 3. System modifié | **écrit 7,7k, lit 0**  | lit 1,7k, écrit 6k   |
| 4. Tool modifiée  | écrit 7,7k             | écrit 7,7k           |

> ⚠️ **Piège du notebook.** Avec Haiku 4.5, les tools seules (1,7k) sont **sous le minimum** de 4 096. Le breakpoint des tools n'enregistre rien, et la ligne 3 ne montre pas de lecture partielle. Ce n'est pas un bug de ton code. Pour voir l'effet, utilise un modèle au minimum plus bas ou ajoute des tools.

**Si `cache_read_input_tokens` reste à 0 :** contenu trop court, plus de 5 minutes entre deux appels, ou quelque chose change avant le breakpoint (date dans le system prompt, ordre des tools, modèle différent).

---

## Code execution and the Files API

Deux fonctions séparées, souvent combinées.

|                    | Files API                                                             | Code execution                         |
| ------------------ | --------------------------------------------------------------------- | -------------------------------------- |
| Rôle               | Stocker des fichiers chez Anthropic                                   | Donner à Claude un ordinateur isolé    |
| Qui agit           | **Ton code** : upload, liste, download, suppression                   | **Claude** : il écrit et lance le code |
| Seule, elle sert à | Réutiliser une image ou un PDF par `file_id`, sans renvoyer le base64 | Faire un calcul exact                  |

**En résumé :** on envoie un fichier, Claude écrit et exécute du code dessus dans un conteneur chez Anthropic, et on récupère les fichiers produits. On peut aussi supprimer les fichiers. Trois précisions :

1. **Ce n'est pas toi qui lances le code.** Tu poses une question ; Claude décide d'exécuter du code, lit le résultat, corrige, recommence. C'est une _server tool_, comme web search : aucun `tool_result` à renvoyer.
2. **On ne télécharge que ce que Claude a produit.** Un fichier que tu as uploadé a `downloadable: false` : le télécharger renvoie une erreur 400 📖.
3. **Le conteneur n'a pas internet.** Ni appel d'API, ni `pip install`. La Files API est donc le moyen d'y faire entrer un fichier et de l'en sortir.

```mermaid
sequenceDiagram
    participant T as Ton code
    participant F as Files API
    participant C as Claude
    participant D as Conteneur (sans internet)
    T->>F: upload("streaming.csv")
    F-->>T: file_id
    T->>C: question + container_upload(file_id)<br/>+ tool code_execution
    F->>D: Le fichier est copié dans le conteneur
    loop Autant de fois que nécessaire
        C->>D: Écrit et exécute du code
        D-->>C: stdout, erreurs, fichiers
    end
    C-->>T: Analyse + file_id du graphique
    T->>F: download(file_id)
    F-->>T: churn.png
    T->>F: delete(file_id)
```

### Le code

📓 Exemple du cours : trouver ce qui pousse les abonnés d'un service de streaming à partir. Version complète, téléchargement automatique et suppression compris :

```python
from pathlib import Path
from anthropic import Anthropic

client = Anthropic()

# 1. Upload
uploaded = client.files.upload(file=("streaming.csv", Path("streaming.csv").read_bytes(), "text/csv"))

# 2. Question + fichier + tool
response = client.messages.create(
    model="claude-haiku-4-5",
    max_tokens=10000,
    messages=[{
        "role": "user",
        "content": [
            {"type": "text", "text": "Run a detailed analysis to determine major drivers of churn. "
                                     "Your final output should include at least one detailed plot."},
            {"type": "container_upload", "file_id": uploaded.id},
        ],
    }],
    tools=[{"type": "code_execution_20250825", "name": "code_execution"}],
)

# 3. Récupérer les fichiers produits
generated = []
for block in response.content:
    if block.type == "bash_code_execution_tool_result" and block.content.type == "bash_code_execution_result":
        generated += [output.file_id for output in block.content.content]

for file_id in generated:
    name = client.files.retrieve_metadata(file_id).filename
    client.files.download(file_id).write_to_file(name)

# 4. Nettoyer
for file_id in [uploaded.id, *generated]:
    client.files.delete(file_id)
```

**Quel bloc pour quel usage ?** Le même fichier n'arrive pas au même endroit :

| Bloc                 | Le fichier va                  | Pour                                   |
| -------------------- | ------------------------------ | -------------------------------------- |
| `document` / `image` | Dans le **contexte** de Claude | PDF, texte ou image à lire             |
| `container_upload`   | Dans le **conteneur**          | CSV, Excel, JSON à traiter par du code |

**Blocs de la réponse :**

| Bloc                              | Contenu                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `text`                            | L'analyse de Claude                                                                                                      |
| `server_tool_use`                 | Le code ou la commande que Claude a lancé                                                                                |
| `bash_code_execution_tool_result` | `stdout`, `stderr`, `return_code`, et les fichiers produits : des blocs `bash_code_execution_output` avec leur `file_id` |

### Ce qui persiste, et combien de temps 📖

|                                           | Durée                                                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Variables Python entre deux exécutions    | Perdues, avec la version de la tool utilisée ici. D'où la consigne du notebook : tout réimporter à chaque fois                                    |
| Fichiers du conteneur pendant une requête | Conservés                                                                                                                                         |
| Conteneur entre deux requêtes             | Nouveau à chaque fois, sauf si on renvoie `container=response.container.id`. Expire 30 jours après sa création                                    |
| Fichiers de la Files API                  | **Jusqu'à suppression**, y compris ceux produits par Claude. Expiration automatique possible à l'upload : `expires_in_seconds`, de 1 h à 90 jours |

- `delete` est **définitif**. Un fichier ne se modifie pas : on en uploade un nouveau.
- ⚠️ Un `file_id` est accessible à **tout le workspace**. Ne jamais accepter un `file_id` venant d'un utilisateur.

### Limites et prix 📖

|                     |                                                                                                                     |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Conteneur           | Python 3.11, 1 CPU, 5 Gio de RAM, 5 Gio de disque. pandas, numpy, scikit-learn, matplotlib… préinstallés            |
| Files API           | 500 Mo par fichier, 1 To par organisation                                                                           |
| Prix Files API      | Opérations gratuites. Le contenu lu dans un message est facturé en tokens d'entrée                                  |
| Prix code execution | 1 550 h gratuites par mois et par organisation, puis 0,05 $ par heure et par conteneur. Minimum facturé : 5 minutes |

Joindre un fichier déclenche la facturation du temps de conteneur, même si Claude n'exécute rien.

### Ce que contient `streaming.csv` 🧪

500 abonnés, dont 193 partis : **38,6 %** de churn, le chiffre affiché dans la leçon. Repères calculés sur le fichier, pour contrôler la réponse de Claude :

| Contacts avec le support dans l'année | Abonnés | Churn |
| ------------------------------------- | ------- | ----- |
| 0 à 1                                 | 74      | 24 %  |
| 2                                     | 137     | 25 %  |
| 3                                     | 162     | 41 %  |
| 4                                     | 90      | 57 %  |
| 5 à 6                                 | 37      | 65 %  |

Ceux qui partent regardent aussi moins : 67 h par mois en moyenne, contre 83 h. C'est une **corrélation** : le fichier ne dit pas si les contacts causent le départ ou si un même problème cause les deux.

---

## Les notebooks du dossier

Copies telles quelles des fichiers du cours.

| Fichier                                              | Leçon                            | État                                                                             |
| ---------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------- |
| [003_caching.ipynb](003_caching.ipynb)               | Prompt caching in action         | À compléter : les deux `TODO`, et l'appel final                                  |
| [005_code_execution.ipynb](005_code_execution.ipynb) | Code execution and the Files API | Complet. Le `file_id` du graphique se recopie à la main dans la dernière cellule |
| [streaming.csv](streaming.csv)                       | Données de `005`                 | À garder à côté du notebook                                                      |

> ⚠️ **Les notebooks plantent avec le SDK Python actuel.** 🧪 `chat()` envoie `temperature`, que `messages.create` n'accepte plus en version 2.25.0 : `TypeError`. Deux solutions :
>
> - supprimer la ligne `"temperature": temperature,` dans `params` (recommandé) ;
> - ou installer l'ancienne version : `pip install "anthropic<1"`.
>
> Autre changement 📖 : la Files API et la code execution ne sont plus en bêta. Les en-têtes `anthropic-beta` du notebook `005` ne sont plus nécessaires, et `client.files` remplace `client.beta.files`.

---

## Questions de vérification

**Q1.** Les réponses de Claude sont imprécises. Faut-il activer l'extended thinking tout de suite ?

<details><summary>Réponse</summary>Non. D'abord optimiser le prompt et mesurer. Le thinking ajoute du coût et de la latence.</details>

**Q2.** <code>budget_tokens=2000</code> et <code>max_tokens=2000</code> : que se passe-t-il ?

<details><summary>Réponse</summary>Erreur 400. <code>budget_tokens</code> doit être strictement inférieur à <code>max_tokens</code>, pour laisser de la place à la réponse.</details>

**Q3.** Que faire d'un bloc <code>redacted_thinking</code> en multi-tours ?

<details><summary>Réponse</summary>Le renvoyer tel quel dans l'historique. Il est illisible pour toi, mais Claude peut s'en resservir.</details>

**Q4.** Quelle position renvoient les citations pour un PDF ? Pour du texte brut ?

<details><summary>Réponse</summary>Des numéros de page pour un PDF, des index de caractères pour du texte brut.</details>

**Q5.** Tu as 5 tools et tu poses <code>cache_control</code> sur la 2e. Qu'est-ce qui est mis en cache ?

<details><summary>Réponse</summary>Les tools 1 et 2 seulement, si elles atteignent la taille minimale. Les tools 3 à 5, le system et les messages sont payés plein tarif.</details>

**Q6.** Un seul breakpoint, sur le system prompt. Les tools sont-elles en cache ?

<details><summary>Réponse</summary>Oui : elles sont lues avant le system, donc couvertes. Mais si le system change, elles sont à réécrire aussi. Un second breakpoint sur la dernière tool évite cela.</details>

**Q7.** Ton system prompt commence par « Nous sommes le 27/12/2026, 18:04:12 ». Quel effet sur le cache ?

<details><summary>Réponse</summary>Le system change à chaque seconde, donc son cache n'est jamais relu. Il faut mettre l'heure après le dernier breakpoint, par exemple dans le message utilisateur.</details>

**Q8.** <code>cache_creation_input_tokens</code> et <code>cache_read_input_tokens</code> valent 0, sans erreur. Cause probable ?

<details><summary>Réponse</summary>Contenu sous la taille minimale du modèle (4 096 tokens pour Haiku 4.5), ou aucun <code>cache_control</code> dans la requête.</details>

**Q9.** <code>input_tokens</code> vaut 12 alors que ton prompt fait 8 000 tokens. Est-ce normal ?

<details><summary>Réponse</summary>Oui. Ce champ ne compte que la partie hors cache. Total = <code>input_tokens</code> + <code>cache_creation_input_tokens</code> + <code>cache_read_input_tokens</code>.</details>

**Q10.** Claude peut-il appeler une API météo depuis la code execution ?

<details><summary>Réponse</summary>Non, le conteneur n'a pas accès à internet. Il faut récupérer les données côté client, par une tool ou un fichier uploadé.</details>

**Q11.** Tu veux que Claude calcule des statistiques sur un CSV. <code>document</code> ou <code>container_upload</code> ?

<details><summary>Réponse</summary><code>container_upload</code>, avec la tool code execution. Le fichier est traité par du code, au lieu d'être lu ligne à ligne dans le contexte.</details>

**Q12.** Peux-tu retélécharger le CSV que tu as uploadé ?

<details><summary>Réponse</summary>Non. Seuls les fichiers créés par la code execution (ou par des skills) sont téléchargeables. Tu peux en revanche le lister, lire ses métadonnées et le supprimer.</details>

**Q13.** Conversation avec un breakpoint sur le system et un sur le dernier message. Que lit et qu'écrit la 3e requête ?

<details><summary>Réponse</summary>Elle lit tools + system + Q1 + R1 + Q2, et écrit R2 + Q3.</details>

**Q14.** Ton app n'a qu'un breakpoint, sur le dernier message. Cent utilisateurs ouvrent chacun une conversation. Quel est le problème ?

<details><summary>Réponse</summary>Chacun réécrit tools + system, car chaque sauvegarde contient la première question de son auteur. Un breakpoint à la fin du system crée une sauvegarde partagée.</details>

---

## Sources

- Leçons du module : <https://academy.claude.com/courses/building-with-the-claude-api>
- Extended thinking : <https://platform.claude.com/docs/en/build-with-claude/extended-thinking>
- Adaptive thinking : <https://platform.claude.com/docs/en/build-with-claude/thinking/adaptive>
- Images : <https://platform.claude.com/docs/en/build-with-claude/vision>
- PDF : <https://platform.claude.com/docs/en/build-with-claude/pdf-support>
- Citations : <https://platform.claude.com/docs/en/build-with-claude/citations>
- Prompt caching (prix, minimums) : <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Files API : <https://platform.claude.com/docs/en/build-with-claude/files>
- Code execution : <https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool>
