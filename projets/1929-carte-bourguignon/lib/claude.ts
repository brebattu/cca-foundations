import Anthropic from "@anthropic-ai/sdk";
import type { ChatMessage } from "@/lib/chat";
import { SYSTEM_PROMPT } from "@/lib/prompts";

// Point d'entrée unique vers Claude, partagé par la route /api/chat et par l'éval
// (evals/run.ts) : l'éval teste exactement le code qui tourne sur le site.
//
// Le client lit ANTHROPIC_API_KEY dans l'environnement (.env.local).
// Ce module ne doit être importé que côté serveur.
export const client = new Anthropic();

export const DEFAULT_MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";
export const MAX_TOKENS = 16000;

export type ChatOptions = {
  /** Remplace le system prompt (l'éval s'en sert pour tester une variante). */
  system?: string;
  /** Remplace le modèle (sinon ANTHROPIC_MODEL ou claude-opus-5-5). */
  model?: string;
  /** Permet d'interrompre la génération (déconnexion, délai max de l'éval). */
  signal?: AbortSignal;
};

/**
 * Lance la génération en streaming pour un historique complet (multi-turn :
 * l'API ne garde rien, on renvoie toute la conversation à chaque tour).
 */
export function streamChat(messages: ChatMessage[], options: ChatOptions = {}) {
  return client.messages.stream({
    model: options.model ?? DEFAULT_MODEL,
    max_tokens: MAX_TOKENS,
    system: options.system ?? SYSTEM_PROMPT, // paramètre à part, pas un message
    messages: messages satisfies Anthropic.MessageParam[],
  }, { signal: options.signal });
}
