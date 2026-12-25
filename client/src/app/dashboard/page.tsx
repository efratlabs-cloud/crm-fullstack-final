"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { FiCalendar, FiCheckCircle, FiClock } from "react-icons/fi";
import { useAuth } from "@/context/AuthContext";
import { listActivities } from "@/services/activities";
import type { Activity } from "@/types/activity";

interface Project {
  _id: string;
  name: string;
  status: string;
  budget?: number;
  deadline?: string;
}

interface Lead {
  _id: string;
  name: string;
  email: string;
  phone: string;
  serviceType: string;
  status: string;
  aiPriceQuote?: number;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

// ממיר תאריך לפורמט YYYY-MM-DD בהתאם לאזור הזמן המקומי.
const toDateString = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// מתרגם את מצב הפעילות לתווית בעברית.
const getActivityStatusLabel = (activity: Activity) => {
  if (activity.status === "completed") return "הושלמה";
  if (activity.status === "cancelled") return "בוטלה";
  return "פתוחה";
};

// מחזיר מחלקות עיצוב לפי סוג הפעילות והסטטוס שלה.
const getActivityClasses = (activity: Activity) => {
  if (activity.type === "meeting") {
    return "bg-blue-50 text-blue-700";
  }
  if (activity.status === "completed") {
    return "bg-emerald-50 text-emerald-700";
  }
  if (activity.status === "cancelled") {
    return "bg-rose-50 text-rose-700";
  }
  return "bg-amber-50 text-amber-800";
};

// מציג מדדי CRM, פעילויות היום ורשומות לקוחות ופרויקטים.
export default function DashboardPage() {
  const { token } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [todayActivities, setTodayActivities] = useState<Activity[]>([]);
  const [todayLoading, setTodayLoading] = useState(true);
  const [todayError, setTodayError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const today = new Date();
  const todayDate = toDateString(today);
  const todayMonth = today.getMonth() + 1;
  const todayYear = today.getFullYear();
  const todayTitle = new Intl.DateTimeFormat("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(today);

  // טוען פרויקטים ולידים במקביל לצורך הצגת המדדים והסיכומים.
  useEffect(() => {
    // מביא נתוני פרויקטים ולידים ומעדכן את מצב לוח הבקרה.
    const fetchDashboardData = async () => {
      try {
        const token = localStorage.getItem("token");
        const headers = { Authorization: `Bearer ${token}` };

        // שליפת פרויקטים ולידים במקביל לצורך חישוב סטטיסטיקות
        const [projectsRes, leadsRes] = await Promise.all([
          fetch(`${API_URL}/api/projects`, { headers }),
          fetch(`${API_URL}/api/leads`, { headers }),
        ]);

        const projectsData = await projectsRes.json();
        const leadsData = await leadsRes.json();

        if (!projectsRes.ok) {
          throw new Error(projectsData.message || "שגיאה בטעינת הפרויקטים");
        }
        if (!leadsRes.ok) {
          throw new Error(leadsData.message || "שגיאה בטעינת הלידים");
        }

        setProjects(Array.isArray(projectsData) ? projectsData : []);
        setLeads(Array.isArray(leadsData) ? leadsData : []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "שגיאה בטעינת הדאשבורד");
        console.error("Error fetching dashboard data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  // טוען פעילויות לחודש הנוכחי ומסנן מהן את הפעילויות של היום.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    listActivities(token, { month: todayMonth, year: todayYear })
      .then((activities) => {
        if (!cancelled) {
          setTodayError("");
          setTodayActivities(
            activities.filter((activity) => activity.date === todayDate),
          );
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setTodayError(
            loadError instanceof Error
              ? loadError.message
              : "שגיאה בטעינת היומן של היום",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setTodayLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [todayDate, todayMonth, todayYear, token]);

  // חישוב נתונים לכרטיסיות הסיכום
  // מחשב מדדים מסכמים לפי מצב הפרויקטים, הלידים והצעות המחיר.
  const activeProjectsCount = projects.filter(
    (p) => p.status === "בביצוע" || !p.status,
  ).length;
  const totalBudget = projects.reduce((sum, p) => sum + (p.budget || 0), 0);
  const customers = leads.filter((lead) => lead.status === "לקוח משלם");
  const activeLeads = leads.filter((lead) => lead.status !== "לקוח משלם");
  const totalLeads = activeLeads.length;
  const customerRevenue = customers.reduce(
    (sum, customer) => sum + (customer.aiPriceQuote || 0),
    0,
  );

  // מציג מצב טעינה עד להשלמת שליפת נתוני לוח הבקרה.
  if (loading)
    return (
      <div className="p-8 text-center text-slate-600">
        טוען את נתוני הדאשבורד...
      </div>
    );

  // מציג נתוני ביצועים, פעילויות היום וקישורים לאזורי המערכת.
  return (
    <div className="space-y-5 py-2" dir="rtl">
      {/* כותרת ראשית */}
      <div>
        <h1 className="text-3xl font-extrabold text-gray-900">דאשבורד ראשי</h1>
        <p className="mt-2 text-sm text-gray-600">
          ברוכים הבאים למערכת ה-CRM של Studio CRM. הנה סיכום המצב העסקי כרגע.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* כרטיסיות סטטיסטיקה (KPIs) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500">פרויקטים פעילים</p>
            <p className="mt-1 text-3xl font-bold text-gray-900">
              {activeProjectsCount}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl font-bold">
            📁
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500">
              סך תקציב פרויקטים
            </p>
            <p className="mt-1 text-3xl font-bold text-gray-900">
              ₪{totalBudget.toLocaleString()}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl font-bold">
            💰
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500">
              לידים פעילים
            </p>
            <p className="mt-1 text-3xl font-bold text-gray-900">
              {totalLeads}
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl font-bold">
            👥
          </div>
        </div>

        <Link
          href="/customers"
          className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between hover:border-emerald-300 transition"
        >
          <div>
            <p className="text-sm font-medium text-gray-500">לקוחות משלמים</p>
            <p className="mt-1 text-3xl font-bold text-gray-900">
              {customers.length}
            </p>
            <p className="mt-1 text-xs text-emerald-600">
              ₪{customerRevenue.toLocaleString("he-IL")} בהצעות מחיר
            </p>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl font-bold">
            ✓
          </div>
        </Link>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-white via-white to-indigo-50/50 p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <FiCalendar aria-hidden="true" size={19} />
            </span>
            <div>
              <h2 className="text-xl font-bold text-gray-900">היומן של היום</h2>
              <p className="mt-1 text-sm text-gray-500">{todayTitle}</p>
            </div>
          </div>
          <Link
            href="/calendar"
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            לכל היומן <span aria-hidden="true">←</span>
          </Link>
        </div>

        {todayLoading ? (
          <p className="py-4 text-sm text-gray-500">טוען את הפעילויות להיום...</p>
        ) : todayError ? (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {todayError}
          </p>
        ) : todayActivities.length === 0 ? (
          <div className="rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 px-4 py-4 text-center">
            <p className="font-medium text-gray-700">אין פעילויות מתוכננות להיום</p>
            <Link
              href="/calendar"
              className="mt-2 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-800"
            >
              הוספת פעילות ליומן
            </Link>
          </div>
        ) : (
          <>
            <p className="mb-3 text-sm text-gray-500">
              {todayActivities.length} פעילויות מתוכננות היום
            </p>
            <div className="divide-y divide-gray-100">
              {todayActivities.slice(0, 4).map((activity) => (
                <Link
                  key={activity._id}
                  href={`/calendar/${activity._id}`}
                  className="flex items-center gap-3 py-2 transition hover:bg-slate-50"
                >
                  <span className="inline-flex w-16 shrink-0 items-center justify-center gap-1 rounded-lg bg-indigo-50 px-2 py-1.5 text-center text-sm font-bold tabular-nums text-indigo-700">
                    <FiClock aria-hidden="true" size={13} />
                    {activity.time}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-gray-900">
                      {activity.title}
                    </span>
                    <span className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                      {activity.type === "meeting" ? (
                        <FiCalendar aria-hidden="true" size={12} />
                      ) : (
                        <FiCheckCircle aria-hidden="true" size={12} />
                      )}
                      {activity.type === "meeting"
                        ? activity.meetingNumber
                          ? `פגישה ${activity.meetingNumber}`
                          : "פגישה"
                        : "משימה"}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${getActivityClasses(activity)}`}
                  >
                    {getActivityStatusLabel(activity)}
                  </span>
                </Link>
              ))}
            </div>
            {todayActivities.length > 4 && (
              <Link
                href="/calendar"
                className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-800"
              >
                הצגת כל {todayActivities.length} הפעילויות
              </Link>
            )}
          </>
        )}
      </section>

      {/* קישורים מהירים לפעולות */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/projects"
          className="bg-indigo-600 text-white p-4 rounded-2xl shadow-sm hover:bg-indigo-700 transition flex flex-col justify-between"
        >
          <div>
            <h2 className="text-lg font-bold">ניהול פרויקטים</h2>
            <p className="mt-1 text-sm text-indigo-100">
              הוספה, עריכה ומעקב אחר סטטוס הפרויקטים של הלקוחות.
            </p>
          </div>
          <span className="mt-3 inline-block text-xs font-semibold uppercase tracking-wider bg-indigo-500/50 px-3 py-1 rounded-lg w-fit">
            מעבר לפרויקטים &larr;
          </span>
        </Link>

        <Link
          href="/leads"
          className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:border-indigo-300 transition flex flex-col justify-between"
        >
          <div>
            <h2 className="text-lg font-bold text-gray-900">ניהול לידים</h2>
            <p className="mt-1 text-sm text-gray-500">
              צפייה בפניות חדשות, עדכון סטטוסים וטיפול בלידים.
            </p>
          </div>
          <span className="mt-3 inline-block text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-lg w-fit">
            מעבר ללידים &larr;
          </span>
        </Link>

        <Link
          href="/aiassistant"
          className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:border-indigo-300 transition flex flex-col justify-between"
        >
          <div>
            <h2 className="text-lg font-bold text-gray-900">עוזר חכם (AI)</h2>
            <p className="mt-1 text-sm text-gray-500">
              מחולל הודעות מעקב, הצעות מחיר וטקסטים שיווקיים.
            </p>
          </div>
          <span className="mt-3 inline-block text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-lg w-fit">
            מעבר ל-AI &larr;
          </span>
        </Link>

        <Link
          href="/customers"
          className="bg-emerald-600 text-white p-4 rounded-2xl shadow-sm hover:bg-emerald-700 transition flex flex-col justify-between"
        >
          <div>
            <h2 className="text-lg font-bold">לקוחות קיימים</h2>
            <p className="mt-1 text-sm text-emerald-100">
              צפייה בלקוחות משלם ובפרטי הקשר והעסקה שלהם.
            </p>
          </div>
          <span className="mt-3 inline-block text-xs font-semibold uppercase tracking-wider bg-emerald-500/50 px-3 py-1 rounded-lg w-fit">
            מעבר ללקוחות &larr;
          </span>
        </Link>
      </div>
      </div>

      {/* לקוחות אחרונים להצגה מהירה */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-gray-900">לקוחות אחרונים</h2>
          <Link
            href="/customers"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-800"
          >
            לכל הלקוחות &larr;
          </Link>
        </div>
        {customers.length === 0 ? (
          <p className="text-gray-500 text-sm">
            עדיין אין לידים בסטטוס לקוח משלם.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {customers.slice(0, 4).map((customer) => (
              <div
                key={customer._id}
                className="rounded-xl border border-gray-200 p-3"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-sm font-bold text-emerald-700">
                    {customer.name.trim().charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900">
                      {customer.name}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {customer.serviceType}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
                  <span className="truncate text-xs text-gray-500">
                    {customer.phone}
                  </span>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                    לקוח משלם
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* פרויקטים אחרונים להצגה מהירה */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
        <h2 className="text-xl font-bold text-gray-900 mb-3">
          פרויקטים אחרונים
        </h2>
        {projects.length === 0 ? (
          <p className="text-gray-500 text-sm">אין פרויקטים להצגה כרגע.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {projects.slice(0, 4).map((project) => (
              <div
                key={project._id}
                className="py-2 flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-gray-800 text-sm">
                    {project.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    תקציב: ₪{project.budget || 0}
                  </p>
                </div>
                <span className="px-2.5 py-1 bg-indigo-50 text-indigo-600 text-xs rounded-full font-medium">
                  {project.status || "בביצוע"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
