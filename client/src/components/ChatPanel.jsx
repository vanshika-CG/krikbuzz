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
      <div className="stadium-card flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#f2c96b]/20 text-[#f2c96b]">
          <Lock size={22} />
        </div>
        <h3 className="font-display text-2xl font-extrabold text-white uppercase">
          Join Live Fan Chat
        </h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#98b4a8]">
          Sign in to read and chat with fans watching this match under AI moderation.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal("login", "Sign in to join live fan chat.")}
          className="gold-pill mt-5 inline-flex min-h-[44px] items-center rounded-full px-6 text-sm font-bold"
        >
          Sign In to Chat
        </button>
      </div>
    );
  }

  return (
    <div className="stadium-card flex h-[calc(100dvh-280px)] min-h-[420px] max-h-[560px] flex-col overflow-hidden rounded-3xl lg:h-[540px]">
      <div className="flex items-center justify-between border-b border-[#72b296]/15 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f2c96b]/20 text-[#f2c96b]">
            <MessageSquare size={15} />
          </span>
          <div>
            <h3 className="font-display text-lg font-extrabold text-white uppercase">
              Fan Chat
            </h3>
            <p className="text-[10px] text-[#98b4a8]">
              AI-moderated · 5 msgs / 10s
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchMessages}
          className="flex h-9 w-9 items-center justify-center rounded-full text-[#98b4a8] transition hover:bg-[#143d30] hover:text-[#f2c96b]"
          aria-label="Refresh chat"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      <div className="custom-scroll flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
        {loading && !messages.length ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-12 rounded-xl" />
            ))}
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/15 p-3 text-center text-xs text-rose-200">
            {loadError}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-[#87a699]">
            <MessageSquare size={26} className="mb-2 opacity-40" />
            <p className="text-xs font-medium text-[#d5e3dc]">
              Quiet in the stands
            </p>
            <p className="mt-1 text-[11px]">Send the first cheer below!</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = user?.id && String(msg.userId) === String(user.id);
            return (
              <div
                key={msg._id}
                className={`animate-fade-up flex flex-col ${
                  isMine ? "items-end" : "items-start"
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] text-[#98b4a8]">
                  <span
                    className={`font-semibold ${
                      isMine ? "text-[#f2c96b]" : "text-[#d5e3dc]"
                    }`}
                  >
                    {isMine ? "You" : msg.username}
                  </span>
                  <span>·</span>
                  <span>{formatTime(msg.createdAt)}</span>
                </div>
                <div
                  className={`max-w-[86%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed break-words ${
                    isMine
                      ? "rounded-tr-sm bg-[#f2c96b]/20 text-[#fff8e6] ring-1 ring-[#f2c96b]/40"
                      : "rounded-tl-sm bg-[#133b2e] text-white ring-1 ring-[#72b296]/20"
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

      {sendError && (
        <div
          role="alert"
          className="mx-3 mb-2 flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100"
        >
          <ShieldAlert size={14} className="mt-0.5 shrink-0 text-[#f2c96b]" />
          <span>{sendError}</span>
        </div>
      )}

      <form
        onSubmit={handleSend}
        className="border-t border-[#72b296]/15 bg-[#061a14]/80 p-2.5"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={text}
            maxLength={500}
            onChange={(e) => {
              setText(e.target.value);
              if (sendError) setSendError("");
            }}
            placeholder="Message the crowd..."
            className="min-h-[44px] flex-1 rounded-full border border-[#72b296]/25 bg-[#0c261e] px-4 text-sm text-white placeholder-[#698b7d] outline-none transition focus:border-[#f2c96b]"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="gold-pill flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full transition hover:brightness-105 active:scale-95 disabled:opacity-40"
            aria-label="Send message"
          >
            {sending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
