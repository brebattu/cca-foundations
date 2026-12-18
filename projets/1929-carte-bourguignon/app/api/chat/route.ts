import Anthropic from "@anthropic-ai/sdk";
import type { ChatMessage, StreamEvent } from "@/lib/chat";
import { SYSTEM_PROMPT } from "@/lib/prompts";

// Le client lit ANTHROPIC_API_KEY dans l'environnement (.env.local).
// Ce fichier s'exécute uniquement côté serveur : la clé n'atteint jamais le navigateur.
const client = new Anthropic();

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";
const MAX_TOKENS = 16000;

// Garde-fous : l'historique vient du client, donc on ne lui fait pas confiance.
const MAX_MESSAGES = 40; // plafonne le coût (tout l'historique est renvoyé à chaque tour)
const MAX_CHARS_PER_MESSAGE = 4000;

/**
 * Vérifie que le corps reçu est un historique valide :
 * - liste non vide de { role, content: string } ;
 * - rôles alternés, en commençant et en finissant par "user".
 */
function validate(messages: unknown): messages is ChatMessage[] {
  if (!Array.isArray(messages) || messages.length === 0) return false;
  if (messages.length > MAX_MESSAGES) return false;

  return messages.every((m, i) => {
    if (typeof m !== "object" || m === null) return false;
    const { role, content } = m as Record<string, unknown>;
    const expectedRole = i % 2 === 0 ? "user" : "assistant";
    return (
      role === expectedRole &&
      typeof content === "string" &&
      content.trim().length > 0 &&
      content.length <= MAX_CHARS_PER_MESSAGE
    );
  }) && messages.length % 2 === 1; // dernier message = user
}

/** Traduit une erreur du SDK en message lisible, du cas le plus précis au plus général. */
function errorMessage(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) {
    return "Clé API invalide ou absente (voir .env.local).";
  }
  if (error instanceof Anthropic.RateLimitError) {
    return "Trop de requêtes, réessaie dans un instant.";
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return "Impossible de joindre l'API Anthropic.";
  }
  if (error instanceof Anthropic.APIError) {
    console.error("Erreur API Anthropic", error.status, error.message);
    return `Erreur de l'API Anthropic (${error.status ?? "?"}).`;
  }
  console.error("Erreur inattendue", error);
  return "Erreur inattendue côté serveur.";
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const messages = (body as { messages?: unknown })?.messages;
  if (!validate(messages)) {
    return Response.json(
      {
        error: `Historique invalide (rôles alternés user/assistant, ${MAX_MESSAGES} messages et ${MAX_CHARS_PER_MESSAGE} caractères max par message).`,
      },
      { status: 400 },
    );
  }

  // Streaming : l'API envoie la réponse morceau par morceau (événements SSE),
  // le SDK les expose en itérable. Multi-turn : on envoie tout l'historique.
  const stream = client.messages.stream({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: SYSTEM_PROMPT, // paramètre à part, pas un message de `messages`
    messages: messages satisfies Anthropic.MessageParam[],
  });

  // Si le navigateur ferme la connexion, on arrête la génération (et sa facturation).
  request.signal.addEventListener("abort", () => stream.abort());

  const encoder = new TextEncoder();
  let open = true; // passe à false quand le flux est fermé ou annulé

  // On relaie au navigateur un flux NDJSON : un StreamEvent JSON par ligne.
  const body$ = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => {
        if (open) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      try {
        for await (const event of stream) {
          // On ne transmet que le texte. Les blocs `thinking` (vides par défaut
          // sur Opus 5.5) et les autres événements sont ignorés.
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            send({ type: "text", text: event.delta.text });
          }
        }

        // Message complet reconstitué par le SDK : stop_reason et usage.
        const final = await stream.finalMessage();
        send({
          type: "done",
          stop_reason: final.stop_reason,
          usage: {
            input_tokens: final.usage.input_tokens,
            output_tokens: final.usage.output_tokens,
          },
        });
      } catch (error) {
        // Les erreurs de l'API (clé, quota…) arrivent ici, au moment de lire le flux.
        if (!(error instanceof Anthropic.APIUserAbortError)) {
          send({ type: "error", error: errorMessage(error) });
        }
      } finally {
        if (open) {
          open = false;
          controller.close();
        }
      }
    },
    cancel() {
      open = false;
      stream.abort();
    },
  });

  return new Response(body$, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no", // évite la mise en tampon par un éventuel proxy
    },
  });
}
