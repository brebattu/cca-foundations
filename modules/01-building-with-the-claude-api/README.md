# Module 01 – Building with the Claude API

> **Cours :** [Building with the Claude API](https://academy.claude.com/courses/building-with-the-claude-api) (Anthropic Academy)
> **Objectif certification :** Claude Certified Architect – Foundations
> **Statut :** en cours

Une fiche par chapitre du cours. Chaque fiche suit le même plan : **À retenir**, contenu des leçons, **Questions de vérification** (réponses repliées), puis compléments hors leçons.

## Fiches

| #   | Fiche                                                     | Leçons | Notions clés                                                                                      |
| --- | --------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------- |
| 01  | [Accessing the API](01-accessing-the-api.md)              | 3      | Clé API côté serveur, `messages.create`, multi-turn (l'API ne garde rien)                         |
| 02  | [Prompt Evaluation](02-prompt-evaluation.md)              | 6      | Dataset de test, runner, grading par code et par modèle, structured outputs                       |
| 03  | [Prompt Engineering Techniques](03-prompt-engineering.md) | 5      | Clair et direct, spécifique, balises XML, exemples (one-shot, multi-shot)                         |
| 04  | [Tool use with Claude](04-use-tool-with-claude.md)        | 12     | Schémas, `tool_use` / `tool_result`, boucle multi-tours, plusieurs tools, text editor, web search |
| 05  | [RAG and Agentic Search](05-rag-and-agentic-search.md)    | 7      | Chunking, embeddings, similarité cosinus, BM25, recherche hybride et RRF                          |
| 06  | [Features of Claude](06-features-of-claude.md)            | 8      | Extended thinking, images, PDF, citations, prompt caching, code execution et Files API            |
| 07  | [Model Context Protocol](07-model-context-protocol.md)    | 11     | Host, client et server, stdio ou HTTP, tools, resources et prompts : qui décide ?                 |
| 08  | [Agents and workflows](08-agents-and-workflows.md)        | 7      | Parallélisation, chaînage, routage, agents et tools, inspection de l'environnement                |

## Notebooks du cours

Copies des notebooks, rangées à part pour ne pas mélanger notes et code.

| Fiche | Notebooks                                                                                                                                                                                                                                                                                     |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 04    | [001_tools_009](../../projets/use-tool-with-claude-scripts/001_tools_009.ipynb), [003_tool_streaming_completed](../../projets/use-tool-with-claude-scripts/003_tool_streaming_completed.ipynb), [005_text_editor_tool](../../projets/use-tool-with-claude-scripts/005_text_editor_tool.ipynb) |
| 06    | [003_caching](../../projets/features-of-claudes-scripts/003_caching.ipynb), [005_code_execution](../../projets/features-of-claudes-scripts/005_code_execution.ipynb)                                                                                                                          |
