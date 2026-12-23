import { useCallback, useEffect, useRef, useState } from "react";
import {
  Send,
  Lock,
  Loader2,
  MessageSquare,
  ShieldAlert,
  RefreshCw,
} from "lucide-react";
import {
  getChatMessagesApi,
  sendChatMessageApi,
  getErrorMessage,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import { formatTime } from "../utils/cricket";

export default function ChatPanel({ matchId, incomingChat }) {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const bottomRef = useRef(null);

  const fetchMessages = useCallback(async () => {
    if (!isAuthenticated || !matchId) return;
    try {
      setLoading(true);
      setLoadError("");
      const { data } = await getChatMessagesApi(matchId);
      setMessages(Array.isArray(data?.messages) ? data.messages : []);
    } catch (err) {
      setLoadError(getErrorMessage(err, "Unable to load chat messages."));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, matchId]);

  useEffect(() => {
    if (isAuthenticated && matchId) {
      const timer = setTimeout(fetchMessages, 0);
      return () => clearTimeout(timer);
    }
    const clear = setTimeout(() => {
      setMessages([]);
      setLoadError("");
    }, 0);
    return () => clearTimeout(clear);
  }, [isAuthenticated, matchId, fetchMessages]);

  // Append incoming socket messages (deduped by _id)
  useEffect(() => {
    if (!incomingChat?._id) return;
    const timer = setTimeout(() => {
      setMessages((prev) => {
        if (prev.some((m) => String(m._id) === String(incomingChat._id))) {
          return prev;
        }
        return [...prev, incomingChat];
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [incomingChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;

    setSendError("");
    try {
      setSending(true);
      const { data } = await sendChatMessageApi(matchId, clean);
      setText("");
      if (data?.chat?._id) {
        setMessages((prev) => {
          if (prev.some((m) => String(m._id) === String(data.chat._id))) {
            return prev;
          }
          return [...prev, data.chat];
        });
      }
    } catch (err) {
      const reason = err.response?.data?.reason;
      const base = getErrorMessage(err, "Unable to send message.");
      setSendError(reason ? `${base}: ${reason}` : base);
    } finally {
      setSending(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-[#0d1526]/85 px-6 py-12 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/90 text-emerald-400">
          <Lock size={22} />
        </div>
        <h3 className="font-display text-base font-bold text-white">
          Join the Live Fan Chat
        </h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-400">
          Sign in to read and send AI-moderated messages with fans watching this
          match in real time.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal("login", "Sign in to join live fan chat.")}
          className="mt-5 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
        >
          Sign In to Chat
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[520px] flex-col overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0d1526]/85">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare size={16} className="text-emerald-400" />
          <div>
            <h3 className="font-display text-sm font-bold text-white">
              Live Fan Chat
            </h3>
            <p className="text-[10px] text-slate-400">
              AI-moderated · Redis rate limit (5 / 10s)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchMessages}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-emerald-300"
          title="Refresh chat"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Messages Area */}
      <div className="custom-scroll flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {loading && !messages.length ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-12 rounded-xl" />
            ))}
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-center text-xs text-rose-200">
            {loadError}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-500">
            <MessageSquare size={28} className="mb-2 opacity-40" />
            <p className="text-xs font-medium text-slate-300">
              Be the first to cheer!
            </p>
            <p className="mt-1 text-[11px]">
              Drop a message below to kick off the match banter.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine =
              user?.id && String(msg.userId) === String(user.id);
            return (
              <div
                key={msg._id}
                className={`animate-fade-up flex flex-col ${
                  isMine ? "items-end" : "items-start"
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] text-slate-400">
                  <span
                    className={`font-semibold ${
                      isMine ? "text-emerald-300" : "text-slate-300"
                    }`}
                  >
                    {isMine ? "You" : msg.username}
                  </span>
                  <span>·</span>
                  <span>{formatTime(msg.createdAt)}</span>
                </div>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed break-words ${
                    isMine
                      ? "rounded-tr-sm border border-emerald-500/30 bg-emerald-500/20 text-emerald-50"
                      : "rounded-tl-sm border border-slate-700/70 bg-slate-800/80 text-slate-100"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Send Error */}
      {sendError && (
        <div className="mx-3 mb-2 flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          <ShieldAlert size={14} className="mt-0.5 shrink-0 text-amber-400" />
          <span>{sendError}</span>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="border-t border-slate-800/80 bg-slate-950/40 p-3"
      >
        <div className="flex items-end gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={text}
              maxLength={500}
              onChange={(e) => {
                setText(e.target.value);
                if (sendError) setSendError("");
              }}
              placeholder="Say something about this match..."
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 py-2.5 pr-12 pl-3 text-xs text-white placeholder-slate-500 outline-none transition focus:border-emerald-500"
            />
            <span className="pointer-events-none absolute right-2.5 bottom-2.5 font-mono text-[10px] text-slate-500">
              {text.length}/500
            </span>
          </div>
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Send message"
          >
            {sending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={15} />
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
