// Types partagés entre le Route Handler (serveur) et le composant Chat (client).

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type Usage = { input_tokens: number; output_tokens: number };

/**
 * Événements envoyés par /api/chat au navigateur, un objet JSON par ligne (NDJSON).
 * - text   : morceau de texte généré, à ajouter à la réponse en cours ;
 * - status : le serveur exécute un outil (libellé à afficher en attendant) ;
 * - done   : fin normale, avec stop_reason et tokens consommés ;
 * - error  : erreur survenue pendant la génération.
 */
export type StreamEvent =
  | { type: "text"; text: string }
  | { type: "status"; status: string }
  | { type: "done"; stop_reason: string | null; usage: Usage }
  | { type: "error"; error: string };
