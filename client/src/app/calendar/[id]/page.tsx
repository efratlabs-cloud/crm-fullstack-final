"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { FiArrowRight, FiCalendar, FiSave, FiTrash2 } from "react-icons/fi";
import { useAuth } from "@/context/AuthContext";
import {
  deleteActivity,
  getActivity,
  listCustomers,
  listLeads,
  updateActivity,
} from "@/services/activities";
import type {
  Activity,
  ActivityRelation,
  ActivityStatus,
  CustomerOption,
  LeadOption,
} from "@/types/activity";

// מחזיר פרטי קשר כאשר ההפניה כבר נטענה כאובייקט.
const getRelation = (
  value: ActivityRelation | string | null | undefined,
): ActivityRelation | null => (value && typeof value === "object" ? value : null);

// מחלץ מזהה מתוך הפניה טעונה או ערך מזהה פשוט.
const getRelationId = (
  value: ActivityRelation | string | null | undefined,
) => (typeof value === "string" ? value : value?._id || "");

// מעצב תאריך בפורמט קריא בעברית.
const formatDate = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
};

// טוען ומציג פרטי פעילות ומאפשר לשמור שינויים או למחוק אותה.
export default function ActivityDetailsPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { token } = useAuth();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<Activity["type"]>("task");
  const [meetingNumber, setMeetingNumber] = useState<number | undefined>();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [selectedContact, setSelectedContact] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<ActivityStatus>("open");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // מאחד אנשי קשר מרשימות הלידים והלקוחות לצורך בחירה.
  const contacts = useMemo(() => {
    const leadIds = new Set(leads.map((lead) => lead._id));
    return [
      ...leads.map((lead) => ({
        value: `lead:${lead._id}`,
        name: lead.name,
        phone: lead.phone,
        email: lead.email,
      })),
      ...customers
        .filter((customer) => !leadIds.has(customer._id))
        .map((customer) => ({
          value: `customer:${customer._id}`,
          name: customer.name,
          phone: customer.phone,
          email: customer.email,
        })),
    ].sort((a, b) => (a.name || "").localeCompare(b.name || "", "he"));
  }, [customers, leads]);

  // טוען את הפעילות וממלא את ערכי הטופס בפרטיה.
  useEffect(() => {
    if (!token || !id) return;
    let cancelled = false;
    const loadingTimeout = window.setTimeout(() => setLoading(true), 0);

    getActivity(token, id)
      .then((data) => {
        if (cancelled) return;
        setActivity(data);
        setTitle(data.title);
        setType(data.type);
        setMeetingNumber(data.meetingNumber);
        setDate(data.date);
        setTime(data.time);
        setNotes(data.notes || "");
        setStatus(data.status || "open");
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "שגיאה בטעינת פרטי הפעילות",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(loadingTimeout);
    };
  }, [id, token]);

  // טוען אנשי קשר זמינים עבור בחירת שיוך הפעילות.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    // מביא לידים ולקוחות תוך מניעת עדכון מצב לאחר ביטול האפקט.
    const loadContacts = async () => {
      try {
        const availableLeads = await listLeads(token);
        const availableCustomers = await listCustomers(token, availableLeads);
        if (!cancelled) {
          setLeads(availableLeads);
          setCustomers(availableCustomers);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "שגיאה בטעינת רשימת אנשי הקשר",
          );
        }
      }
    };

    void loadContacts();
    return () => {
      cancelled = true;
    };
  }, [token]);

  // מתאים את איש הקשר הנבחר להפניה השמורה בפעילות.
  useEffect(() => {
    if (!activity) return;
    const leadId = getRelationId(activity.lead);
    const customerId = getRelationId(activity.customer);
    const timeoutId = window.setTimeout(() => {
      if (leadId) {
        setSelectedContact(`lead:${leadId}`);
      } else if (customerId) {
        const isLeadCustomer = leads.some((lead) => lead._id === customerId);
        setSelectedContact(
          `${isLeadCustomer ? "lead" : "customer"}:${customerId}`,
        );
      } else {
        setSelectedContact("");
      }
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [activity, leads]);

  // מאמת את פרטי הטופס, שומר את השינויים ומעדכן את התצוגה.
  const handleSave = async () => {
    if (!token || !activity) return;
    if (!title.trim() || !date || !time) {
      setError("נא למלא נושא, תאריך ושעה");
      return;
    }
    if (type === "meeting" && !meetingNumber) {
      setError("נא לבחור מספר פגישה בין 1 ל־5");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const [contactType, contactId] = selectedContact.split(":");
      const updated = await updateActivity(token, activity._id, {
        type,
        meetingNumber:
          type === "meeting" && meetingNumber !== activity.meetingNumber
            ? meetingNumber
            : undefined,
        title: title.trim(),
        date,
        time,
        notes,
        status,
        lead: contactType === "lead" ? contactId : null,
        customer: contactType === "customer" ? contactId : null,
      });
      setActivity(updated);
      setTitle(updated.title);
      setType(updated.type);
      setMeetingNumber(updated.meetingNumber);
      setDate(updated.date);
      setTime(updated.time);
      setNotes(updated.notes || "");
      setStatus(updated.status);
      setSuccess("השינויים נשמרו בהצלחה");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "שגיאה בשמירת השינויים",
      );
    } finally {
      setSaving(false);
    }
  };

  // מבקש אישור למחיקה ומוחק את הפעילות מהשרת.
  const handleDelete = async () => {
    if (!token || !activity) return;
    if (!window.confirm("למחוק את הפעילות? לא ניתן לשחזר אותה לאחר המחיקה.")) {
      return;
    }

    setDeleting(true);
    setError("");
    try {
      await deleteActivity(token, activity._id);
      router.push("/calendar");
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "שגיאה במחיקת הפעילות",
      );
      setDeleting(false);
    }
  };

  // מציג מצב טעינה בזמן שליפת הפעילות.
  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">
        טוען פרטי פעילות...
      </div>
    );
  }

  // מציג הודעה וקישור ליומן כשהפעילות אינה זמינה.
  if (!activity) {
    return (
      <section className="mx-auto max-w-3xl space-y-4 py-8" dir="rtl">
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {error || "הפעילות לא נמצאה"}
        </p>
        <button
          type="button"
          onClick={() => router.push("/calendar")}
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          חזרה ליומן
        </button>
      </section>
    );
  }

  const lead = getRelation(activity.lead);
  const customer = getRelation(activity.customer);
  const selectedContactDetails = contacts.find(
    (contact) => contact.value === selectedContact,
  );
  const relatedPerson = selectedContact
    ? selectedContactDetails || lead || customer
    : null;

  // מציג פרטי פעילות, שדות עריכה ופעולות שמירה ומחיקה.
  return (
    <section className="mx-auto max-w-3xl space-y-5 py-6" dir="rtl">
      <button
        type="button"
        onClick={() => router.push("/calendar")}
        className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
      >
        <span aria-hidden="true">→</span>
        חזרה ליומן
      </button>

      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <header className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-start sm:p-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  type === "meeting"
                    ? "bg-blue-100 text-blue-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {type === "meeting" ? "פגישה" : "משימה"}
              </span>
              {type === "meeting" && meetingNumber && (
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  מספר פגישה {meetingNumber}
                </span>
              )}
            </div>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700">
              נושא הפגישה / המשימה
              <input
                required
                maxLength={160}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-lg font-bold text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </label>
          </div>

          <label className="space-y-1.5 text-sm font-medium text-slate-700">
            סטטוס
            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as ActivityStatus)
              }
              className="block rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            >
              <option value="open">פתוחה</option>
              <option value="completed">הושלמה</option>
              <option value="cancelled">בוטלה</option>
            </select>
          </label>
        </header>

        <div className="space-y-6 p-5 sm:p-6">
          <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <h2 className="text-sm font-bold text-slate-900">סוג פעילות</h2>
            <p className="mt-1 text-xs text-slate-500">
              בחרי משימה או פגישה. לפגישה יש לבחור מספר בין 1 ל־5.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(["task", "meeting"] as const).map((activityType) => (
                <button
                  key={activityType}
                  type="button"
                  aria-pressed={type === activityType}
                  onClick={() => {
                    setType(activityType);
                    if (activityType === "task") setMeetingNumber(undefined);
                  }}
                  className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                    type === activityType
                      ? activityType === "meeting"
                        ? "border-blue-600 bg-blue-50 text-blue-800 ring-2 ring-blue-100"
                        : "border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-100"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {activityType === "meeting" ? "פגישה" : "משימה"}
                </button>
              ))}
            </div>
            {type === "meeting" && (
              <div className="mt-4">
                <p className="mb-2 text-sm font-medium text-slate-700">
                  מספר פגישה
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((number) => (
                    <button
                      key={number}
                      type="button"
                      aria-pressed={meetingNumber === number}
                      onClick={() => setMeetingNumber(number)}
                      className={`rounded-lg border px-2 py-2.5 text-sm font-semibold transition ${
                        meetingNumber === number
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                      }`}
                    >
                      {number}
                    </button>
                  ))}
                </div>
                {meetingNumber === undefined && (
                  <p className="mt-2 text-xs text-amber-700">
                    יש לבחור מספר כדי לשמור את הפגישה.
                  </p>
                )}
                {meetingNumber !== undefined && meetingNumber > 5 && (
                  <p className="mt-2 text-xs text-amber-700">
                    מספר הפגישה הקיים הוא {meetingNumber}. אפשר לשמור אותו או
                    לבחור מספר חדש בין 1 ל־5.
                  </p>
                )}
              </div>
            )}
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-medium text-slate-700">
              תאריך
              <input
                required
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
              <span className="block text-xs text-slate-500">
                {formatDate(date || activity.date)}
              </span>
            </label>
            <label className="space-y-1.5 text-sm font-medium text-slate-700">
              שעה
              <input
                required
                type="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
            </label>
          </div>

          <section className="rounded-xl border border-slate-200 p-4">
            <h2 className="font-bold text-slate-900">
              {type === "meeting"
                ? "הליד / הלקוח המוזמן"
                : "הליד / הלקוח הקשור"}
            </h2>
            <label className="mt-3 block space-y-1.5 text-sm font-medium text-slate-700">
              בחירת איש קשר
              <select
                value={selectedContact}
                onChange={(event) => setSelectedContact(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              >
                <option value="">ללא איש קשר</option>
                {selectedContact &&
                  !contacts.some(
                    (contact) => contact.value === selectedContact,
                  ) && (
                    <option value={selectedContact}>
                      {relatedPerson?.name || "איש קשר קיים"}
                    </option>
                  )}
                {contacts.map((contact) => (
                  <option key={contact.value} value={contact.value}>
                    {contact.name || "איש קשר ללא שם"}
                  </option>
                ))}
              </select>
            </label>
            {relatedPerson ? (
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">שם</dt>
                  <dd className="font-medium text-slate-900">
                    {relatedPerson.name || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">טלפון</dt>
                  <dd className="font-medium text-slate-900">
                    {relatedPerson.phone || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-500">אימייל</dt>
                  <dd className="break-all font-medium text-slate-900">
                    {relatedPerson.email || "—"}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                לא קושר איש קשר לפעילות.
              </p>
            )}
          </section>

          <section>
            <label
              htmlFor="activity-notes"
              className="block text-sm font-bold text-slate-900"
            >
              הערות
            </label>
            <textarea
              id="activity-notes"
              rows={5}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm leading-6 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              placeholder="הוספת הערות לפעילות..."
            />
          </section>

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">
              {success}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={deleting || saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              <FiTrash2 aria-hidden="true" size={16} />
              {deleting ? "מוחק..." : "מחיקת פעילות"}
            </button>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => router.push("/calendar")}
                disabled={saving || deleting}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <FiCalendar aria-hidden="true" size={16} />
                <FiArrowRight aria-hidden="true" size={15} />
                חזרה ליומן
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || deleting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <FiSave aria-hidden="true" size={16} />
                {saving ? "שומר..." : "שמור שינויים"}
              </button>
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
