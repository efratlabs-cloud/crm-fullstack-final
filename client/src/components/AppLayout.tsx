"use client";

import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';

// מציג את מעטפת היישום ומתאים את אזור התוכן למסכי האימות.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = pathname === '/login' || pathname === '/register';

  // מסכי אימות מוצגים ללא מסגרת רוחב התוכן של שאר הדפים.
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      {isAuthPage ? (
        children
      ) : (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
          {children}
        </main>
      )}
    </div>
  );
}