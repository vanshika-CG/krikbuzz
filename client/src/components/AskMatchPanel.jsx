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
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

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

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuestion();
  };

  if (!isAuthenticated) {
    return (
      <div className="stadium-card flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#f2c96b]/20 text-[#f2c96b]">
          <Lock size={22} />
        </div>
        <h3 className="font-display text-2xl font-extrabold text-white uppercase">
          Ask Match AI
        </h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#98b4a8]">
          Sign in to ask voice or text questions grounded in {match?.team1} vs{" "}
          {match?.team2}&apos;s live scorecard.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal("login", "Sign in to use Ask Match AI.")}
          className="gold-pill mt-5 inline-flex min-h-[44px] items-center rounded-full px-6 text-sm font-bold"
        >
          Sign In to Ask AI
        </button>
      </div>
    );
  }

  return (
    <div className="stadium-card flex h-[calc(100dvh-280px)] min-h-[420px] max-h-[560px] flex-col overflow-hidden rounded-3xl lg:h-[540px]">
      <div className="flex items-center gap-2.5 border-b border-[#72b296]/15 px-4 py-3">
        <span className="gold-pill flex h-9 w-9 items-center justify-center rounded-full">
          <Sparkles size={15} />
        </span>
        <div>
          <h3 className="font-display text-lg font-extrabold text-white uppercase">
            Ask Match AI
          </h3>
          <p className="text-[10px] text-[#98b4a8]">
            Grounded in full scorecards & live feed
          </p>
        </div>
      </div>

      <div className="custom-scroll flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
        {history.length === 0 ? (
          <div className="flex h-full flex-col justify-center">
            <div className="mb-4 text-center">
              <Bot size={30} className="mx-auto mb-2 text-[#f2c96b]" />
              <p className="font-display text-xl font-bold text-white uppercase">
                Ask Anything
              </p>
              <p className="mt-1 text-[11px] text-[#98b4a8]">
                Tap a prompt, type, or use your voice.
              </p>
            </div>
            <div className="grid gap-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => submitQuestion(q)}
                  className="stadium-subcard min-h-[42px] w-full rounded-xl px-3.5 py-2 text-left text-xs text-[#e4efe9] transition hover:border-[#f2c96b]/55 hover:text-[#f5d88f]"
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
                  <div className="flex max-w-[86%] items-start gap-2 rounded-2xl rounded-tr-sm bg-[#f2c96b]/20 px-3.5 py-2 text-[13px] text-[#fff8e6] ring-1 ring-[#f2c96b]/40">
                    <span>{item.text}</span>
                    <User size={13} className="mt-1 shrink-0 text-[#f2c96b]" />
                  </div>
                </div>
              );
            }
            if (item.role === "error") {
              return (
                <div
                  key={item.id}
                  role="alert"
                  className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
                >
                  {item.text}
                </div>
              );
            }
            return (
              <div key={item.id} className="animate-fade-up flex justify-start">
                <div className="flex max-w-[92%] items-start gap-2.5 rounded-2xl rounded-tl-sm bg-[#133b2e] px-3.5 py-2.5 text-[13px] leading-relaxed text-white ring-1 ring-[#72b296]/25">
                  <Bot size={15} className="mt-0.5 shrink-0 text-[#f2c96b]" />
                  <p className="whitespace-pre-line">{item.text}</p>
                </div>
              </div>
            );
          })
        )}

        {asking && (
          <div className="flex items-center gap-2 text-xs text-[#98b4a8]">
            <Loader2 size={14} className="animate-spin text-[#f2c96b]" />
            Checking match data...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-[#72b296]/15 bg-[#061a14]/80 p-2.5"
      >
        {voiceError && (
          <p className="mb-2 px-1 text-[11px] text-[#f2c96b]" role="alert">
            {voiceError}
          </p>
        )}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={question}
            maxLength={300}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={listening ? "Listening..." : "Ask top scorer, wickets..."}
            className="min-h-[44px] flex-1 rounded-full border border-[#72b296]/25 bg-[#0c261e] px-4 text-sm text-white placeholder-[#698b7d] outline-none transition focus:border-[#f2c96b]"
          />
          {SpeechRecognitionAPI && (
            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={asking}
              className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border transition active:scale-95 disabled:opacity-40 ${
                listening
                  ? "border-rose-400 bg-rose-500/25 text-rose-200"
                  : "border-[#72b296]/30 bg-[#103227] text-[#d5e3dc] hover:border-[#f2c96b] hover:text-[#f2c96b]"
              }`}
              aria-label={listening ? "Stop voice input" : "Ask with voice"}
              title={listening ? "Stop listening" : "Ask with voice"}
            >
              {listening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>
          )}
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="gold-pill flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full transition hover:brightness-105 active:scale-95 disabled:opacity-40"
            aria-label="Ask AI"
          >
            <Send size={16} />
          </button>
        </div>
      </form>
    </div>
  );
}
