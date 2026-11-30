import type { Metadata } from "next";
import { Rubik } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import AppLayout from "@/components/AppLayout";
import GoogleProvider from "@/components/GoogleProvider";
import "./globals.css";

const rubik = Rubik({
  subsets: ["hebrew", "latin"],
  variable: "--font-rubik",
});

export const metadata: Metadata = {
  title: "CRM System",
  description: "מערכת לניהול פניות ופרויקטים",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="he" 
      dir="rtl"
      className={`${rubik.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
  <GoogleProvider>
    <AuthProvider>
      <AppLayout>
        {children}
      </AppLayout>
    </AuthProvider>
  </GoogleProvider>
</body>
    </html>
  );
}