"use client";

import React, { useEffect, useRef, useState } from "react";

interface Message {
  role: "user" | "assistant";
  text: string;
}

interface AssistantState {
  answer: string;
  error: string;
}

interface AssistantFormProps {
  initialMessages?: Message[];
}

const initialState: AssistantState = {
  answer: "",
  error: "",
};

// מציג צ'אט AI, טוען היסטוריה ומאפשר לשלוח ולנקות הודעות.
export default function AssistantForm({
  initialMessages = [],
}: AssistantFormProps) {
  const [draft, setDraft] = useState<string>("");
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [isPending, setIsPending] = useState<boolean>(false);
  const [state, setState] = useState<AssistantState>(initialState);

  const latestPromptRef = useRef<string>("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

  // שליפת היסטוריית השיחות השמורה מ-MongoDB (Conversation) בטעינת הקומפוננטה
  // טוען הודעות קודמות מהשרת ומציג אותן אם קיימות.
  useEffect(() => {
    // מבקש את היסטוריית השיחה עבור המשתמש המחובר.
    const fetchHistory = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/api/ai/history`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.messages) && data.messages.length > 0) {
            setMessages(data.messages);
          }
        }
      } catch (err) {
        console.error("שגיאה בטעינת היסטוריית שיחה:", err);
      }
    };

    fetchHistory();
  }, [API_URL]);

  // שולח הודעה לסוכן ומוסיף את שאלת המשתמש ואת התשובה לצ'אט.
  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const prompt = draft.trim();
    // מונע שליחת הודעה ריקה או כפולה בזמן בקשה פעילה.
    if (!prompt || isPending) return;

    latestPromptRef.current = prompt;
    setIsPending(true);
    setState({ answer: "", error: "" });

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/api/ai/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: prompt }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "שגיאה בתקשורת עם העוזר החכם");
      }

      setMessages((prev) => [
        ...prev,
        { role: "user", text: prompt },
        { role: "assistant", text: data.answer },
      ]);
      setDraft("");
      latestPromptRef.current = "";
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "אירעה שגיאה";
      setState({ answer: "", error: errorMessage });
    } finally {
      setIsPending(false);
    }
  };

  // מבקש מהשרת למחוק את השיחה ומנקה את התצוגה המקומית.
  const handleClear = async () => {
    try {
      const token = localStorage.getItem("token");
      await fetch(`${API_URL}/api/ai/clear`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      setMessages([]);
      setDraft("");
    } catch (err) {
      console.error(err);
    }
  };

  // גולל להודעה האחרונה בעת שינוי ההודעות או מצב הטעינה.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isPending]);

  const canShowChat = messages.length > 0 || Boolean(state.error);

  // מציג את היסטוריית הצ'אט או הודעת פתיחה כשעדיין אין שיחה.
  return (
    <div
      className={`flex ${
        canShowChat ? "max-h-[65vh] min-h-60" : "min-h-56"
      } flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300`}
      dir="rtl"
    >
      <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-sm font-bold text-slate-800">
            3. צ&apos;אט חכם מתמשך עם זיכרון (AI Memory)
          </div>
          <div className="text-[11px] text-slate-500">
            הסוכן זוכר שיחות קודמות, הצעות מחיר ונתוני לידים ועונה בהתאם להקשר
          </div>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="shrink-0 self-end whitespace-nowrap rounded-full border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 sm:self-auto"
        >
          נקה היסטוריית שיחה
        </button>
      </div>

      {canShowChat ? (
        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/50 p-3 sm:p-4">
          {messages.map((message, index) => {
            const isUser = message.role === "user";
            return (
              <div
                key={index}
                className={`flex ${isUser ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[85%] sm:px-4 sm:py-3 ${
                    isUser
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <div
                    className={`mb-1 text-[10px] font-bold tracking-[0.12em] uppercase ${
                      isUser ? "text-white/80" : "text-slate-500"
                    }`}
                  >
                    {isUser ? "את/ה" : "העוזר החכם"}
                  </div>
                  <div className="whitespace-pre-line text-sm leading-7">
                    {typeof message.text === "string"
                      ? message.text
                      : JSON.stringify(message.text)}
                  </div>
                </div>
              </div>
            );
          })}

          {state.error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {state.error}
            </div>
          )}

          {isPending && (
            <div className="flex justify-end">
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
                  <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.1s]" />
                  <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-slate-400" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 sm:px-6">
          עוד לא התחלת שיחה. שאל את העוזר על הלידים, הצעות המחיר או השיחות הקודמות שלך.
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex items-end gap-2 border-t border-slate-200 bg-white p-3 sm:gap-3"
      >
        <textarea
          ref={inputRef}
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          required
          placeholder="שאל את הסוכן (למשל: איזו הצעת מחיר שלחנו ליעקב ומה כדאי לכתוב לו עכשיו?)..."
          className="min-h-11 min-w-0 flex-1 resize-none rounded-2xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />

        <button
          type="submit"
          disabled={isPending}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-lg font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "…" : "➤"}
        </button>
      </form>
    </div>
  );
}