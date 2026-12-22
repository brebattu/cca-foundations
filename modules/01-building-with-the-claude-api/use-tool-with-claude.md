# Tool use with Claude

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçons :** [Introducing tool use](#introducing-tool-use) · [Project overview](#project-overview) · [Tool functions](#tool-functions) · [Tool schemas](#tool-schemas) · [Handling message blocks](#handling-message-blocks) · [Sending tool results](#sending-tool-results) · [Multi-turn conversations with tools](#multi-turn-conversations-with-tools) · [Implementing multiple turns](#implementing-multiple-turns) · [Using multiple tools](#using-multiple-tools) · [Fine grained tool calling](#fine-grained-tool-calling) · [The text edit tool](#the-text-edit-tool) · [The web search tool](#the-web-search-tool)
> **Objectif certification :** Claude Certified Architect – Foundations

**D'où vient le contenu :** les leçons Skilljar et leurs vidéos n'ont pas pu être lues.

- 📓 = tiré des notebooks du cours, rangés dans ce dossier.
- 📖 = tiré de la doc publique Anthropic. C'est le cas de toute la leçon _The web search tool_, qui n'a pas de notebook ici.

---

## À retenir

1. **Claude n'exécute jamais ta fonction.** Il renvoie un bloc `tool_use` (nom + arguments), ton code exécute, puis renvoie un `tool_result`.
2. Une tool = une **fonction** (ton code) + un **schéma** (`name`, `description`, `input_schema`). La **description** est ce qui pèse le plus sur la qualité des appels.
3. `stop_reason == "tool_use"` → Claude attend un résultat. C'est la **condition de la boucle**.
4. Toujours renvoyer dans l'historique le **`content` complet** de Claude (texte + `tool_use`), pas seulement le texte.
5. Un `tool_result` par `tool_use`, relié par `tool_use_id`, **tous dans un seul message `user`**.
6. Une fonction qui plante → `tool_result` avec `is_error: true`. Claude lit l'erreur et peut corriger.
7. **Fine grained** : les arguments arrivent sans attente, mais **sans validation JSON** par l'API. À toi de valider.
8. **Text edit tool** : schéma fourni par Anthropic, exécution par **ton** code. **Web search tool** : tout est exécuté **chez Anthropic**.

---

## Introducing tool use

Sans tool, Claude ne connaît que ses données d'entraînement et le prompt. Une tool lui donne accès à des données à jour ou à une action.

```mermaid
sequenceDiagram
    participant U as Utilisateur
    participant S as Ton code
    participant C as Claude
    U->>S: Question
    S->>C: messages + tools (schémas)
    C-->>S: tool_use (nom, arguments)<br/>stop_reason = "tool_use"
    S->>S: Exécute la fonction
    S->>C: Historique + tool_result
    C-->>S: Réponse finale<br/>stop_reason = "end_turn"
    S-->>U: Réponse
```

## Project overview

📓 Le projet du module : un assistant qui **pose des rappels**, par exemple « rappelle-moi mon rendez-vous 177 jours après le 1er janvier 2050 ».

| Limite de Claude                        | Tool                                                    |
| --------------------------------------- | ------------------------------------------------------- |
| Ne connaît pas l'heure exacte           | `get_current_datetime`                                  |
| Peut se tromper dans un calcul de dates | `add_duration_to_datetime`                              |
| Ne peut pas créer de rappel             | `set_reminder` (simulé par un `print` dans le notebook) |

## Tool functions

Une fonction Python ordinaire. 📓

```python
def get_current_datetime(date_format="%Y-%m-%d %H:%M:%S"):
    if not date_format:
        raise ValueError("date_format cannot be empty")
    return datetime.now().strftime(date_format)
```

- **Noms explicites** pour la fonction et ses paramètres.
- **Valider les entrées** : Claude peut fournir un argument incorrect.
- **Messages d'erreur utiles** : Claude les lit et s'en sert pour réessayer.

## Tool schemas

Le schéma décrit la fonction à Claude. 📓 (description raccourcie)

```python
get_current_datetime_schema = ToolParam({
    "name": "get_current_datetime",
    "description": "Returns the current date and time formatted according to the specified format string. Use this tool when you need to know the current date and time...",
    "input_schema": {                      # JSON Schema
        "type": "object",
        "properties": {
            "date_format": {
                "type": "string",
                "description": "Python strftime format codes. For example '%H:%M' ...",
                "default": "%Y-%m-%d %H:%M:%S",
            }
        },
        "required": [],                    # aucun argument obligatoire
    },
})
```

| Champ          | Rôle                                           | Règle 📖                                   |
| -------------- | ---------------------------------------------- | ------------------------------------------ |
| `name`         | Identifie la tool                              | `^[a-zA-Z0-9_-]{1,128}$`                   |
| `description`  | Quoi, quand l'utiliser (et quand non), limites | Au moins 3-4 phrases                       |
| `input_schema` | Arguments attendus                             | JSON Schema, une description par propriété |

`ToolParam` sert au typage dans l'éditeur. Un simple `dict` marche aussi. Pour une liste fermée de valeurs, `enum` est plus net qu'une énumération dans la description (le notebook décrit `unit` en texte).

## Handling message blocks

Avec des tools, `message.content` contient **plusieurs blocs** : souvent un `text`, puis un ou plusieurs `tool_use`.

```json
[
  { "type": "text", "text": "Let me calculate that date first." },
  {
    "type": "tool_use",
    "id": "toolu_01X...",
    "name": "add_duration_to_datetime",
    "input": { "datetime_str": "2050-01-01", "duration": 177, "unit": "days" }
  }
]
```

Deux conséquences 📓 :

- `add_assistant_message` ajoute **tout** `message.content` à l'historique. Sans le bloc `tool_use`, le `tool_result` suivant n'a plus de correspondance et l'API renvoie une 400.
- `content[0].text` n'est plus fiable : on filtre par type, comme `text_from_message`.

## Sending tool results

Le résultat part dans un message **`user`** :

```python
{
    "type": "tool_result",
    "tool_use_id": tool_request.id,        # id du bloc tool_use correspondant
    "content": json.dumps(tool_output),    # texte, ou liste de blocs (text, image, document...)
    "is_error": False,
}
```

Règles 📖 :

- Le message `user` suit **immédiatement** le message `assistant` qui contient les `tool_use`.
- Les `tool_result` viennent **en premier** dans `content`, l'éventuel texte après.
- Plusieurs `tool_use` dans une réponse → **tous** les résultats dans **un seul** message. Les séparer habitue Claude à ne plus faire d'appels parallèles.
- La requête de suivi contient toujours `tools`.

## Multi-turn conversations with tools

Une question peut demander **plusieurs appels successifs**, chacun dépendant du précédent. Trace réelle du notebook 📓 :

```mermaid
flowchart TD
    Q["user : rappel 177 jours<br/>après le 1er janvier 2050"] --> A1["assistant : tool_use<br/>add_duration_to_datetime"]
    A1 --> R1["user : tool_result<br/>Monday, June 27, 2050"]
    R1 --> A2["assistant : tool_use<br/>set_reminder"]
    A2 --> R2["user : tool_result<br/>null"]
    R2 --> F["assistant : texte final<br/>stop_reason = end_turn"]
```

On ne connaît pas le nombre d'appels à l'avance : il faut une **boucle**.

## Implementing multiple turns

📓

```python
def run_conversation(messages):
    while True:
        response = chat(messages, tools=[...])
        add_assistant_message(messages, response)     # content complet

        if response.stop_reason != "tool_use":        # plus rien à exécuter
            break

        tool_results = run_tools(response)            # un tool_result par tool_use
        add_user_message(messages, tool_results)      # tous dans un seul message user
    return messages
```

`run_tools` parcourt les blocs `tool_use` et entoure chaque exécution d'un `try/except` : une exception devient un `tool_result` avec `is_error: True` au lieu d'arrêter le programme.

À ajouter en production : un **nombre maximal de tours**, et un traitement de `max_tokens` (réponse coupée : ne pas exécuter un appel incomplet).

## Using multiple tools

Une fois la boucle en place, ajouter une tool demande 3 choses 📓 :

1. la **fonction** et son **schéma** ;
2. le schéma dans la liste **`tools`** ;
3. une branche dans **`run_tool`**.

```python
def run_tool(tool_name, tool_input):
    if tool_name == "get_current_datetime":
        return get_current_datetime(**tool_input)
    elif tool_name == "add_duration_to_datetime":
        return add_duration_to_datetime(**tool_input)
    elif tool_name == "set_reminder":
        return set_reminder(**tool_input)
```

> ⚠️ Un nom inconnu renvoie ici `None`, donc `"null"` avec `is_error: False` : Claude croit que tout va bien. Ajouter `else: raise ValueError(...)`, comme le fait le notebook du text editor.

### `tool_choice` : qui décide de l'appel ? 📖

| Valeur                            | Effet                                 |
| --------------------------------- | ------------------------------------- |
| `{"type": "auto"}`                | Claude décide (défaut)                |
| `{"type": "any"}`                 | Au moins une tool, au choix de Claude |
| `{"type": "tool", "name": "..."}` | Cette tool, obligatoirement           |
| `{"type": "none"}`                | Aucune tool                           |

`any` et `tool` renvoient une **400** sur Fable 5.1/5.2, Opus 5.5/5.6 et Sonnet 5.5/5.6. Sur ces modèles : `auto` + consigne dans le prompt, ou [structured outputs](../01-building-with-the-claude-api/response-streaming.md#structured-data) pour obtenir du JSON.

`disable_parallel_tool_use: true` (dans `tool_choice`) limite à un appel par réponse.

## Fine grained tool calling

Tools + streaming : les arguments arrivent en `input_json_delta` (voir [Response Streaming](../01-building-with-the-claude-api/response-streaming.md)). Avec le helper du SDK, on lit l'événement `input_json` 📓 :

```python
if chunk.type == "input_json" and chunk.partial_json:
    print(chunk.partial_json, end="")
```

|          | Défaut                                                                   | Fine grained                                   |
| -------- | ------------------------------------------------------------------------ | ---------------------------------------------- |
| Envoi    | L'API met chaque paramètre **en tampon** et le valide avant de l'envoyer | Fragments envoyés **dès leur génération**      |
| Ressenti | Pause, puis arrivée en bloc sur un gros paramètre                        | Flux continu                                   |
| JSON     | Validé par l'API                                                         | **Peut être invalide ou incomplet**            |
| Usage    | Cas général                                                              | Gros arguments à afficher ou traiter en direct |

**Activation**

|           | Code                                                               |
| --------- | ------------------------------------------------------------------ |
| Cours 📓  | En-tête bêta `fine-grained-tool-streaming-2025-05-14`              |
| Actuel 📖 | `"eager_input_streaming": True` sur chaque tool, sans en-tête bêta |

**Si le JSON est invalide 📖 :** ne pas exécuter la tool, renvoyer un `tool_result` avec `is_error: True` et le texte reçu dans `{"INVALID_JSON": "..."}`.

**Ce que montre le notebook 📓 :** un prompt piège pousse Claude à écrire `"word_count": undefined`, qui n'est pas du JSON. Même **sans** fine grained, `meta` arrive alors comme une **chaîne** au lieu d'un objet, et `save_article(**kwargs)` répond quand même « Article saved! ». Conclusion : **valider les arguments** avant d'exécuter, dans les deux modes.

## The text edit tool

Claude connaît déjà le schéma de cette tool : on ne déclare que `type` et `name`. **L'exécution reste à ta charge** (lire et écrire les fichiers). 📓

```python
{"type": "text_editor_20250728", "name": "str_replace_based_edit_tool"}
```

| Commande 📖   | Paramètres (en plus de `path`) | Effet                                      |
| ------------- | ------------------------------ | ------------------------------------------ |
| `view`        | `view_range` (optionnel)       | Lit un fichier ou liste un dossier         |
| `str_replace` | `old_str`, `new_str`           | Remplace un texte qui doit être **unique** |
| `create`      | `file_text`                    | Crée un fichier                            |
| `insert`      | `insert_line`, `insert_text`   | Insère après la ligne donnée (0 = début)   |

> ⚠️ **Deux écarts entre le notebook et la doc actuelle**
>
> - `insert` : le notebook lit `new_str`, l'API envoie `insert_text`. Testé en local : l'appel échoue avec `Error: 'new_str'`. Correction : `tool_input["insert_text"]` dans `run_tool`.
> - `undo_edit` n'existe plus depuis la version `20250429`. Ce code n'est jamais appelé.

**Sécurité :** limiter les chemins à un dossier de travail et sauvegarder avant modification. Le `_validate_path` du notebook compare des chaînes avec `startswith` : `/projet-secret` passe pour un sous-dossier de `/projet` (testé). Utiliser `Path.resolve()` + `is_relative_to()`.

## The web search tool

📖 **Server tool** : Anthropic lance la recherche. Aucune fonction à écrire, aucun `tool_result` à renvoyer.

```python
web_search_schema = {
    "type": "web_search_20250305",
    "name": "web_search",
    "max_uses": 5,                       # nombre maximal de recherches
    "allowed_domains": ["nih.gov"],      # OU blocked_domains, jamais les deux (400)
}

response = client.messages.create(
    model="claude-opus-5-6",
    max_tokens=4096,
    messages=[{"role": "user", "content": "What's the best exercise for gaining leg muscle?"}],
    tools=[web_search_schema],
)
```

| Bloc de la réponse       | Contenu                                                              |
| ------------------------ | -------------------------------------------------------------------- |
| `server_tool_use`        | La requête lancée (`input.query`)                                    |
| `web_search_tool_result` | Liste de résultats : `url`, `title`, `page_age`, `encrypted_content` |
| `text`                   | La réponse, avec `citations` : `url`, `title`, `cited_text`          |

- **Versions :** `web_search_20250305` est la version de base. `web_search_20260209` et `web_search_20260318` ajoutent le filtrage dynamique des résultats (Claude 4.6 et suivants).
- **Prix :** 10 $ pour 1 000 recherches, plus les tokens. Une recherche en erreur n'est pas facturée.
- **Erreurs :** réponse HTTP **200** avec un `error_code` dans `web_search_tool_result` (ex. `max_uses_exceeded`).
- **`stop_reason: "pause_turn"` :** tour long mis en pause. Renvoyer le message `assistant` tel quel pour continuer.
- **Activation :** active par défaut. Un admin peut la désactiver dans la Console (→ 400).

### Qui fait quoi ?

|                    | Schéma    | Exécution |
| ------------------ | --------- | --------- |
| Tool personnalisée | Toi       | Toi       |
| Text edit tool     | Anthropic | Toi       |
| Web search tool    | Anthropic | Anthropic |

---

## Les notebooks du dossier

| Notebook                                                                 | Leçons                                       | À observer                                              |
| ------------------------------------------------------------------------ | -------------------------------------------- | ------------------------------------------------------- |
| [001_tools_009.ipynb](001_tools_009.ipynb)                               | De _Tool functions_ à _Using multiple tools_ | Deux tools enchaînées par la boucle                     |
| [003_tool_streaming_completed.ipynb](003_tool_streaming_completed.ipynb) | _Fine grained tool calling_                  | Les arguments streamés et le JSON invalide              |
| [005_text_editor_tool.ipynb](005_text_editor_tool.ipynb)                 | _The text edit tool_                         | L'implémentation des commandes (prompt final à remplir) |

> ⚠️ **SDK :** ces notebooks passent `temperature`, supprimé des versions récentes du SDK Python (`TypeError` constaté en 2.25.0). Pour les lancer sans toucher au code : `pip install "anthropic<1" python-dotenv`. Sinon, retirer `temperature` de `chat` / `chat_stream`.

---

## Questions de vérification

**Q1.** Qui exécute la fonction quand Claude « utilise » une tool personnalisée ?

<details><summary>Réponse</summary>Ton code. Claude renvoie seulement un bloc <code>tool_use</code> avec le nom et les arguments.</details>

**Q2.** Claude appelle rarement la bonne tool. Que corriger en premier ?

<details><summary>Réponse</summary>La <code>description</code> : ce que fait la tool, quand l'utiliser, quand ne pas l'utiliser, ses limites.</details>

**Q3.** Pourquoi ne pas ajouter seulement le texte de Claude à l'historique ?

<details><summary>Réponse</summary>Le bloc <code>tool_use</code> serait perdu. Le <code>tool_result</code> suivant ne correspondrait à rien et l'API renverrait une 400.</details>

**Q4.** Claude renvoie 3 blocs `tool_use`. Combien de messages renvoyer ?

<details><summary>Réponse</summary>Un seul message <code>user</code>, avec 3 <code>tool_result</code>, chacun avec son <code>tool_use_id</code>.</details>

**Q5.** Quelle condition arrête la boucle du cours ?

<details><summary>Réponse</summary><code>response.stop_reason != "tool_use"</code>.</details>

**Q6.** Ta fonction lève une exception. Que faire ?

<details><summary>Réponse</summary>Renvoyer quand même un <code>tool_result</code>, avec <code>is_error: true</code> et un message clair. Claude peut corriger ses arguments et réessayer.</details>

**Q7.** Que gagne-t-on et que perd-on avec le fine grained tool calling ?

<details><summary>Réponse</summary>On gagne en latence : les arguments arrivent dès leur génération. On perd la validation JSON de l'API : le code doit gérer un JSON invalide ou incomplet.</details>

**Q8.** Différence entre la text edit tool et la web search tool ?

<details><summary>Réponse</summary>Les deux ont un schéma fourni par Anthropic. La text edit tool est exécutée par ton code, la web search tool par les serveurs d'Anthropic.</details>

**Q9.** `str_replace` trouve 2 occurrences de `old_str`. Que doit renvoyer ton code ?

<details><summary>Réponse</summary>Une erreur (<code>is_error: true</code>) qui demande plus de contexte, sans modifier le fichier.</details>

**Q10.** Une recherche web échoue. Ton `try/except` autour de l'appel API la voit-il ?

<details><summary>Réponse</summary>Non. L'API renvoie un HTTP 200 : il faut lire <code>error_code</code> dans le bloc <code>web_search_tool_result</code>.</details>

---

## Pour aller plus loin (hors leçons)

- **Tool runner** (bêta, SDK) : `@beta_tool` + `client.beta.messages.tool_runner(...)` génère le schéma depuis la fonction et gère la boucle. La boucle manuelle reste utile pour faire valider une action par un humain.
- **`strict: true`** sur une tool : arguments conformes au schéma quand `stop_reason` vaut `tool_use`. Le schéma doit avoir `additionalProperties: false`.

Sources :

- Définir une tool, `tool_choice` : <https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools>
- `tool_result`, erreurs : <https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls>
- Appels parallèles : <https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use>
- Fine-grained tool streaming : <https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming>
- Text editor tool : <https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool>
- Web search tool (versions, prix) : <https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool>
