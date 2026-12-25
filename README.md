# Studio CRM – מערכת ניהול לקוחות, פרויקטים ועוזר AI

**Studio CRM** היא מערכת Full-Stack מודרנית לניהול קשרי לקוחות, לידים, פרויקטים, יומן פעילויות ועוזר AI חכם. המערכת פותחה כפרויקט גמר ב-Full-Stack ומציעה ממשק רספונסיבי, מאובטח ונוח לשימוש בעברית.

---

## קישורים מהירים (Deployment)
> *(יש לעדכן את הקישורים לאחר ההעלאה ל-Vercel ול-Render)*
- **אתר חי (Frontend – Vercel):** `https://crm-fullstack-final.vercel.app/`
- **שרת API (Backend – Render):** `https://studio-crm-server.onrender.com`

---

## יכולות ופיצ'רים מרכזיים
- **אימות ואבטחה (Authentication):** הרשמה והתחברות באמצעות אימייל וסיסמה (JWT) וכן התחברות מהירה באמצעות **Google OAuth**.
- **לוח בקרה (Dashboard):** תצוגת על של מדדי הפעילות, סטטוסים ונתונים מרכזיים במערכת.
- **ניהול לידים (Leads):** הוספה, עריכה, סינון ומעקב אחר לידים בתהליך המכירה.
- **ניהול לקוחות (Customers):** רשימת לקוחות וכרטיס לקוח מפורט (`/customers/[id]`) המרכז את כלל המידע והפעילות.
- **ניהול פרויקטים (Projects):** יצירה ומעקב אחר פרויקטים פעילים וסטטוס התקדמות.
- **יומן פעילויות (Calendar):** תצוגת יומן ודף פירוט לכל פעילות (`/calendar/[id]`) לניהול פגישות ומשימות.
- **עוזר AI חכם (AI Assistant):** ממשק צ'אט מבוסס OpenAI עם שמירת היסטוריית שיחות במסד הנתונים לסיוע בעבודה השוטפת.
- **עיצוב רספונסיבי:** התאמה מלאה למסכי מחשב ולמובייל, כולל סרגל ניווט מותאם.

---

## טכנולוגיות (Tech Stack)

### צד לקוח (`client`)
- **Next.js** (App Router) + **React**
- **TypeScript**
- **Tailwind CSS**
- **Google OAuth** (`@react-oauth/google` / GSI)

### צד שרת (`server`)
- **Node.js** & **Express**
- **MongoDB** & **Mongoose**
- **JWT** (JSON Web Tokens) & **bcrypt**
- **OpenAI API**

---

## מבנה הפרויקט

```text
crm-fullstack-final/
├── client/                     # אפליקציית Next.js (Frontend)
│   ├── src/
│   │   ├── app/                # דפי המערכת (dashboard, leads, customers, projects, calendar, aiassistant, login, register)
│   │   ├── components/         # קומפוננטות UI (Navbar, LoginForm, GoogleButton, ProjectForm, AssistantForm ועוד)
│   │   ├── context/            # ניהול מצב אימות (AuthContext)
│   │   ├── services/           # קריאות API לשרת
│   │   └── types/              # הגדרות TypeScript
│   └── .env.example
├── server/                     # שרת Node.js / Express (Backend)
│   ├── config/                 # חיבור למסד הנתונים (db.js)
│   ├── controllers/            # לוגיקה עסקית (auth, lead, project, activity, ai)
│   ├── lib/                    # סוכני AI וניהול סשנים ב-MongoDB
│   ├── middlewares/            # אימות JWT (authMiddleware.js)
│   ├── models/                 # סכמות Mongoose (User, Lead, Project, Activity, Conversation)
│   ├── routes/                 # הגדרת נתיבי API
│   └── .env.example
├── screenshots/                # צילומי מסך לתיעוד
└── README.md
```

---

## התקנה והרצה מקומית

### דרישות מקדימות
- **Node.js** (גרסה 18 ומעלה)
- חשבון **MongoDB Atlas** (או שרת MongoDB מקומי)
- מפתחות **Google OAuth** ו-**OpenAI API**

### 1. שכפול הפרויקט
```bash
git clone https://github.com/efratlabs-cloud/crm-fullstack-final.git
cd crm-fullstack-final
```

### 2. הגדרת צד השרת (`server`)
```bash
cd server
npm install
```
צרו קובץ `.env` בתיקיית `server` (לפי `server/.env.example`) והזינו את המשתנים הבאים:
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
OPENAI_API_KEY=your_openai_api_key
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
AUTH_SECRET=your_auth_secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/callback/google
ADMIN_EMAILS=admin@example.com
```
הפעילו את השרת:
```bash
npm run dev
```

### 3. הגדרת צד הלקוח (`client`)
פתחו טרמינל נוסף והריצו:
```bash
cd client
npm install
```
צרו קובץ `.env.local` בתיקיית `client` (לפי `client/.env.example`) והזינו את המשתנים הבאים:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_google_client_id
NEXT_PUBLIC_GOOGLE_OAUTH_URL=https://accounts.google.com/o/oauth2/v2/auth
NEXT_PUBLIC_AUTH_SECRET=your_auth_secret
```
הפעילו את הלקוח:
```bash
npm run dev
```
האפליקציה תהיה זמינה בכתובת: `http://localhost:3000`.

---

## צילומי מסך

### מסך התחברות (כולל Google OAuth)
![מסך התחברות](./screenshots/login.png)

### מסך הרשמה (כולל Google OAuth)
![מסך הרשמה](./screenshots/register.png)

### לוח בקרה (Dashboard)
![לוח בקרה](./screenshots/dashboard.png)

### ניהול לידים ולקוחות
![ניהול לידים](./screenshots/leads.png)
![ניהול לקוחות](./screenshots/customers.png)

### ניהול פרויקטים ויומן פעילויות
![ניהול פרויקטים](./screenshots/projects.png)
![יומן פעילויות](./screenshots/calendar.png)

### עוזר AI
![עוזר AI](./screenshots/ai-assistant.png)

---

## צוות הפיתוח
פרויקט זה פותח במסגרת פרויקט גמר Full-Stack על ידי אפרת, חיה וירדן.