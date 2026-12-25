import { useEffect, useRef, useState } from "react";
import { Bot, Send, Lock, Loader2, Sparkles, User, Mic, MicOff } from "lucide-react";
import { askMatchApi, getErrorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";

const SUGGESTED_QUESTIONS = [
  "Who is the top scorer?",
  "Who has taken the most wickets?",
  "Summarize the recent deliveries",
  "How is the scoring rate looking?",
];

export default function AskMatchPanel({ matchId, match }) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState([]);
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);

  const SpeechRecognitionAPI =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  useEffect(() => {
    setHistory([]);
    setVoiceError("");
  }, [matchId]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (!SpeechRecognitionAPI) {
      setVoiceError("Voice input is not supported in this browser.");
      return;
    }

    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    setVoiceError("");
    const recognition = new SpeechRecognitionAPI();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event?.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setQuestion(transcript.slice(0, 300));
        submitQuestion(transcript.slice(0, 300));
      }
    };
    recognition.onerror = () => {
      setVoiceError("Could not capture voice. Please try again.");
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history.length, asking]);

  const submitQuestion = async (rawText) => {
    const clean = String(rawText ?? question).trim();
    if (!clean || asking) return;

    const entryId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setHistory((prev) => [...prev, { id: entryId, role: "user", text: clean }]);
    setQuestion("");

    try {
      setAsking(true);
      const { data } = await askMatchApi(matchId, clean);
      setHistory((prev) => [
        ...prev,
        {
          id: `${entryId}-a`,
          role: "ai",
          text: data?.answer || "No answer returned.",
        },
      ]);
    } catch (err) {
      setHistory((prev) => [
        ...prev,
        {
          id: `${entryId}-e`,
          role: "error",
          text: getErrorMessage(err, "Ask Match is temporarily unavailable."),
        },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuestion();
  };

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-[#0d1526]/85 px-6 py-12 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-300">
          <Lock size={22} />
        </div>
        <h3 className="font-display text-base font-bold text-white">
          Ask the AI Match Analyst
        </h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-400">
          Sign in to ask live questions about {match?.team1} vs {match?.team2}{" "}
          powered by the match&apos;s real-time delivery feed.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal("login", "Sign in to use Ask Match AI.")}
          className="mt-5 rounded-xl bg-sky-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-sky-300"
        >
          Sign In to Ask AI
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0d1526]/85">
      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-slate-800/80 px-4 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-emerald-400 text-slate-950">
          <Sparkles size={16} />
        </span>
        <div>
          <h3 className="font-display text-sm font-bold text-white">
            Ask Match AI
          </h3>
          <p className="text-[10px] text-slate-400">
            Grounded in full match scorecards & live deliveries
          </p>
        </div>
      </div>

      {/* Conversation */}
      <div className="custom-scroll flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {history.length === 0 ? (
          <div className="flex h-full flex-col justify-center">
            <div className="mb-4 text-center">
              <Bot size={30} className="mx-auto mb-2 text-sky-400/80" />
              <p className="text-xs font-semibold text-slate-200">
                Curious about the momentum?
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Pick a prompt or ask anything about this match.
              </p>
            </div>
            <div className="space-y-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => submitQuestion(q)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2 text-left text-xs text-slate-300 transition hover:border-sky-500/40 hover:bg-sky-500/10 hover:text-sky-200"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          history.map((item) => {
            if (item.role === "user") {
              return (
                <div key={item.id} className="flex justify-end">
                  <div className="flex max-w-[88%] items-start gap-2 rounded-2xl rounded-tr-sm border border-sky-500/30 bg-sky-500/15 px-3 py-2 text-xs text-sky-50">
                    <span>{item.text}</span>
                    <User size={13} className="mt-0.5 shrink-0 text-sky-300" />
                  </div>
                </div>
              );
            }
            if (item.role === "error") {
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                >
                  {item.text}
                </div>
              );
            }
            return (
              <div key={item.id} className="animate-fade-up flex justify-start">
                <div className="flex max-w-[92%] items-start gap-2.5 rounded-2xl rounded-tl-sm border border-slate-700/80 bg-slate-800/75 px-3.5 py-2.5 text-xs leading-relaxed text-slate-100">
                  <Bot size={15} className="mt-0.5 shrink-0 text-emerald-400" />
                  <p className="whitespace-pre-line">{item.text}</p>
                </div>
              </div>
            );
          })
        )}

        {asking && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 size={14} className="animate-spin text-emerald-400" />
            Analyzing live match data...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-800/80 bg-slate-950/40 p-3"
      >
        {voiceError && (
          <p className="mb-2 text-[11px] text-amber-300" role="alert">
            {voiceError}
          </p>
        )}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={question}
              maxLength={300}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                listening ? "Listening..." : "Ask about top scorer, wickets..."
              }
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2.5 pr-12 pl-3 text-xs text-white placeholder-slate-500 outline-none transition focus:border-sky-400"
            />
            <span className="pointer-events-none absolute right-2.5 bottom-2.5 font-mono text-[10px] text-slate-500">
              {question.length}/300
            </span>
          </div>
          {SpeechRecognitionAPI && (
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={asking}
              className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-40 ${
                listening
                  ? "border-rose-400 bg-rose-500/20 text-rose-300"
                  : "border-slate-700/80 bg-slate-900/90 text-slate-300 hover:border-sky-400 hover:text-sky-200"
              }`}
              aria-label={listening ? "Stop voice input" : "Ask with voice"}
              title={listening ? "Stop listening" : "Ask with voice"}
            >
              {listening ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
          )}
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-sky-400 text-slate-950 transition hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Ask AI"
          >
            <Send size={15} />
          </button>
        </div>
      </form>
    </div>
  );
}
