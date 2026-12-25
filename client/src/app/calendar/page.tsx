"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FiCalendar, FiClock } from "react-icons/fi";
import { useAuth } from "@/context/AuthContext";
import {
  createActivity,
  listActivities,
  listCustomers,
  listLeads,
  updateActivity,
} from "@/services/activities";
import type {
  Activity,
  ActivityInput,
  CustomerOption,
  LeadOption,
} from "@/types/activity";

const weekDays = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const hours = Array.from({ length: 24 }, (_, hour) => hour);

// ממיר תאריך לפורמט YYYY-MM-DD באזור הזמן המקומי.
const toDateString = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// בוחר צבעים לפעילות לפי סוגה והסטטוס הנוכחי.
const activityColorClasses = (activity: Activity) => {
  if (activity.type === "meeting") {
    return "bg-blue-100 text-blue-800 hover:bg-blue-200";
  }
  if (activity.status === "completed") {
    return "bg-emerald-100 text-emerald-800 hover:bg-emerald-200";
  }
  if (activity.status === "cancelled") {
    return "bg-rose-100 text-rose-800 hover:bg-rose-200 line-through";
  }
  return "bg-amber-100 text-amber-900 hover:bg-amber-200";
};

// יוצר ערכי ברירת מחדל לטופס פעילות חדשה.
const createEmptyDraft = (): ActivityInput => ({
  type: "task",
  title: "",
  date: toDateString(new Date()),
  time: "10:00",
  notes: "",
});

interface ActivityDragState {
  activityId: string;
  startX: number;
  startY: number;
  started: boolean;
  pointerType: string;
}

// מנהל תצוגות חודש ויום, סינון פעילויות, גרירה ויצירת פעילות.
export default function CalendarPage() {
  const router = useRouter();
  const { token } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [activities, setActivities] = useState<Activity[]>([]);
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [typeFilter, setTypeFilter] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [calendarView, setCalendarView] = useState<"month" | "day">("month");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [draft, setDraft] = useState<ActivityInput>(createEmptyDraft);
  const [selectedContact, setSelectedContact] = useState("");
  const [draggingActivityId, setDraggingActivityId] = useState<string | null>(
    null,
  );
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const activityDragRef = useRef<ActivityDragState | null>(null);
  const suppressActivityClickRef = useRef(false);
  const nativeDragRef = useRef(false);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth() + 1;
  const monthTitle = new Intl.DateTimeFormat("he-IL", {
    month: "long",
    year: "numeric",
  }).format(currentMonth);
  const today = new Date();
  const todayDate = toDateString(today);
  const todayTitle = new Intl.DateTimeFormat("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(today);

  // בונה את תאי הימים של החודש, כולל תאים ריקים לפני תחילתו.
  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

    return Array.from({ length: cellCount }, (_, index) => {
      const day = index - firstWeekday + 1;
      if (day < 1 || day > daysInMonth) return null;
      return {
        day,
        date: toDateString(new Date(year, month - 1, day)),
      };
    });
  }, [month, year]);

  // מאחד אנשי קשר מרשימות הלידים והלקוחות וממיין לפי שם.
  const contacts = useMemo(() => {
    const leadIds = new Set(leads.map((lead) => lead._id));
    return [
      ...leads.map((lead) => ({
        value: `lead:${lead._id}`,
        name: lead.name,
      })),
      ...customers
        .filter((customer) => !leadIds.has(customer._id))
        .map((customer) => ({
          value: `customer:${customer._id}`,
          name: customer.name,
        })),
    ].sort((a, b) => (a.name || "").localeCompare(b.name || "", "he"));
  }, [customers, leads]);

  // טוען את הלידים והלקוחות הזמינים לבחירת איש קשר.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const loadingTimeout = window.setTimeout(() => setOptionsLoading(true), 0);

    // מביא רשימות אנשי קשר ומבטל עדכונים אם האפקט הסתיים.
    const loadOptions = async () => {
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
      } finally {
        if (!cancelled) setOptionsLoading(false);
      }
    };

    void loadOptions();
    return () => {
      cancelled = true;
      window.clearTimeout(loadingTimeout);
    };
  }, [token]);

  // טוען פעילויות לחודש הנבחר לפי המסננים הפעילים.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const loadingTimeout = window.setTimeout(() => setLoading(true), 0);

    listActivities(token, {
      month,
      year,
      type: typeFilter,
      customerId: customerFilter,
    })
      .then((data) => {
        if (!cancelled) {
          setActivities(data);
          setError("");
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "שגיאה בטעינת היומן",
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
  }, [customerFilter, month, token, typeFilter, year]);

  // מעדכן את תאריך הפעילות בשרת ומסנכרן את הרשימה המקומית.
  const moveActivityToDate = useCallback(
    async (activityId: string, date: string) => {
      const activity = activities.find((item) => item._id === activityId);
      if (!token || !activity || activity.date === date) {
        setDraggingActivityId(null);
        return;
      }

      setError("");
      setDraggingActivityId(activityId);
      try {
        const updated = await updateActivity(token, activityId, { date });
        setActivities((current) =>
          current.map((item) => (item._id === updated._id ? updated : item)),
        );
      } catch (moveError) {
        setError(
          moveError instanceof Error
            ? moveError.message
            : "שגיאה בשינוי תאריך הפעילות",
        );
      } finally {
        setDraggingActivityId(null);
      }
    },
    [activities, token],
  );

  // מנהל גרירת פעילויות במגע ומנקה מאזינים בעת סיום האפקט.
  useEffect(() => {
    // מזהה תחילת גרירה במגע ומעדכן את התא שמתחת למצביע.
    const handlePointerMove = (event: PointerEvent) => {
      const drag = activityDragRef.current;
      if (!drag || drag.pointerType === "mouse" || nativeDragRef.current)
        return;

      if (!drag.started) {
        const distance = Math.hypot(
          event.clientX - drag.startX,
          event.clientY - drag.startY,
        );
        if (distance < 6) return;
        drag.started = true;
        setDraggingActivityId(drag.activityId);
      }

      event.preventDefault();
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-calendar-date]");
      setDragOverDate(target?.dataset.calendarDate || null);
    };

    // מסיים גרירת מגע ומעביר את הפעילות לתאריך היעד שנבחר.
    const handlePointerUp = (event: PointerEvent) => {
      const drag = activityDragRef.current;
      activityDragRef.current = null;
      if (!drag?.started || drag.pointerType === "mouse") return;

      event.preventDefault();
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>("[data-calendar-date]");
      const targetDate = target?.dataset.calendarDate;

      setDragOverDate(null);
      suppressActivityClickRef.current = true;
      window.setTimeout(() => {
        suppressActivityClickRef.current = false;
      }, 0);

      if (!targetDate) {
        setDraggingActivityId(null);
        return;
      }

      void moveActivityToDate(drag.activityId, targetDate);
    };

    // מאפס את מצב הגרירה אם אירוע המגע בוטל.
    const handlePointerCancel = () => {
      activityDragRef.current = null;
      setDraggingActivityId(null);
      setDragOverDate(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
    };
  }, [moveActivityToDate]);

  // מקבץ פעילויות לפי תאריך לצורך הצגתן בלוח החודשי.
  const activitiesByDate = useMemo(() => {
    const grouped = new Map<string, Activity[]>();
    for (const activity of activities) {
      const dayActivities = grouped.get(activity.date) || [];
      dayActivities.push(activity);
      grouped.set(activity.date, dayActivities);
    }
    return grouped;
  }, [activities]);

  // מקבץ את פעילויות היום לפי שעה לצורך תצוגה יומית.
  const activitiesByHour = useMemo(() => {
    const grouped = Array.from({ length: 24 }, () => [] as Activity[]);
    for (const activity of activities) {
      if (activity.date !== todayDate) continue;
      const hour = Number(activity.time.slice(0, 2));
      grouped[hour].push(activity);
    }
    return grouped;
  }, [activities, todayDate]);

  // משנה את החודש המוצג לפי הכיוון שנבחר.
  const changeMonth = (amount: number) => {
    setCurrentMonth(new Date(year, month - 1 + amount, 1));
  };

  // מאפס את הטופס ופותח אותו עבור התאריך שנבחר.
  const openCreateDialog = (date = toDateString(new Date())) => {
    setDraft({ ...createEmptyDraft(), date });
    setSelectedContact("");
    setError("");
    setIsCreateOpen(true);
  };

  // מאמת ושומר פעילות חדשה, משייך איש קשר ומעדכן את היומן.
  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    if (draft.type === "meeting" && !draft.meetingNumber) {
      setError("נא לבחור מספר פגישה בין 1 ל־5");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const [contactType, contactId] = selectedContact.split(":");
      const created = await createActivity(token, {
        ...draft,
        title: draft.title.trim(),
        lead: contactType === "lead" ? contactId : undefined,
        customer: contactType === "customer" ? contactId : undefined,
      });
      setCurrentMonth(new Date(`${created.date}T00:00:00`));
      setActivities((current) =>
        [...current, created].sort(
          (a, b) =>
            a.date.localeCompare(b.date) || a.time.localeCompare(b.time),
        ),
      );
      setIsCreateOpen(false);
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "שגיאה ביצירת הפעילות",
      );
    } finally {
      setSaving(false);
    }
  };

  // מציג מסננים, תצוגת יומן לפי חודש או יום וטופס יצירה.
  return (
    <section className="space-y-6 py-6" dir="rtl">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="mt-1 flex items-center gap-2 text-3xl font-extrabold tracking-tight text-slate-900">
            <FiCalendar
              aria-hidden="true"
              className="text-indigo-500"
              size={25}
            />
            יומן
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            פגישות ומשימות במקום אחד. ניתן לגרור משימות לתאריך אחר.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreateDialog()}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          + הוספת פגישה / משימה
        </button>
      </header>

      <section
        aria-label="מסנני היומן"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end"
      >
        <label className="flex-1 space-y-1.5 text-sm font-medium text-slate-700">
          לקוח
          <select
            value={customerFilter}
            onChange={(event) => setCustomerFilter(event.target.value)}
            disabled={optionsLoading}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          >
            <option value="">כל הלקוחות</option>
            {customers.map((customer) => (
              <option key={customer._id} value={customer._id}>
                {customer.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex-1 space-y-1.5 text-sm font-medium text-slate-700">
          סוג פעילות
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          >
            <option value="">הכל</option>
            <option value="meeting">פגישות</option>
            <option value="task">משימות</option>
          </select>
        </label>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 bg-gradient-to-l from-indigo-50/80 via-white to-sky-50/60 p-4">
          <h2 className="text-lg font-bold capitalize text-slate-900">
            {calendarView === "month" ? monthTitle : todayTitle}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="תצוגת היומן"
              className="flex rounded-lg border border-slate-200 p-1"
            >
              <button
                type="button"
                aria-pressed={calendarView === "month"}
                onClick={() => setCalendarView("month")}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  calendarView === "month"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                חודש
              </button>
              <button
                type="button"
                aria-pressed={calendarView === "day"}
                onClick={() => {
                  setCurrentMonth(new Date());
                  setCalendarView("day");
                }}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                  calendarView === "day"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <FiClock
                  aria-hidden="true"
                  className="me-1 inline-block"
                  size={14}
                />
                היום · לפי שעות
              </button>
            </div>
            {calendarView === "month" && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentMonth(new Date())}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  היום
                </button>
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  aria-label="חודש קודם"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-slate-700 hover:bg-slate-50"
                >
                  ›
                </button>
                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  aria-label="חודש הבא"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-slate-700 hover:bg-slate-50"
                >
                  ‹
                </button>
              </div>
            )}
          </div>
        </div>

        {calendarView === "month" && (
          <div className="grid grid-cols-7 border-b border-indigo-100 bg-indigo-50/60">
            {weekDays.map((day) => (
              <div
                key={day}
                className="px-1 py-2 text-center text-xs font-semibold text-indigo-800/75 sm:py-3 sm:text-sm"
              >
                {day}
              </div>
            ))}
          </div>
        )}

        <div
          aria-label="מקרא צבעים"
          className="flex flex-wrap gap-x-4 gap-y-2 border-b border-indigo-50 bg-slate-50/50 px-4 py-3 text-xs text-slate-600"
        >
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />
            פגישה
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            משימה פתוחה
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            משימה שהושלמה
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            משימה שבוטלה
          </span>
        </div>

        {/* מציג טעינה, לוח יומי לפי שעות או לוח חודשי בהתאם לבחירה. */}
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            טוען את היומן...
          </div>
        ) : calendarView === "day" ? (
          <div className="divide-y divide-slate-100">
            {hours.map((hour) => {
              const hourActivities = activitiesByHour[hour];
              return (
                <div
                  key={hour}
                  className="grid grid-cols-[4.5rem_minmax(0,1fr)] sm:grid-cols-[6rem_minmax(0,1fr)]"
                >
                  <div className="border-l border-indigo-100 bg-indigo-50/50 px-2 py-3 text-center text-sm font-semibold tabular-nums text-indigo-800/80 sm:px-4">
                    {String(hour).padStart(2, "0")}:00
                  </div>
                  <div className="min-h-14 space-y-2 p-2 sm:p-3">
                    {hourActivities.map((activity) => (
                      <button
                        key={activity._id}
                        type="button"
                        onClick={() => router.push(`/calendar/${activity._id}`)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-right text-sm font-medium transition ${activityColorClasses(activity)}`}
                      >
                        <span className="shrink-0 font-semibold tabular-nums">
                          {activity.time}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {activity.title}
                        </span>
                        <span className="shrink-0 text-xs opacity-75">
                          {activity.type === "meeting" ? "פגישה" : "משימה"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-7">
            {calendarDays.map((cell, index) => {
              const isToday = cell?.date === toDateString(new Date());
              const dayActivities = cell
                ? activitiesByDate.get(cell.date) || []
                : [];
              return (
                <div
                  key={cell?.date || `empty-${index}`}
                  data-calendar-date={cell?.date}
                  onClick={() => {
                    if (cell && !suppressActivityClickRef.current) {
                      openCreateDialog(cell.date);
                    }
                  }}
                  onDragOver={(event) => {
                    if (!cell) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDragOverDate(cell.date);
                  }}
                  onDragLeave={() => setDragOverDate(null)}
                  onDrop={(event) => {
                    if (!cell) return;
                    event.preventDefault();
                    const activityId = event.dataTransfer.getData("text/plain");
                    nativeDragRef.current = false;
                    setDragOverDate(null);
                    if (activityId) {
                      suppressActivityClickRef.current = true;
                      window.setTimeout(() => {
                        suppressActivityClickRef.current = false;
                      }, 0);
                      void moveActivityToDate(activityId, cell.date);
                    } else {
                      setDraggingActivityId(null);
                    }
                  }}
                  className={`min-h-24 border-b border-l border-slate-100 p-1.5 transition-colors sm:min-h-32 sm:p-2 ${
                    !cell
                      ? "bg-slate-50/70"
                      : dragOverDate === cell.date
                        ? "bg-indigo-50"
                        : cell
                          ? isToday
                            ? "cursor-pointer bg-indigo-50/60 hover:bg-indigo-100/70"
                            : "cursor-pointer bg-white hover:bg-indigo-50/60"
                          : "bg-white"
                  }`}
                >
                  {cell && (
                    <>
                      <div className="mb-1 flex justify-start">
                        <button
                          type="button"
                          aria-label={`הוספת פעילות לתאריך ${cell.day}`}
                          title="הוספת פעילות לתאריך הזה"
                          onClick={(event) => {
                            event.stopPropagation();
                            openCreateDialog(cell.date);
                          }}
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold sm:h-8 sm:w-8 sm:text-sm ${
                            isToday
                              ? "bg-indigo-600 text-white hover:bg-indigo-700"
                              : "text-slate-700 hover:bg-indigo-100 hover:text-indigo-700"
                          }`}
                        >
                          {cell.day}
                        </button>
                      </div>
                      <div className="space-y-1">
                        {dayActivities.map((activity) => (
                          <button
                            key={activity._id}
                            type="button"
                            draggable
                            onPointerDown={(event) => {
                              if (
                                event.button !== 0 ||
                                event.pointerType === "mouse"
                              ) {
                                return;
                              }
                              activityDragRef.current = {
                                activityId: activity._id,
                                startX: event.clientX,
                                startY: event.clientY,
                                started: false,
                                pointerType: event.pointerType,
                              };
                            }}
                            onDragStart={(event) => {
                              nativeDragRef.current = true;
                              activityDragRef.current = null;
                              event.dataTransfer.clearData();
                              event.dataTransfer.setData(
                                "text/plain",
                                activity._id,
                              );
                              event.dataTransfer.effectAllowed = "move";
                              setDraggingActivityId(activity._id);
                            }}
                            onDragEnd={() => {
                              nativeDragRef.current = false;
                              setDraggingActivityId(null);
                              setDragOverDate(null);
                            }}
                            onClick={(event) => {
                              event.stopPropagation();
                              if (suppressActivityClickRef.current) {
                                event.preventDefault();
                                return;
                              }
                              router.push(`/calendar/${activity._id}`);
                            }}
                            title={`${activity.time} · ${activity.title}`}
                            className={`block w-full cursor-grab touch-none truncate rounded-md px-1.5 py-1 text-right text-[10px] font-medium leading-4 active:cursor-grabbing sm:px-2 sm:text-xs ${
                              activity.type === "meeting"
                                ? "bg-blue-100 text-blue-800 hover:bg-blue-200"
                                : activity.status === "completed"
                                  ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                  : activity.status === "cancelled"
                                    ? "bg-rose-100 text-rose-800 hover:bg-rose-200 line-through"
                                    : "bg-amber-100 text-amber-900 hover:bg-amber-200"
                            } ${
                              draggingActivityId === activity._id
                                ? "opacity-50"
                                : ""
                            }`}
                          >
                            {activity.time} {activity.title}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* מציג חלונית ליצירת פעילות כאשר הטופס פתוח. */}
      {isCreateOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsCreateOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-activity-title"
            className="my-auto w-full max-w-xl rounded-2xl bg-white p-5 shadow-xl sm:p-6"
            dir="rtl"
          >
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2
                id="create-activity-title"
                className="text-xl font-bold text-slate-900"
              >
                הוספת פגישה / משימה
              </h2>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                aria-label="סגירה"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <fieldset className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <legend className="px-1 text-sm font-bold text-slate-900">
                  סוג פעילות
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  {(["task", "meeting"] as const).map((activityType) => (
                    <button
                      key={activityType}
                      type="button"
                      aria-pressed={draft.type === activityType}
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          type: activityType,
                          meetingNumber:
                            activityType === "task"
                              ? undefined
                              : current.meetingNumber,
                        }))
                      }
                      className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                        draft.type === activityType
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
                {draft.type === "meeting" && (
                  <div className="mt-4">
                    <p className="mb-2 text-sm font-medium text-slate-700">
                      מספר פגישה
                    </p>
                    <div className="grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5].map((number) => (
                        <button
                          key={number}
                          type="button"
                          aria-pressed={draft.meetingNumber === number}
                          onClick={() =>
                            setDraft((current) => ({
                              ...current,
                              meetingNumber: number,
                            }))
                          }
                          className={`rounded-lg border px-2 py-2.5 text-sm font-semibold transition ${
                            draft.meetingNumber === number
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                          }`}
                        >
                          {number}
                        </button>
                      ))}
                    </div>
                    {draft.meetingNumber === undefined && (
                      <p className="mt-2 text-xs text-amber-700">
                        יש לבחור מספר כדי לשמור את הפגישה.
                      </p>
                    )}
                  </div>
                )}
              </fieldset>

              <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                נושא הפגישה / המשימה
                <input
                  required
                  maxLength={160}
                  value={draft.title}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                  תאריך
                  <input
                    required
                    type="date"
                    value={draft.date}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        date: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  />
                </label>
                <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                  שעה
                  <input
                    required
                    type="time"
                    value={draft.time}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        time: event.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                ליד / לקוח קשור
                <select
                  value={selectedContact}
                  onChange={(event) => setSelectedContact(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                >
                  <option value="">ללא איש קשר</option>
                  {contacts.map((contact) => (
                    <option key={contact.value} value={contact.value}>
                      {contact.name || "איש קשר ללא שם"}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                הערות
                <textarea
                  rows={3}
                  value={draft.notes}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      notes: event.target.value,
                    }))
                  }
                  className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />
              </label>

              {error && (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              )}
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? "שומר..." : "שמירת פעילות"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
