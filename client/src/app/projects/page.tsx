"use client";

import React, { useState, useEffect } from "react";
import AiResultCard, { Lead } from "@/components/AiResultCard";
import AssistantForm from "@/components/AssistantForm";

// מנהל יצירת הודעות AI ללידים, שמירת טיוטות והצגת הצעות מחיר.
export default function AiAssistantPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string>("");
  const [messageType, setMessageType] = useState<
    "whatsapp" | "email" | "quote"
  >("whatsapp");
  const [tone, setTone] = useState<"friendly" | "formal" | "sales">("friendly");
  const [customNotes, setCustomNotes] = useState<string>("");

  const [generatedMessage, setGeneratedMessage] = useState<string>("");
  const [quoteDate, setQuoteDate] = useState("");
  const [loadingLeads, setLoadingLeads] = useState<boolean>(true);
  const [generating, setGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);
  const [savedStatus, setSavedStatus] = useState<boolean>(false);

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
  const selectedLead = leads.find((l) => l._id === selectedLeadId);

  // שליפת רשימת הלידים מהשרת בטעינת העמוד
  // טוען לידים בעת פתיחת העמוד ובוחר את הליד הראשון אם קיים.
  useEffect(() => {
    // מביא לידים מהשרת ומציג הודעת שגיאה במקרה של כשל.
    const fetchLeads = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_URL}/api/leads`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error("שגיאה בטעינת רשימת הלידים");
        const data = await res.json();
        const leadsList = Array.isArray(data) ? data : data.leads || [];
        setLeads(leadsList);
        if (leadsList.length > 0) {
          setSelectedLeadId(leadsList[0]._id);
        }
      } catch (err: unknown) {
        console.error(err);
        setError("לא הצלחנו לטעון את רשימת הלידים מהשרת.");
      } finally {
        setLoadingLeads(false);
      }
    };

    fetchLeads();
  }, [API_URL]);

  // שמירת הטיוטה והמחיר המעודכן ב-DB של הליד
  // שומר טיוטה עבור הליד הנבחר ומסנכרן את הנתונים המקומיים.
  const saveDraftToLeadDB = async (textToSave: string) => {
    if (!selectedLeadId || !textToSave) return;

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/api/ai/followup`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          leadId: selectedLeadId,
          draft: textToSave,
        }),
      });

      if (res.ok) {
        const updated = await res.json();
        setLeads((prev) =>
          prev.map((l) =>
            l._id === selectedLeadId
              ? {
                  ...l,
                  aiFollowUpDraft: updated.aiFollowUpDraft,
                  aiPriceQuote: updated.aiPriceQuote,
                }
              : l
          )
        );
        setSavedStatus(true);
        setTimeout(() => setSavedStatus(false), 2500);
      }
    } catch (err) {
      console.error("שגיאה בעדכון הליד ב-DB:", err);
    }
  };

  // שליחת בקשה לסוכן ה-AI בשרת
  // שולח את הגדרות ההודעה לשרת ומעדכן את התוצאה ואת פרטי הליד.
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeadId) {
      setError("יש לבחור ליד מהרשימה תחילה");
      return;
    }

    setError("");
    setGenerating(true);
    setCopied(false);

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_URL}/api/ai/followup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          leadId: selectedLeadId,
          messageType,
          tone,
          customNotes,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(
          `השרת החזיר תשובה לא תקינה (HTTP ${res.status}). בדקו שכתובת ה-API נכונה ושהשרת מעודכן.`
        );
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "שגיאה ביצירת ההודעה");
      }

      const cleanMessage = (data.message || "").replace(/\*\*/g, "");
      setGeneratedMessage(cleanMessage);

      // עדכון ה-State המקומי של הליד עם הטיוטה והמחיר שחזרו מהשרת
      // מעדכן ברשימה המקומית את הטיוטה והמחיר שהוחזרו מהשרת.
      setLeads((prev) =>
        prev.map((l) =>
          l._id === selectedLeadId
            ? {
                ...l,
                aiFollowUpDraft: data.aiFollowUpDraft ?? cleanMessage,
                aiPriceQuote: data.aiPriceQuote ?? l.aiPriceQuote,
              }
            : l
        )
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "שגיאה בחיבור לעוזר החכם";
      setError(msg);
    } finally {
      setGenerating(false);
    }
  };

  // מעתיק את הטקסט ללוח ושומר את הטיוטה עבור הליד.
  const handleCopy = () => {
    if (!generatedMessage) return;
    navigator.clipboard.writeText(generatedMessage);
    saveDraftToLeadDB(generatedMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // שומר את הטיוטה ומפעיל הדפסה של הצעת המחיר.
  const handlePrintQuote = () => {
    if (!generatedMessage || !selectedLead) return;
    saveDraftToLeadDB(generatedMessage);
    setQuoteDate(new Date().toLocaleDateString("he-IL"));
    window.setTimeout(() => window.print(), 0);
  };

  // מציג טופס יצירת הודעה, תוצאת AI, שיחה רציפה ואפשרות הדפסה.
  return (
    <>
      <div className="screen-content space-y-5 pt-4 sm:space-y-6 sm:pt-6" dir="rtl">
        <div className="border-b border-gray-200 pb-4">
          <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
            עוזר חכם (AI) – מחולל הודעות פולואפ והצעות מחיר
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            בחרו ליד ממסד הנתונים והעוזר החכם ינסח עבורכם הודעה מותאמת אישית
            בהתבסס על שיחות והצעות קודמות.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-8">
          {/* צד ימין: טופס הגדרת הבקשה */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="mb-4 text-base font-semibold text-gray-800 sm:text-lg">
              1. הגדרות יצירת ההודעה
            </h2>

            <form onSubmit={handleGenerate} className="space-y-4 sm:space-y-5">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  בחירת ליד מתוך המערכת
                </label>
                {loadingLeads ? (
                  <div className="py-2 text-sm text-gray-500">
                    טוען לידים ממסד הנתונים...
                  </div>
                ) : leads.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-600">
                    לא נמצאו לידים במערכת. הוסיפו ליד בעמוד &quot;ניהול
                    לידים&quot; כדי להתחיל.
                  </div>
                ) : (
                  <select
                    value={selectedLeadId}
                    onChange={(e) => {
                      setSelectedLeadId(e.target.value);
                      setGeneratedMessage("");
                    }}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 sm:px-4"
                  >
                    {leads.map((lead) => (
                      <option key={lead._id} value={lead._id}>
                        {lead.name} {lead.status ? `(${lead.status})` : ""}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {selectedLead && (
                <div className="space-y-1 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-gray-700 sm:p-3.5">
                  <div className="font-semibold text-indigo-900">
                    פרטי הליד והזיכרון שנשלפים ל-Prompt:
                  </div>
                  <div>
                    <span className="font-medium">שם:</span> {selectedLead.name}
                  </div>
                  {selectedLead.email && (
                    <div className="break-all">
                      <span className="font-medium">אימייל:</span>{" "}
                      {selectedLead.email}
                    </div>
                  )}
                  {selectedLead.phone && (
                    <div>
                      <span className="font-medium">טלפון:</span>{" "}
                      {selectedLead.phone}
                    </div>
                  )}
                  {selectedLead.notes && (
                    <div>
                      <span className="font-medium">הערות שמורות:</span>{" "}
                      {selectedLead.notes}
                    </div>
                  )}
                  {selectedLead.aiPriceQuote ? (
                    <div className="font-semibold text-indigo-800">
                      הצעת מחיר אחרונה ב-DB:{" "}
                      {selectedLead.aiPriceQuote.toLocaleString("he-IL")} ש&quot;ח
                    </div>
                  ) : null}
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  סוג ההודעה
                </label>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {[
                    { id: "whatsapp", label: "וואטסאפ קצר" },
                    { id: "email", label: "אימייל רשמי" },
                    { id: "quote", label: "הצעת מחיר" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMessageType(
                          item.id as "whatsapp" | "email" | "quote"
                        );
                        setGeneratedMessage("");
                      }}
                      className={`rounded-xl border px-2 py-2.5 text-xs font-medium transition sm:px-3 ${
                        messageType === item.id
                          ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                          : "border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  סגנון וטון דיבור
                </label>
                <select
                  value={tone}
                  onChange={(e) =>
                    setTone(e.target.value as "friendly" | "formal" | "sales")
                  }
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 sm:px-4"
                >
                  <option value="friendly">חברי, אישי ובגובה העיניים</option>
                  <option value="formal">רשמי ומקצועי</option>
                  <option value="sales">שיווקי ומניע לסגירת עסקה</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  דגשים ספציפיים להודעה (אופציונלי)
                </label>
                <textarea
                  rows={3}
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="למשל: להזכיר שדיברנו אתמול, להציע 10% הנחה על בניית אתר תדמית..."
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100 sm:px-4"
                />
              </div>

              <button
                type="submit"
                disabled={generating || leads.length === 0}
                className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {generating
                  ? "העוזר החכם מנסח הודעה..."
                  : "✨ צור הודעה חכמה עם AI"}
              </button>
            </form>
          </div>

          {/* צד שמאל: קומפוננטת התוצאה והעריכה */}
          <AiResultCard
            generatedMessage={generatedMessage}
            setGeneratedMessage={setGeneratedMessage}
            generating={generating}
            messageType={messageType}
            selectedLead={selectedLead}
            copied={copied}
            savedStatus={savedStatus}
            onCopy={handleCopy}
            onPrintQuote={handlePrintQuote}
            onSaveDraft={saveDraftToLeadDB}
          />
        </div>

        {/* חלק 3: צ'אט חכם מתמשך עם זיכרון */}
        <AssistantForm />
      </div>

      {/* תצוגת הדפסה להצעת מחיר */}
      {messageType === "quote" && generatedMessage && selectedLead && (
        <article className="quote-document" dir="rtl">
          <header className="quote-header">
            <div>
              <p className="quote-brand">Studio CRM</p>
              <h1>הצעת מחיר</h1>
            </div>
            <p>תאריך: {quoteDate}</p>
          </header>

          <section className="quote-recipient">
            <h2>לכבוד</h2>
            <p>{selectedLead.name}</p>
            {selectedLead.email && <p>{selectedLead.email}</p>}
            {selectedLead.phone && <p>{selectedLead.phone}</p>}
          </section>

          {selectedLead.serviceType && (
            <section className="quote-service">
              <h2>השירות המבוקש</h2>
              <p>{selectedLead.serviceType}</p>
            </section>
          )}

          <section className="quote-body">
            <h2>פרטי ההצעה</h2>
            <p>{generatedMessage}</p>
          </section>
        </article>
      )}
    </>
  );
}