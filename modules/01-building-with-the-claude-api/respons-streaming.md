# Response Streaming · Structured Data

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçons :** Response Streaming · [Structured Data](#structured-data)
> **Objectif certification :** Claude Certified Architect – Foundations

---

## À retenir

1. Sans streaming, l'API renvoie la réponse **en une fois**, à la fin de la génération. Avec `stream=True`, elle renvoie une suite d'**événements SSE** (server-sent events) au fil de la génération.
2. Ordre fixe : `message_start` → pour chaque bloc de contenu `content_block_start` / `content_block_delta`\* / `content_block_stop` → `message_delta` → `message_stop`.
3. Le texte arrive dans les **`content_block_delta`** de type `text_delta`.
4. `stop_reason` et le nombre de tokens de sortie arrivent dans **`message_delta`** (compteurs `usage` **cumulés**).
5. `ping` peut apparaître n'importe où ; `error` peut arriver en cours de flux (ex. `overloaded_error`).
6. En Python : `client.messages.stream(...)` + `stream.text_stream` pour le texte, `stream.get_final_message()` pour le message complet.
7. **Structured Data (cours)** : prefill `assistant` avec ` ```json ` + `stop_sequences=["```"]` pour obtenir du JSON brut, sans commentaire.
8. **Structured Data (API actuelle)** : le prefill renvoie une 400 sur les modèles postérieurs à Claude 4.5. On utilise les **structured outputs** (`output_config.format`, ou `client.messages.parse()` en Python).

---

## Structure du flux

```mermaid
flowchart TD
    MS["message_start<br/>Message vide (id, model, usage.input_tokens)"] --> CBS
    subgraph BLOC["Pour chaque bloc de contenu (index 0, 1, ...)"]
        CBS["content_block_start<br/>type du bloc : text, tool_use, thinking..."] --> CBD["content_block_delta (× N)<br/>morceaux de contenu"]
        CBD --> CBSTOP["content_block_stop"]
    end
    CBSTOP --> MD["message_delta<br/>stop_reason, usage.output_tokens"]
    MD --> MSTOP["message_stop"]
```

## Les événements

| Événement             | Fréquence           | Contenu utile                                                              |
| --------------------- | ------------------- | -------------------------------------------------------------------------- |
| `message_start`       | 1 fois, au début    | Objet `Message` avec `content: []`, `id`, `model`, `usage.input_tokens`    |
| `content_block_start` | 1 par bloc          | `index` du bloc + `content_block` vide (`{"type": "text", "text": ""}`)    |
| `content_block_delta` | N par bloc          | `index` + `delta` (voir types ci-dessous)                                  |
| `content_block_stop`  | 1 par bloc          | `index` du bloc terminé                                                    |
| `message_delta`       | 1 ou plus, à la fin | `delta.stop_reason`, `delta.stop_sequence`, `usage.output_tokens` (cumulé) |
| `message_stop`        | 1 fois, à la fin    | Rien : signale la fin du flux                                              |
| `ping`                | 0 à N, n'importe où | Rien : maintien de la connexion                                            |
| `error`               | Rare                | `error.type` (ex. `overloaded_error`, équivalent d'une 529) + `message`    |

L'`index` d'un bloc correspond à sa position dans le tableau `content` du message final. Certains blocs arrivent **entiers, sans delta** (`redacted_thinking`, résultats d'outils serveur comme `web_search_tool_result`).

### Types de `delta` dans `content_block_delta`

| `delta.type`       | Bloc concerné | Champ                                                                                       |
| ------------------ | ------------- | ------------------------------------------------------------------------------------------- |
| `text_delta`       | `text`        | `text` : morceau de texte                                                                   |
| `input_json_delta` | `tool_use`    | `partial_json` : morceau de **JSON partiel** à concaténer, à parser au `content_block_stop` |
| `thinking_delta`   | `thinking`    | `thinking` : morceau de raisonnement                                                        |
| `signature_delta`  | `thinking`    | `signature` : envoyé juste avant `content_block_stop`                                       |

## Exemple de flux brut (SSE)

Réponse à « Hello » (doc officielle) :

```text
event: message_start
data: {"type": "message_start", "message": {"id": "msg_1nZd...", "type": "message", "role": "assistant", "content": [], "model": "claude-opus-5-5", "stop_reason": null, "stop_sequence": null, "usage": {"input_tokens": 25, "output_tokens": 1}}}

event: content_block_start
data: {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}

event: ping
data: {"type": "ping"}

event: content_block_delta
data: {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "Hello"}}

event: content_block_delta
data: {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "!"}}

event: content_block_stop
data: {"type": "content_block_stop", "index": 0}

event: message_delta
data: {"type": "message_delta", "delta": {"stop_reason": "end_turn", "stop_sequence": null}, "usage": {"output_tokens": 15}}

event: message_stop
data: {"type": "message_stop"}
```

## En code (Python)

### 1. Bas niveau : itérer sur les événements

`stream=True` sur `messages.create` renvoie un itérateur d'événements, sans accumulation.

```python
from anthropic import Anthropic

client = Anthropic()
model = "claude-opus-5-5"

stream = client.messages.create(
    model=model,
    max_tokens=1000,
    messages=[{"role": "user", "content": "Écris une phrase sur la mer."}],
    stream=True,
)

for event in stream:
    match event.type:
        case "message_start":
            print(f"[start] id={event.message.id} input_tokens={event.message.usage.input_tokens}")
        case "content_block_start":
            print(f"[bloc {event.index}] type={event.content_block.type}")
        case "content_block_delta":
            if event.delta.type == "text_delta":
                print(event.delta.text, end="", flush=True)
        case "content_block_stop":
            print(f"\n[bloc {event.index} terminé]")
        case "message_delta":
            print(f"[fin] stop_reason={event.delta.stop_reason} output_tokens={event.usage.output_tokens}")
        case "message_stop":
            print("[stop]")
```

### 2. Haut niveau : le helper `messages.stream`

Le helper accumule le message pour toi : c'est la forme recommandée.

```python
with client.messages.stream(
    model=model,
    max_tokens=1000,
    messages=[{"role": "user", "content": "Écris une phrase sur la mer."}],
) as stream:
    for text in stream.text_stream:  # uniquement les text_delta
        print(text, end="", flush=True)

    final = stream.get_final_message()  # Message complet, comme sans streaming

print(f"\n{final.stop_reason} · {final.usage.output_tokens} tokens")
```

- `text_stream` : ne donne que le texte. Pour tous les événements, itérer directement sur `stream` (`for event in stream:`).
- `get_final_message()` : même objet `Message` qu'un appel non streamé (utile pour l'ajouter à l'historique d'une conversation multi-tour).
- Avec le SDK, un événement `error` en cours de flux n'est pas reçu comme événement : le SDK lève une exception (`anthropic.APIStatusError`).

---

## Structured Data

Objectif : récupérer **uniquement** le contenu voulu (JSON, code, liste de commandes...), sans phrase d'intro ni bloc markdown autour, pour pouvoir le parser directement.

### Technique du cours : prefill + stop sequence

````mermaid
flowchart LR
    U["user : Génère un JSON..."] --> A["assistant (prefill) :<br/>```json"]
    A --> C["Claude continue<br/>directement par le JSON"]
    C --> S{"stop_sequences<br/>['```']"}
    S --> R["Réponse = JSON seul"]
````

1. **Prefill** : on ajoute en dernier un message `assistant` qui contient ` ```json `. Claude croit avoir déjà ouvert le bloc de code et enchaîne sur le JSON.
2. **`stop_sequences`** : la génération s'arrête dès que Claude écrit ` ``` ` (fermeture du bloc). La séquence d'arrêt n'est pas incluse dans la réponse, et `stop_reason` vaut `stop_sequence`.
3. La réponse ne contient que le JSON : `json.loads(text.strip())`.

````python
import json

messages = []
add_user_message(messages, "Génère un exemple de règle EventBridge en JSON.")
add_assistant_message(messages, "```json")   # prefill

text = chat(messages, stop_sequences=["```"])  # chat() transmet stop_sequences à messages.create
data = json.loads(text.strip())
````

La technique ne se limite pas au JSON : n'importe quel contenu délimité (` ```python `, ` ```bash `...) fonctionne pareil.

> ⚠️ Comme pour [Temperature](temperature.md), ce code correspond au cours. Sur Claude Opus 4.6, Sonnet 4.6 et tous les modèles plus récents, un prefill `assistant` en fin de `messages` renvoie une **erreur 400**, quelle que soit la version d'API. Seuls Claude 4.5 et les modèles antérieurs l'acceptent encore.

### Équivalent actuel : structured outputs

On donne un **schéma JSON** dans `output_config.format`. La réponse (bloc `text`) est un JSON **garanti conforme** au schéma : plus besoin de prefill ni de stop sequence.

Avec le SDK Python, le plus simple : un modèle Pydantic + `messages.parse()`, qui envoie le schéma, valide la réponse et renvoie l'objet dans `parsed_output`.

```python
from anthropic import Anthropic
from pydantic import BaseModel

client = Anthropic()

class Contact(BaseModel):
    name: str
    email: str
    plan_interest: str
    demo_requested: bool

response = client.messages.parse(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Extrait les infos : John Smith (john@example.com) veut une démo du plan Enterprise mardi."}],
    output_format=Contact,   # le SDK l'envoie en output_config.format
)

print(response.parsed_output)  # Contact(name='John Smith', ...)
```

Sans Pydantic (schéma brut) :

```python
response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[...],
    output_config={
        "format": {
            "type": "json_schema",
            "schema": {
                "type": "object",
                "properties": {"name": {"type": "string"}, "email": {"type": "string"}},
                "required": ["name", "email"],
                "additionalProperties": False,
            },
        }
    },
)
data = json.loads(next(b.text for b in response.content if b.type == "text"))
```

|            | Prefill + stop sequence (cours)               | Structured outputs (actuel)                                                                              |
| ---------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Modèles    | Claude 4.5 et antérieurs                      | Tous les modèles                                                                                         |
| Garantie   | Aucune : JSON pas forcément valide ni complet | JSON conforme au schéma                                                                                  |
| Paramètres | message `assistant` final + `stop_sequences`  | `output_config.format` (ou `parse(output_format=...)`)                                                   |
| Formats    | Tout contenu délimité (JSON, code...)         | JSON uniquement. Pour un autre format : consigne dans le `system` prompt, puis vérification dans le code |

Cas où la sortie peut quand même ne pas respecter le schéma : `stop_reason: "refusal"` et `stop_reason: "max_tokens"` (réponse coupée). Toujours vérifier `stop_reason`.

> `output_format` en paramètre brut de l'API est **déprécié** (remplacé par `output_config.format`). En Python, `parse(output_format=MonModele)` reste valide : le SDK le convertit.

---

## Questions de vérification

**Q1.** Dans quel événement se trouve le texte généré ?

<details><summary>Réponse</summary><code>content_block_delta</code>, avec un <code>delta</code> de type <code>text_delta</code> (champ <code>text</code>).</details>

**Q2.** Où lire le `stop_reason` et le nombre de tokens de sortie ?

<details><summary>Réponse</summary>Dans <code>message_delta</code> : <code>delta.stop_reason</code> et <code>usage.output_tokens</code>, qui est un total cumulé et non un incrément.</details>

**Q3.** Que contient `message_start` ?

<details><summary>Réponse</summary>Un objet <code>Message</code> avec un <code>content</code> vide, l'<code>id</code>, le <code>model</code> et l'<code>usage</code> (tokens d'entrée).</details>

**Q4.** Comment est streamé l'`input` d'un bloc `tool_use` ?

<details><summary>Réponse</summary>En <code>input_json_delta</code> : des morceaux de JSON partiel (<code>partial_json</code>) à concaténer et parser une fois le <code>content_block_stop</code> reçu.</details>

**Q5.** Ton code reçoit un événement de type inconnu. Que faire ?

<details><summary>Réponse</summary>L'ignorer sans planter : la doc prévient que de nouveaux types d'événements peuvent être ajoutés (ex. <code>ping</code> à tout moment).</details>

**Q6.** Comment récupérer le message complet en streamant avec le SDK Python ?

<details><summary>Réponse</summary><code>stream.get_final_message()</code> dans le bloc <code>with client.messages.stream(...)</code>.</details>

**Q7.** Dans la technique du cours, à quoi servent le prefill ` ```json ` et `stop_sequences=["```"]` ?

<details><summary>Réponse</summary>Le prefill fait commencer Claude directement par le JSON (pas d'intro). La stop sequence coupe la génération à la fermeture du bloc de code (pas de commentaire après). Il reste le JSON seul, parsable avec <code>json.loads</code>.</details>

**Q8.** Quel `stop_reason` obtient-on quand la génération s'arrête sur une stop sequence ? Le texte de la séquence est-il dans la réponse ?

<details><summary>Réponse</summary><code>stop_sequence</code> (la séquence est indiquée dans le champ <code>stop_sequence</code>). Non, elle n'est pas incluse dans le texte.</details>

**Q9.** Le même code avec prefill renvoie une 400 sur `claude-opus-5-5`. Pourquoi, et par quoi le remplacer ?

<details><summary>Réponse</summary>Le prefill n'est accepté que jusqu'à Claude 4.5. Pour du JSON : structured outputs (<code>output_config.format</code> avec un schéma JSON, ou <code>client.messages.parse(output_format=ModelePydantic)</code>).</details>

**Q10.** Avec structured outputs, dans quels cas la sortie peut-elle ne pas respecter le schéma ?

<details><summary>Réponse</summary>Refus (<code>stop_reason: "refusal"</code>) et réponse coupée (<code>stop_reason: "max_tokens"</code>).</details>

---

## Pour aller plus loin (hors vidéo)

- **Pourquoi streamer en dehors de l'UX** : le SDK Python refuse une requête non streamée qu'il estime à plus de ~10 minutes (`max_tokens` élevé). Le streaming + `get_final_message()` évite ce timeout sans traiter les événements un par un.
- **Reprise après coupure** (Claude 4.6 et suivants) : renvoyer une requête avec un message `user` contenant la réponse partielle et une consigne de reprise (le préremplissage `assistant` n'est plus accepté). Seuls les blocs `text` peuvent être repris, pas `tool_use` ni `thinking`.
- **Thinking** : avec `display: "omitted"` (défaut sur les modèles récents), le bloc `thinking` s'ouvre, reçoit un `thinking_delta` vide puis un `signature_delta`, et se ferme.

Sources :

- Prefill et alternatives (400 après Claude 4.5) : <https://platform.claude.com/docs/en/build-with-claude/working-with-messages>
- Structured outputs (`output_config.format`, `parse()`, dépréciation de `output_format`, sorties invalides) : <https://platform.claude.com/docs/en/build-with-claude/structured-outputs>
- Streaming Messages (types d'événements, exemple SSE, reprise) : <https://platform.claude.com/docs/en/build-with-claude/streaming>
- SDK Python (noms des événements, `messages.parse`, `output_config` et `stop_sequences` vérifiés sur v2.22.0) : <https://github.com/anthropics/anthropic-sdk-python>
