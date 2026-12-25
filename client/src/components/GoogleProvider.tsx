"use client";

import { GoogleOAuthProvider } from "@react-oauth/google";

// עוטף את האפליקציה בספק OAuth ומעביר אליו את מזהה הלקוח.
export default function GoogleProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const clientId =
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "missing-client-id";

  return (
    <GoogleOAuthProvider clientId={clientId}>
      {children}
    </GoogleOAuthProvider>
  );
}
