import Anthropic from "@anthropic-ai/sdk";
import type { ChatMessage, Usage } from "@/lib/chat";
import { SYSTEM_PROMPT } from "@/lib/prompts";
import { TOOLS, runTool } from "@/lib/tools";

// Point d'entrée unique vers Claude, partagé par la route /api/chat et par l'éval
// (evals/run.ts) : l'éval teste exactement le code qui tourne sur le site.
//
// Le client lit ANTHROPIC_API_KEY dans l'environnement (.env.local).
// Ce module ne doit être importé que côté serveur.
export const client = new Anthropic();

export const DEFAULT_MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";
export const MAX_TOKENS = 16000;
/** Nombre maximal d'appels à Claude pour une même question (garde-fou contre une boucle). */
export const MAX_ROUNDS = 4;

export type ChatOptions = {
  /** Remplace le system prompt (l'éval s'en sert pour tester une variante). */
  system?: string;
  /** Remplace le modèle (sinon ANTHROPIC_MODEL ou claude-opus-5-5). */
  model?: string;
  /** Outils proposés à Claude (défaut : TOOLS). [] pour tester sans outil dans l'éval. */
  tools?: Anthropic.Tool[];
  /** Permet d'interrompre la génération (déconnexion, délai max de l'éval). */
  signal?: AbortSignal;
  /** Appelé pour chaque morceau de texte, au fil du streaming. */
  onText?: (text: string) => void;
  /** Appelé juste avant l'exécution d'un outil demandé par Claude. */
  onTool?: (name: string, input: unknown) => void;
};

export type ToolCall = { name: string; input: unknown; is_error: boolean };

export type ChatResult = {
  text: string;
  stop_reason: string | null;
  model: string;
  /** Tokens cumulés sur tous les appels de la boucle. */
  usage: Usage;
  tool_calls: ToolCall[];
};

/**
 * Génère la réponse à un historique complet (multi-turn : l'API ne garde rien,
 * on renvoie toute la conversation à chaque tour), avec la boucle d'outils :
 *
 * 1. appel à Claude en streaming, avec la liste des outils ;
 * 2. si stop_reason vaut "tool_use", on exécute chaque outil demandé, on ajoute à
 *    l'historique le message complet de Claude puis un message user contenant tous
 *    les tool_result, et on rappelle Claude ;
 * 3. sinon, c'est la réponse finale.
 *
 * Un appel coupé par max_tokens a pour stop_reason "max_tokens" : on n'exécute donc
 * jamais un tool_use incomplet.
 */
export async function runChat(messages: ChatMessage[], options: ChatOptions = {}): Promise<ChatResult> {
  // Historique de travail : il contiendra aussi les tool_use et tool_result de cette
  // question. Ils ne sont pas renvoyés au navigateur, qui ne garde que le texte.
  const history: Anthropic.MessageParam[] = [...messages];
  const usage: Usage = {
    input_tokens: 0,
    output_tokens: 0,
    cache_creation_input_tokens: 0,
    cache_read_input_tokens: 0,
  };
  const toolCalls: ToolCall[] = [];
  let text = "";
  const tools = options.tools ?? TOOLS;

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const stream = client.messages.stream(
      {
        model: options.model ?? DEFAULT_MODEL,
        max_tokens: MAX_TOKENS,
        // Prompt caching, deux breakpoints. Ordre de lecture de l'API : tools, system, messages.
        // Breakpoint 1, fixe, à la fin du system : enregistre tools + system. Cette
        // sauvegarde ne dépend d'aucune question, elle sert donc à toutes les conversations.
        // Le system doit rester identique au caractère près : rien de variable dedans (date…).
        system: [
          {
            type: "text",
            text: options.system ?? SYSTEM_PROMPT,
            cache_control: { type: "ephemeral" },
          },
        ],
        // Breakpoint 2, mobile : posé par l'API sur le dernier bloc de la requête, il avance
        // à chaque appel. L'appel suivant (tour de conversation ou 2e appel de la boucle
        // d'outils) relit tout ce qui a été enregistré et n'écrit que la nouveauté.
        cache_control: { type: "ephemeral" },
        messages: history,
        ...(tools.length ? { tools } : {}), // à renvoyer à chaque appel de la boucle
      },
      { signal: options.signal },
    );

    let roundText = "";
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        // Sépare le texte d'un tour précédent (« Je consulte la carte. ») de la suite.
        const chunk = text && !roundText ? `\n\n${event.delta.text}` : event.delta.text;
        roundText += chunk;
        text += chunk;
        options.onText?.(chunk);
      }
    }

    const message = await stream.finalMessage();
    usage.input_tokens += message.usage.input_tokens;
    usage.output_tokens += message.usage.output_tokens;
    usage.cache_creation_input_tokens += message.usage.cache_creation_input_tokens ?? 0;
    usage.cache_read_input_tokens += message.usage.cache_read_input_tokens ?? 0;

    if (message.stop_reason !== "tool_use") {
      return { text, stop_reason: message.stop_reason, model: message.model, usage, tool_calls: toolCalls };
    }

    // Le content complet (thinking, texte et tool_use) : sans le bloc tool_use,
    // le tool_result qui suit n'aurait pas de correspondance et l'API renverrait une 400.
    history.push({ role: "assistant", content: message.content });

    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of message.content) {
      if (block.type !== "tool_use") continue;
      options.onTool?.(block.name, block.input);
      const result = runTool(block);
      toolCalls.push({ name: block.name, input: block.input, is_error: result.is_error === true });
      results.push(result);
    }
    // Tous les résultats dans un seul message user, juste après le message assistant.
    history.push({ role: "user", content: results });
  }

  throw new Error(`Trop d'appels d'outils (plus de ${MAX_ROUNDS} tours).`);
}
