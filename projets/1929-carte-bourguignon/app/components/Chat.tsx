"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import carte from "@/public/carte-1929.png";

type ChatMessage = { role: "user" | "assistant"; content: string };

type Usage = { input_tokens: number; output_tokens: number };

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
  const [lastUsage, setLastUsage] = useState<Usage | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const started = messages.length > 0;

  // Fait défiler jusqu'au dernier message.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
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
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? `Erreur ${res.status}`);
      }

      setMessages([...history, { role: "assistant", content: data.text }]);
      setLastUsage(data.usage);
      if (data.stop_reason === "max_tokens") {
        setError("Réponse coupée : limite max_tokens atteinte.");
      }
    } catch (err) {
      // On retire la question restée sans réponse pour garder des rôles alternés,
      // et on la remet dans le champ pour pouvoir la renvoyer.
      setMessages(messages);
      setInput(question);
      setError(err instanceof Error ? err.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
          priority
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
        {loading && <p className="loading">Le chef réfléchit…</p>}
        <div ref={endRef} />
      </div>

      <div className="conversation-footer">
        {error && <p className="error">{error}</p>}
        {composer}
        {lastUsage && (
          <p className="usage">
            Dernier tour : {lastUsage.input_tokens} tokens en entrée,{" "}
            {lastUsage.output_tokens} en sortie.
          </p>
        )}
      </div>
    </main>
  );
}
