import type {
  Activity,
  ActivityInput,
  CustomerOption,
  LeadOption,
} from "@/types/activity";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

// מייצג שגיאת API יחד עם קוד המצב שהחזיר השרת.
export class ApiError extends Error {
  // שומר את פרטי השגיאה ואת קוד התגובה לצורך טיפול מותאם.
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// שולח בקשת API מאומתת, מפענח את התשובה ומדווח על שגיאות HTTP.
async function request<T>(
  path: string,
  token: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  // מגדיר סוג תוכן JSON כאשר הבקשה כוללת גוף ולא הוגדר סוג אחר.
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
  // מפענח JSON רק כאשר השרת מצהיר שהתשובה בפורמט זה.
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    throw new ApiError(
      data?.message || `הבקשה נכשלה (${response.status})`,
      response.status,
    );
  }
  return data as T;
}

// שולף פעילויות לפי חודש, שנה ומסננים אופציונליים.
export function listActivities(
  token: string,
  filters: {
    month: number;
    year: number;
    type?: string;
    customerId?: string;
  },
) {
  const params = new URLSearchParams({
    month: String(filters.month),
    year: String(filters.year),
  });
  if (filters.type) params.set("type", filters.type);
  if (filters.customerId) params.set("customerId", filters.customerId);
  return request<Activity[]>(`/api/activities?${params.toString()}`, token);
}

// שולף פעילות יחידה לפי מזהה.
export function getActivity(token: string, id: string) {
  return request<Activity>(`/api/activities/${encodeURIComponent(id)}`, token);
}

// יוצר פעילות חדשה באמצעות נתוני הטופס.
export function createActivity(token: string, input: ActivityInput) {
  return request<Activity>("/api/activities", token, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// מעדכן את השדות שנבחרו בפעילות קיימת.
export function updateActivity(
  token: string,
  id: string,
  changes: Partial<
    Pick<
      Activity,
      "type" | "meetingNumber" | "notes" | "status" | "date" | "time" | "title"
    >
  > & {
    lead?: string | null;
    customer?: string | null;
  },
) {
  return request<Activity>(`/api/activities/${encodeURIComponent(id)}`, token, {
    method: "PUT",
    body: JSON.stringify(changes),
  });
}

// מוחק פעילות לפי מזהה.
export function deleteActivity(token: string, id: string) {
  return request<{ message: string; id: string }>(
    `/api/activities/${encodeURIComponent(id)}`,
    token,
    { method: "DELETE" },
  );
}

// שולף את רשימת הלידים לשימוש בבחירת שיוך.
export function listLeads(token: string) {
  return request<LeadOption[]>("/api/leads", token);
}

// טוען לקוחות, או משתמש בלידים משלמים אם נתיב הלקוחות אינו קיים.
export async function listCustomers(
  token: string,
  leads: LeadOption[],
): Promise<CustomerOption[]> {
  try {
    const data = await request<
      CustomerOption[] | { customers: CustomerOption[] }
    >("/api/customers", token);
    return Array.isArray(data) ? data : data.customers;
  } catch (error) {
    // במקרה של נתיב לא קיים, יוצר אפשרויות לקוח מתוך לידים משלמים.
    if (error instanceof ApiError && error.status === 404) {
      return leads
        .filter((lead) => lead.status === "לקוח משלם")
        .map(({ _id, name, phone, email }) => ({
          _id,
          name,
          phone,
          email,
        }));
    }
    throw error;
  }
}
