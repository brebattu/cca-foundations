"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type SubmitEvent,
  type KeyboardEvent,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ChatMessage, StreamEvent, Usage } from "@/lib/chat";
import carte from "@/public/carte-1929.png";

const SUGGESTIONS = [
  "Que manger en Bourgogne ?",
  "Les vins de la vallée du Rhône",
  "Les fromages de Normandie",
];

export default function Chat() {
  // L'historique vit côté client et est renvoyé en entier à chaque requête.
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Statut affiché pendant qu'un outil s'exécute côté serveur (« Le chef consulte la carte… »).
  const [status, setStatus] = useState<string | null>(null);
  const [lastUsage, setLastUsage] = useState<Usage | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const started = messages.length > 0;

  // Fait défiler jusqu'au dernier message (sans animation pendant le streaming,
  // sinon chaque morceau de texte relance un défilement animé).
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: loading ? "auto" : "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || loading) return;

    const history: ChatMessage[] = [
      ...messages,
      { role: "user", content: question },
    ];
    setMessages(history);
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });

      // Erreur avant le streaming (validation 400…) : réponse JSON classique.
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Erreur ${res.status}`);
      }

      // Lecture du flux NDJSON : un StreamEvent JSON par ligne.
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let answer = "";
      let done: Extract<StreamEvent, { type: "done" }> | null = null;

      while (true) {
        const { value, done: finished } = await reader.read();
        if (finished) break;

        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? ""; // dernière ligne éventuellement incomplète

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as StreamEvent;

          if (event.type === "text") {
            // Le texte s'affiche au fur et à mesure.
            answer += event.text;
            setStatus(null);
            setMessages([...history, { role: "assistant", content: answer }]);
          } else if (event.type === "status") {
            // Le serveur exécute un outil : rien à afficher dans la réponse, seulement un statut.
            setStatus(event.status);
          } else if (event.type === "error") {
            throw new Error(event.error);
          } else {
            done = event;
          }
        }
      }

      if (!done) {
        throw new Error("Réponse interrompue avant la fin.");
      }
      if (done.stop_reason === "refusal") {
        throw new Error("Claude a refusé de répondre à cette demande.");
      }
      if (!answer.trim()) {
        throw new Error("Réponse vide.");
      }

      setLastUsage(done.usage);
      if (done.stop_reason === "max_tokens") {
        setError("Réponse coupée : limite max_tokens atteinte.");
      }
    } catch (err) {
      // On retire la question (et la réponse partielle) pour garder des rôles alternés,
      // et on la remet dans le champ pour pouvoir la renvoyer.
      setMessages(messages);
      setInput(question);
      setError(err instanceof Error ? err.message : "Erreur inconnue");
    } finally {
      setStatus(null);
      setLoading(false);
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    send(input);
  }

  // Entrée envoie, Maj+Entrée ajoute une ligne.
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(input);
    }
  }

  function reset() {
    setMessages([]);
    setInput("");
    setError(null);
    setLastUsage(null);
  }

  const composer = (
    <form className="composer" onSubmit={handleSubmit}>
      <textarea
        aria-label="Votre question"
        rows={2}
        placeholder="Posez une question sur les spécialités, les vins, les régions…"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={4000}
        disabled={loading}
      />
      <div className="composer-actions">
        <button
          type="submit"
          className="send"
          aria-label="Envoyer"
          disabled={loading || !input.trim()}
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </div>
    </form>
  );

  if (!started) {
    return (
      <main className="home">
        <Image
          src={carte}
          alt="Carte gastronomique de la France, par A. Bourguignon, 1929"
          className="carte"
          sizes="(max-width: 628px) 100vw, 580px"
          preload
        />
        <h1 className="title">Quelle région voulez-vous goûter ?</h1>
        {composer}
        {error && <p className="error">{error}</p>}
        <div className="suggestions">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              className="chip"
              onClick={() => send(s)}
              disabled={loading}
            >
              {s}
            </button>
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="conversation">
      <header className="conversation-header">
        <span className="conversation-title">
          Carte gastronomique de 1929
        </span>
        <button
          type="button"
          className="chip"
          onClick={reset}
          disabled={loading}
        >
          Nouvelle conversation
        </button>
      </header>

      <div className="messages">
        {messages.map((m, i) => (
          <div key={i} className={`message message-${m.role}`}>
            {m.role === "assistant" ? (
              // Claude répond en Markdown. react-markdown n'interprète pas le HTML brut
              // (pas de risque d'injection) ; remark-gfm ajoute tableaux et listes GitHub.
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
            ) : (
              m.content
            )}
          </div>
        ))}
        {/* Visible jusqu'au premier morceau de texte (le modèle peut réfléchir avant). */}
        {loading && (status || messages.at(-1)?.role === "user") && (
          <p className="loading">{status ?? "Le chef réfléchit…"}</p>
        )}
        <div ref={endRef} />
      </div>

      <div className="conversation-footer">
        {error && <p className="error">{error}</p>}
        {composer}
        {lastUsage && (
          <p className="usage">
            Dernier tour : {lastUsage.input_tokens} tokens en entrée hors cache,{" "}
            {lastUsage.cache_read_input_tokens} relus depuis le cache,{" "}
            {lastUsage.cache_creation_input_tokens} écrits dans le cache,{" "}
            {lastUsage.output_tokens} en sortie.
          </p>
        )}
      </div>
    </main>
  );
}
