import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT } from "@/lib/prompts";

// Le client lit ANTHROPIC_API_KEY dans l'environnement (.env.local).
// Ce fichier s'exécute uniquement côté serveur : la clé n'atteint jamais le navigateur.
const client = new Anthropic();

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5";
const MAX_TOKENS = 16000;

// Garde-fous : l'historique vient du client, donc on ne lui fait pas confiance.
const MAX_MESSAGES = 40; // plafonne le coût (tout l'historique est renvoyé à chaque tour)
const MAX_CHARS_PER_MESSAGE = 4000;

type ChatMessage = { role: "user" | "assistant"; content: string };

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

  try {
    // Multi-turn : l'API ne garde rien en mémoire, on lui envoie tout l'historique.
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM_PROMPT, // paramètre à part, pas un message de `messages`
      messages: messages satisfies Anthropic.MessageParam[],
    });

    if (response.stop_reason === "refusal") {
      return Response.json(
        { error: "Claude a refusé de répondre à cette demande." },
        { status: 422 },
      );
    }

    // `content` est une liste de blocs typés : on ne garde que le texte.
    const text = response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("");

    return Response.json({
      text,
      stop_reason: response.stop_reason,
      usage: {
        input_tokens: response.usage.input_tokens,
        output_tokens: response.usage.output_tokens,
      },
    });
  } catch (error) {
    // Du plus précis au plus général.
    if (error instanceof Anthropic.AuthenticationError) {
      return Response.json(
        { error: "Clé API invalide ou absente (voir .env.local)." },
        { status: 500 },
      );
    }
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json(
        { error: "Trop de requêtes, réessaie dans un instant." },
        { status: 429 },
      );
    }
    if (error instanceof Anthropic.APIConnectionError) {
      return Response.json(
        { error: "Impossible de joindre l'API Anthropic." },
        { status: 502 },
      );
    }
    if (error instanceof Anthropic.APIError) {
      console.error("Erreur API Anthropic", error.status, error.message);
      return Response.json(
        { error: `Erreur de l'API Anthropic (${error.status ?? "?"}).` },
        { status: 502 },
      );
    }
    throw error;
  }
}
