"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Greeting from "./Greeting";

// מציג ניווט, פרטי משתמש ופעולות מותאמות למסך ולמצב ההתחברות.
export default function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // מגדיר את קישורי הניווט הראשיים של המערכת.
  const navLinks = [
    { name: "דאשבורד", href: "/dashboard" },
    { name: "ניהול לידים", href: "/leads" },
    { name: "לקוחות קיימים", href: "/customers" },
    { name: "פרויקטים", href: "/projects" },
    { name: "יומן", href: "/calendar" },
    { name: "עוזר חכם (AI)", href: "/aiassistant" },
  ];

  const isAuthPage = pathname === "/login" || pathname === "/register";

  // סוגר את תפריט המובייל בעת מעבר בין נתיבים.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => setIsMenuOpen(false), 0);
    return () => window.clearTimeout(timeoutId);
  }, [pathname]);

  // במסכי האימות מוצגים קישור ראשי וקישור למעבר בין כניסה להרשמה.
  if (isAuthPage) {
    return (
      <nav className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <Link href="/" className="text-xl font-bold text-indigo-600">
              Studio CRM
            </Link>
            <Link
              href={pathname === "/login" ? "/register" : "/login"}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
            >
              {pathname === "/login" ? "הרשמה" : "התחברות"}
            </Link>
          </div>
        </div>
      </nav>
    );
  }

  const userInitial = user?.name
    ? user.name.trim().charAt(0).toUpperCase()
    : "U";

  // בוחר תווית וצבע לתגית לפי תפקיד המשתמש.
  const getRoleBadge = (role?: string) => {
    switch (role) {
      case "Super-Admin":
      case "super-admin":
        return {
          label: "Super Admin",
          classes: "bg-purple-50 text-purple-700 border-purple-200",
        };
      case "Company-Admin":
      case "admin":
        return {
          label: "Admin",
          classes: "bg-indigo-50 text-indigo-700 border-indigo-200",
        };
      case "Company-HR":
        return {
          label: "HR",
          classes: "bg-amber-50 text-amber-700 border-amber-200",
        };
      default:
        return {
          label: "Team",
          classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
        };
    }
  };

  const roleBadge = getRoleBadge(user?.role);
  // סוגר את תפריט המובייל לפני ניתוק המשתמש.
  const handleLogout = () => {
    setIsMenuOpen(false);
    logout();
  };
  // יוצר קישורי ניווט עם סימון הנתיב הפעיל ותמיכה בתפריט המובייל.
  const renderNavLinks = (mobile = false) =>
    navLinks.map((link) => {
      const isActive =
        pathname === link.href || pathname.startsWith(`${link.href}/`);
      return (
        <Link
          key={link.href}
          href={link.href}
          onClick={() => mobile && setIsMenuOpen(false)}
          aria-current={isActive ? "page" : undefined}
          className={`${
            mobile
              ? "block w-full rounded-lg px-4 py-3 text-right"
              : "inline-flex items-center rounded-md px-3 py-2"
          } text-sm font-medium transition-colors ${
            isActive
              ? "bg-indigo-50 text-indigo-600"
              : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
          }`}
        >
          {link.name}
        </Link>
      );
    });

  // מציג את שם המשתמש, תפקידו, ברכת היום ותמונת ראשי התיבות.
  const renderUserDetails = () => (
    <div
      className="flex min-w-0 items-center gap-3 pl-2 border-l border-gray-200"
      dir="rtl"
    >
      {user && (
        <>
          <div className="flex min-w-0 flex-col items-end text-right leading-tight">
            <div className="flex items-center gap-2">
              <span className="max-w-28 truncate text-sm font-bold text-gray-900 sm:max-w-none">
                {user.name}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${roleBadge.classes}`}
              >
                {roleBadge.label}
              </span>
            </div>
            <span className="mt-0.5 hidden text-[11px] font-medium text-gray-500 sm:block">
              <Greeting /> כיף לראות אותך פה!
            </span>
          </div>
          <div className="flex h-10 w-10 shrink-0 select-none items-center justify-center rounded-full border-2 border-amber-700/80 bg-green-700 text-base font-bold text-white shadow-xs">
            {userInitial}
          </div>
        </>
      )}
    </div>
  );

  return (
    <nav className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-16 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-4 md:gap-8">
            <div className="shrink-0 flex items-center">
              <Link href="/" className="text-xl font-bold text-indigo-600">
                Studio CRM
              </Link>
            </div>
            <div className="hidden items-center gap-1 md:flex">
              {renderNavLinks()}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2" dir="rtl">
            <div className="hidden md:block">{renderUserDetails()}</div>
            <button
              onClick={handleLogout}
              title="התנתק מהמערכת"
              aria-label="התנתק מהמערכת"
              className="hidden rounded-xl p-2 text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600 md:block"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="w-5 h-5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-navigation"
              aria-label={isMenuOpen ? "סגור תפריט ניווט" : "פתח תפריט ניווט"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 md:hidden"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
                className="h-6 w-6"
                aria-hidden="true"
              >
                {isMenuOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18 18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>
        <div
          className="flex items-center justify-between gap-3 border-t border-gray-100 py-3 md:hidden"
          dir="rtl"
        >
          {renderUserDetails()}
          <button
            type="button"
            onClick={handleLogout}
            className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
          >
            התנתקות
          </button>
        </div>
        {isMenuOpen && (
          <div
            id="mobile-navigation"
            className="space-y-2 border-t border-gray-200 py-3 md:hidden"
          >
            <div className="space-y-1">{renderNavLinks(true)}</div>
          </div>
        )}
      </div>
    </nav>
  );
}
