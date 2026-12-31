# Model Context Protocol

> **Cours :** Building with the Claude API (Anthropic Academy)
> **Leçons :** [Introducing MCP](#introducing-mcp) · [MCP clients](#mcp-clients) · [Project setup](#project-setup) · [Defining tools with MCP](#defining-tools-with-mcp) · [The server inspector](#the-server-inspector) · [Implementing a client](#implementing-a-client) · [Defining resources](#defining-resources) · [Accessing resources](#accessing-resources) · [Defining prompts](#defining-prompts) · [Prompts in the client](#prompts-in-the-client) · [MCP review](#mcp-review)
> **Objectif certification :** Claude Certified Architect – Foundations

**D'où vient le contenu :** les pages publiques des leçons (Claude Academy), lues sous forme de résumés, sans les vidéos ni le projet `cli_project.zip`. La page _MCP review_ n'a pas pu être lue : cette section est une synthèse des autres leçons et de la spécification.

- 📖 = tiré d'une doc officielle (spécification MCP, Claude Code, API Claude, Spec Kit), hors leçon. Vérifié le 28/12/2026.
- 🧪 = testé en local, sans appel à l'API Claude. Le code est une **reconstitution** d'après les leçons : il peut différer du projet du cours dans les détails.

---

## À retenir

1. **MCP** = protocole standard entre une application d'IA et des services externes. Les tools sont écrites et maintenues dans un **MCP server**, plus dans ton application.
2. **Host → client → server** : l'application (host) crée **un client par server**. Le client est un composant de l'application, pas un programme à installer.
3. Un server est **local** (transport stdio, lancé en sous-processus) ou **distant** (HTTP). Le protocole est le même.
4. Trois primitives, **trois décideurs** : **tool** = le modèle, **resource** = l'application, **prompt** = l'utilisateur.
5. **Tool ou resource ?** Si Claude doit choisir quand s'en servir, ou s'il y a une action : tool. Si ton application sait déjà quelle donnée fournir : resource.
6. Une **resource** a une URI : fixe (**direct**) ou avec paramètres (**templated**).
7. Un **MCP prompt** n'est qu'**une des sources** du menu `/` de Claude Code, avec les commandes intégrées et les skills.

---

## Introducing MCP

**Le problème :** pour un chatbot branché sur GitHub, il faudrait écrire, tester et maintenir un schéma et une fonction pour chaque fonctionnalité de GitHub.

**Avec MCP :** un server GitHub fournit ces tools toutes faites. Ton application s'y connecte.

|                                | Tool use seul        | Tool use + MCP                 |
| ------------------------------ | -------------------- | ------------------------------ |
| Qui écrit schémas et fonctions | Toi                  | L'auteur du MCP server         |
| Où s'exécute la fonction       | Dans ton application | Dans le MCP server             |
| Comment Claude demande l'appel | Bloc `tool_use`      | Bloc `tool_use`, **identique** |

MCP ne remplace donc pas le [tool use](../04-tool-use-with-claude/tool-use-with-claude.md) : il change **qui fournit et exécute** les tools. N'importe qui peut écrire un server ; les fournisseurs de services publient souvent le leur.

## MCP clients

📖 Trois rôles :

| Rôle       | Définition                                                        | Exemple                              |
| ---------- | ----------------------------------------------------------------- | ------------------------------------ |
| **Host**   | L'application d'IA. Elle parle à Claude et gère les autorisations | Claude Code, Claude Desktop, ton CLI |
| **Client** | Composant du host, relié à **un seul** server                     | La classe `MCPClient` du cours       |
| **Server** | Programme qui expose tools, resources et prompts                  | `mcp_server.py`, server GitHub       |

```mermaid
flowchart LR
    subgraph HOST["Host : ton application"]
        A["Logique + appels à Claude"]
        C1["Client 1"]
        C2["Client 2"]
        A --- C1
        A --- C2
    end
    C1 <-->|"stdio"| S1["Server local<br/>sous-processus"]
    C2 <-->|"HTTP"| S2["Server distant"]
    A <-->|"API"| CL["Claude"]
```

### Local ou distant ?

MCP est indépendant du transport. 📖 La spécification définit deux transports standards :

|                     | **stdio**                                   | **Streamable HTTP**                             |
| ------------------- | ------------------------------------------- | ----------------------------------------------- |
| Où tourne le server | Sur ta machine                              | En général à distance (`localhost` possible)    |
| Qui le démarre      | Le client, en sous-processus                | Il tourne déjà, le client s'y connecte          |
| Adapté à            | Fichiers, git, base locale, outil personnel | Service partagé entre utilisateurs, SaaS, OAuth |
| Dans Claude Code    | `claude mcp add <nom> -- <commande>`        | `claude mcp add --transport http <nom> <url>`   |

« Server » désigne donc un **rôle**, pas une machine distante. L'ancien transport HTTP+SSE est déprécié.

### Faut-il toujours un client ?

- **Pour l'utiliser, oui** : il faut quelque chose qui parle le protocole en face. Mais tu n'as à l'écrire que si tu construis **ton propre host**. Claude Code et Claude Desktop ont déjà le leur.
- **Pour le démarrer, non** : un server est un programme ordinaire. L'inspector, ou un script qui envoie du JSON-RPC, suffit à le tester 🧪.
- 📖 **MCP connector** (API Claude, bêta) : tu donnes l'URL d'un server dans la requête, et Anthropic joue le rôle du client. Limites : server HTTPS public et **tools seulement**, donc ni stdio, ni resources, ni prompts.

### Le déroulé d'un appel

```mermaid
sequenceDiagram
    participant U as Utilisateur
    participant A as Ton application
    participant M as MCP client
    participant S as MCP server
    participant C as Claude
    U->>A: Quels dépôts ai-je ?
    A->>M: Liste des tools ?
    M->>S: ListToolsRequest
    S-->>M: ListToolsResult
    M-->>A: tools
    A->>C: question + tools
    C-->>A: tool_use
    A->>M: Exécute cette tool
    M->>S: CallToolRequest
    S-->>M: CallToolResult
    M-->>A: résultat
    A->>C: tool_result
    C-->>A: Réponse finale
    A-->>U: Réponse
```

Claude ne parle jamais au server : tout passe par ton application.

## Project setup

Un chatbot en ligne de commande qui lit et modifie des documents gardés **en mémoire**. Le projet contient le client **et** le server, pour apprendre. En pratique, on construit en général l'un ou l'autre.

| Fichier         | Rôle              |
| --------------- | ----------------- |
| `main.py`       | Le chatbot (host) |
| `mcp_client.py` | Le client         |
| `mcp_server.py` | Le server         |

1. Extraire le projet et mettre la clé API dans `.env`.
2. Installer les dépendances, avec `uv` (recommandé) ou `pip`.
3. Lancer `uv run main.py` (ou `python main.py`) et poser une question dont tu connais la réponse (« 1+1 ? »).

Ce test de départ valide clé, dépendances et boucle de chat **avant** d'ajouter MCP.

## Defining tools with MCP

Le SDK Python génère le JSON Schema depuis les types et les `Field`. Plus besoin de l'écrire à la main. 🧪

```python
from pydantic import Field
from mcp.server.fastmcp import FastMCP
from mcp.server.fastmcp.prompts import base

mcp = FastMCP("DocumentMCP", log_level="ERROR")

docs = {
    "deposition.md": "This deposition covers the testimony of Angela Smith, P.E.",
    "report.pdf": "The report details the state of a 20m condenser tower.",
}


@mcp.tool(
    name="read_doc_contents",
    description="Read the contents of a document and return it as a string.",
)
def read_document(
    doc_id: str = Field(description="Id of the document to read"),
):
    if doc_id not in docs:
        raise ValueError(f"Doc with id {doc_id} not found")
    return docs[doc_id]


@mcp.tool(
    name="edit_document",
    description="Edit a document by replacing a string in its content with a new string.",
)
def edit_document(
    doc_id: str = Field(description="Id of the document to edit"),
    old_str: str = Field(description="Text to replace. Must match exactly, including whitespace"),
    new_str: str = Field(description="Text to insert in place of the old text"),
):
    if doc_id not in docs:
        raise ValueError(f"Doc with id {doc_id} not found")
    if old_str not in docs[doc_id]:
        raise ValueError("old_str not found in the document")
    docs[doc_id] = docs[doc_id].replace(old_str, new_str)
    return f"Document {doc_id} updated"
```

À la fin du fichier, après les resources et les prompts :

```python
if __name__ == "__main__":
    mcp.run(transport="stdio")
```

Une exception ne fait pas tomber le server : le client reçoit un résultat avec `isError=True` et le message `Doc with id nope not found` 🧪. Claude peut le lire et se corriger.

> ⚠️ **Version du SDK.** Le cours utilise la v1. `pip install mcp` installe maintenant la v2 (2.4.1), où l'import de `FastMCP` échoue 🧪. Pour suivre le cours :
>
> ```bash
> pip install "mcp[cli]<2"
> ```
>
> En v2 : `from mcp.server.mcpserver import MCPServer`, et les attributs passent en snake_case (`input_schema`, `mime_type`, `is_error`).

## The server inspector

Une interface web pour tester un server **sans Claude ni application**.

```bash
mcp dev mcp_server.py        # ou : uv run mcp dev mcp_server.py
```

1. Ouvrir l'URL affichée et se connecter au server.
2. Choisir **Tools**, **Resources** ou **Prompts**.
3. Remplir les paramètres, exécuter, lire le résultat.

Pour vérifier `edit_document` : l'exécuter, puis relire le document avec `read_doc_contents`.

> ⚠️ `mcp dev` lance désormais l'inspector v2, différent des captures du cours. Il demande **Node.js 22.19** ou plus. On active l'interrupteur du server au lieu de cliquer sur « Connect », et « Run Tool » s'appelle « Execute Tool ».

## Implementing a client

La classe `MCPClient` enveloppe la `ClientSession` du SDK et ferme proprement la connexion. 🧪

```python
import json
from contextlib import AsyncExitStack

from pydantic import AnyUrl
from mcp import ClientSession, StdioServerParameters, types
from mcp.client.stdio import stdio_client


class MCPClient:
    def __init__(self, command: str, args: list[str]):
        self._params = StdioServerParameters(command=command, args=args)
        self._stack = AsyncExitStack()
        self._session: ClientSession | None = None

    async def __aenter__(self):
        # stdio_client démarre le server en sous-processus
        read, write = await self._stack.enter_async_context(stdio_client(self._params))
        self._session = await self._stack.enter_async_context(ClientSession(read, write))
        await self._session.initialize()
        return self

    async def __aexit__(self, *exc):
        await self._stack.aclose()

    async def list_tools(self) -> list[types.Tool]:
        return (await self._session.list_tools()).tools

    async def call_tool(self, name: str, tool_input: dict) -> types.CallToolResult:
        return await self._session.call_tool(name, tool_input)
```

```python
async with MCPClient("uv", ["run", "mcp_server.py"]) as client:
    tools = await client.list_tools()
```

Pour passer ces tools à Claude, un champ change de nom :

```python
claude_tools = [
    {"name": t.name, "description": t.description, "input_schema": t.inputSchema}
    for t in tools
]
```

La boucle `tool_use` / `tool_result` reste celle du module 04 : `run_tool` appelle simplement `client.call_tool(...)`.

## Defining resources

Une resource **expose des données**, comme une route `GET`. Dans le cours, elle sert à la mention `@document` : lister les documents pour l'autocomplétion, puis lire celui qui est choisi. 🧪

```python
@mcp.resource("docs://documents", mime_type="application/json")
def list_docs() -> list[str]:
    return list(docs.keys())


@mcp.resource("docs://documents/{doc_id}", mime_type="text/plain")
def fetch_doc(doc_id: str) -> str:
    if doc_id not in docs:
        raise ValueError(f"Doc with id {doc_id} not found")
    return docs[doc_id]
```

|                           | Direct                    | Templated                                    |
| ------------------------- | ------------------------- | -------------------------------------------- |
| URI                       | Fixe : `docs://documents` | Avec paramètre : `docs://documents/{doc_id}` |
| Usage                     | Liste, configuration      | Un élément précis                            |
| Le client la découvre par | `list_resources()`        | `list_resource_templates()`                  |

- Le paramètre de l'URI arrive en **argument de la fonction**, sous le même nom.
- Le SDK **sérialise** la valeur renvoyée. `mime_type` indique au client comment la relire.

## Accessing resources

Méthode à ajouter à `MCPClient` 🧪 :

```python
    async def read_resource(self, uri: str):
        result = await self._session.read_resource(AnyUrl(uri))
        resource = result.contents[0]
        if isinstance(resource, types.TextResourceContents):
            if resource.mimeType == "application/json":
                return json.loads(resource.text)
            return resource.text
```

Quand l'utilisateur tape « Résume @report.pdf », **ton application** lit la resource et colle le contenu dans le prompt. Claude a la donnée dès le premier message, **sans appel de tool**.

### Tool ou resource ?

La confusion est normale : `read_doc_contents` (tool) et `docs://documents/{doc_id}` (resource) renvoient **le même texte**. Ce qui change, c'est **qui décide de le lire, et quand**.

```mermaid
flowchart TB
    subgraph T["Tool : Claude décide"]
        direction LR
        T1["Que dit le rapport<br/>sur la tour ?"] --> T2["Claude demande<br/>read_doc_contents"] --> T3["L'application<br/>exécute"] --> T4["Claude répond<br/>au 2e appel API"]
    end
    subgraph R["Resource : l'application décide"]
        direction LR
        R1["Résume<br/>@report.pdf"] --> R2["L'application lit<br/>la resource"] --> R3["Contenu ajouté<br/>au prompt"] --> R4["Claude répond<br/>au 1er appel API"]
    end
```

|                  | Tool                             | Resource                                                    |
| ---------------- | -------------------------------- | ----------------------------------------------------------- |
| Décideur         | **Claude**                       | **L'application** (souvent après un geste de l'utilisateur) |
| Identifiée par   | Un nom et des arguments          | Une URI                                                     |
| Effet de bord    | Possible                         | Non : lecture                                               |
| Coût en contexte | Schéma de la tool, puis résultat | Contenu injecté, utile ou non                               |
| Appels à Claude  | Au moins 2                       | 1 suffit                                                    |

**Comment choisir :**

1. Ça **modifie** quelque chose, ou ça déclenche une action ? → **tool**.
2. C'est une lecture, mais on ne sait pas à l'avance **si** ou **quoi** lire ? → **tool**. Claude cherche selon la question.
3. L'application ou l'utilisateur **sait déjà** quelle donnée fournir ? → **resource**.
4. La donnée sert à l'**interface** (menu, autocomplétion) ? → **resource**.

| Besoin                                          | Choix    |
| ----------------------------------------------- | -------- |
| Créer un ticket, envoyer un message             | Tool     |
| « Trouve les commandes en retard de ce client » | Tool     |
| L'utilisateur joint `@cahier-des-charges.md`    | Resource |
| Schéma de la base chargé à chaque session       | Resource |
| Remplir une liste déroulante de documents       | Resource |

Exposer **les deux** est courant, comme dans le projet du cours : la resource pour la mention `@`, la tool pour que Claude aille lire un document de lui-même.

> 📖 **Nuance.** « Contrôlée par l'application » est le modèle prévu, pas une contrainte technique. Claude Code propose les resources via `@serveur:protocole://chemin`, et donne **aussi** à Claude des tools pour les lister et les lire. À l'inverse, un host peut ignorer les resources : si la donnée est indispensable, une tool est plus sûre.

## Defining prompts

Un **MCP prompt** est un modèle de message, écrit et testé par l'auteur du server, que l'utilisateur déclenche. Il pourrait taper « mets ce document en Markdown », mais un prompt travaillé donne un résultat plus régulier. 🧪

```python
@mcp.prompt(
    name="format",
    description="Rewrites the contents of the document in Markdown format.",
)
def format_document(
    doc_id: str = Field(description="Id of the document to format"),
) -> list[base.Message]:
    prompt = f"""
Your goal is to reformat a document using Markdown syntax.

The id of the document is:
<document_id>
{doc_id}
</document_id>

Add headers, bullet points and tables where they help. Do not change the facts.
Use the 'edit_document' tool to save your changes.
"""
    return [base.UserMessage(prompt)]
```

La fonction **n'appelle pas Claude** : elle renvoie des messages. Le prompt peut s'appuyer sur les tools du même server, ici `edit_document`.

**Bonnes pratiques :** rester sur le métier du server, donner des instructions détaillées, tester avec des entrées variées, écrire une description claire.

## Prompts in the client

Méthodes à ajouter à `MCPClient` 🧪 :

```python
    async def list_prompts(self) -> list[types.Prompt]:
        return (await self._session.list_prompts()).prompts

    async def get_prompt(self, name: str, args: dict[str, str]):
        return (await self._session.get_prompt(name, args)).messages
```

Dans le CLI du cours : `/` affiche les prompts → l'utilisateur choisit `format` → il donne `doc_id` → `get_prompt` renvoie les messages complétés → ils partent à Claude, qui appelle ensuite les tools.

### Le `/` n'appartient pas à MCP

Le `/` est un choix d'**interface**. Le CLI du cours n'y met que des MCP prompts. 📖 Claude Code y rassemble plusieurs sources :

| Source                        | Exemple                       | Où c'est défini                 | MCP server ? |
| ----------------------------- | ----------------------------- | ------------------------------- | ------------ |
| Commande intégrée             | `/help`, `/compact`           | Dans Claude Code                | Non          |
| Skill                         | `/deploy`, `/speckit-specify` | `.claude/skills/<nom>/SKILL.md` | Non          |
| Ancienne commande perso       | `/deploy`                     | `.claude/commands/deploy.md`    | Non          |
| MCP prompt                    | Prompt `format` du server     | Dans le code du server          | **Oui**      |
| Skill servie par MCP (récent) | `/docs:pdf`                   | Sur le server                   | **Oui**      |

**Cas de Spec Kit (SDD).** 🧪 `specify init demo --integration claude` crée des skills dans `.claude/skills/speckit-*/SKILL.md`, plus des scripts et des modèles dans `.specify/`. Aucun MCP server n'est configuré : `/speckit-specify` est une **skill locale**. 📖 Spec Kit propose à part une commande `specify mcp`, expérimentale, qui lance un server en lecture seule. Les commandes `/speckit-*` n'en dépendent pas.

### MCP prompt ou skill ?

Les deux sont des instructions réutilisables, mais ce ne sont pas les mêmes objets.

|                | MCP prompt                                                     | Skill                                                            |
| -------------- | -------------------------------------------------------------- | ---------------------------------------------------------------- |
| Nature         | Primitive du protocole : une fonction qui renvoie des messages | Dossier avec un `SKILL.md`, et des fichiers ou scripts si besoin |
| Où             | Sur le MCP server                                              | En général dans le projet ou `~/.claude/skills/`                 |
| Déclenchée par | **L'utilisateur**                                              | **L'utilisateur** (`/nom`) **ou Claude**, selon la description   |
| Paramètres     | Arguments déclarés                                             | Texte libre (`$ARGUMENTS`)                                       |
| Portabilité    | Tout host MCP qui gère les prompts                             | Tout agent qui gère le format Agent Skills                       |
| À choisir pour | Livrer un prompt **avec** un service                           | Un workflow d'équipe ou de projet                                |

- `disable-model-invocation: true` réserve une skill à l'utilisateur. Elle se comporte alors presque comme un MCP prompt.
- 📖 **Skills over MCP** : une extension officielle de MCP permet à un server de fournir de vraies skills. Elles passent par les **resources**, pas par les prompts.

## MCP review

|                          | Tools                             | Resources                          | Prompts                      |
| ------------------------ | --------------------------------- | ---------------------------------- | ---------------------------- |
| **Contrôle**             | Modèle                            | Application                        | Utilisateur                  |
| **Sert à**               | Donner des capacités à Claude     | Donner des données à l'application | Lancer un workflow préparé   |
| **Décorateur**           | `@mcp.tool`                       | `@mcp.resource(uri)`               | `@mcp.prompt`                |
| **Côté client**          | `list_tools`, `call_tool`         | `list_resources`, `read_resource`  | `list_prompts`, `get_prompt` |
| **Dans le CLI du cours** | Claude lit ou modifie un document | Mention `@report.pdf`              | Commande `/format`           |

**La question à se poser : qui déclenche ?** Claude → tool. Ton code → resource. L'utilisateur, par une commande ou un bouton → prompt.

---

## Questions de vérification

**Q1.** Quelle différence entre MCP et tool use ?

<details><summary>Réponse</summary>Le tool use est le mécanisme par lequel Claude demande un appel. MCP standardise qui fournit et exécute les tools : un server dédié au lieu de ton application. Les deux se combinent.</details>

**Q2.** Un host est connecté à 3 MCP servers. Combien de clients ?

<details><summary>Réponse</summary>Trois : chaque client est relié à un seul server.</details>

**Q3.** Ton MCP server doit lire des fichiers de ta machine. Quel transport ?

<details><summary>Réponse</summary>stdio : le client lance le server en sous-processus local.</details>

**Q4.** Tu ajoutes un MCP server existant à Claude Code. Dois-tu écrire un client ?

<details><summary>Réponse</summary>Non, Claude Code contient déjà le client. On en écrit un quand on construit son propre host.</details>

**Q5.** L'utilisateur choisit un document dans un menu et son contenu doit être dans le prompt. Tool ou resource ?

<details><summary>Réponse</summary>Resource : l'application sait déjà quelle donnée fournir. Une tool ajouterait un aller-retour avec Claude.</details>

**Q6.** « Compare les ventes de mars et d'avril » : Claude doit interroger une base. Tool ou resource ?

<details><summary>Réponse</summary>Tool, même si c'est une lecture : la requête dépend de la question, donc c'est Claude qui choisit les arguments.</details>

**Q7.** Quelle différence entre <code>docs://documents</code> et <code>docs://documents/{doc_id}</code> ?

<details><summary>Réponse</summary>La première est directe (URI fixe). La seconde est templated : <code>doc_id</code> est passé en argument à la fonction.</details>

**Q8.** À quoi sert <code>mime_type</code> côté client ?

<details><summary>Réponse</summary>À savoir comment lire le contenu : <code>json.loads</code> pour <code>application/json</code>, texte brut pour <code>text/plain</code>.</details>

**Q9.** Une tool lève <code>ValueError</code>. Que reçoit le client ?

<details><summary>Réponse</summary>Un <code>CallToolResult</code> avec <code>isError=True</code> et le message d'erreur, à transmettre à Claude dans le <code>tool_result</code>.</details>

**Q10.** Que renvoie un MCP prompt : la réponse de Claude ou des messages ?

<details><summary>Réponse</summary>Des messages, avec les arguments insérés. C'est l'application qui les envoie ensuite à Claude.</details>

**Q11.** Dans Claude Code, <code>/speckit-specify</code> prouve-t-il qu'un MCP server tourne ?

<details><summary>Réponse</summary>Non. C'est une skill locale. Le menu <code>/</code> mélange commandes intégrées, skills et MCP prompts.</details>

**Q12.** Tu veux que Claude lance une procédure de lui-même quand elle est pertinente. MCP prompt ou skill ?

<details><summary>Réponse</summary>Skill : Claude peut la charger d'après sa description. Un MCP prompt est prévu pour être déclenché par l'utilisateur.</details>

**Q13.** Tu utilises le MCP connector de l'API avec un server qui expose tools, resources et prompts. Que peut utiliser Claude ?

<details><summary>Réponse</summary>Les tools seulement. Et le server doit être accessible publiquement en HTTPS.</details>

---

## Pour aller plus loin (hors leçons)

- **Spécification 2026-07-28** : MCP devient **sans état**. L'échange `initialize` et les sessions HTTP disparaissent : chaque requête porte sa version et ses capacités. Le code du cours (SDK v1) utilise encore `initialize`.
- **Dépréciés** dans cette version : _sampling_, _roots_ et _logging_. Ils fonctionnent encore, mais ne sont plus à adopter.
- **Sécurité** : une tool MCP exécute du code que tu n'as pas écrit. N'ajouter que des servers de confiance, et garder une validation humaine pour les actions sensibles.
- **Partager un server en équipe** : `claude mcp add --scope project ...` l'écrit dans `.mcp.json`, à versionner. Les secrets restent hors du fichier.

## Sources

- Leçons du module : <https://academy.claude.com/courses/building-with-the-claude-api>
- Primitives et contrôle : <https://modelcontextprotocol.io/specification/2026-07-28/server>
- Architecture host / client / server : <https://modelcontextprotocol.io/specification/2026-07-28/architecture>
- Resources : <https://modelcontextprotocol.io/specification/2026-07-28/server/resources>
- Changements de la spécification : <https://modelcontextprotocol.io/specification/2026-07-28/changelog>
- Skills over MCP : <https://modelcontextprotocol.io/extensions/skills/overview>
- MCP dans Claude Code : <https://code.claude.com/docs/en/mcp>
- Skills et commandes dans Claude Code : <https://code.claude.com/docs/en/skills>
- MCP connector : <https://platform.claude.com/docs/en/agents-and-tools/mcp-connector>
- Spec Kit : <https://github.com/github/spec-kit>
