"use client";

import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "@/context/AuthContext";

function GoogleLoginInner() {
  const { login } = useAuth();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCredential = async (credential?: string) => {
    setError("");
    setLoading(true);
    try {
      if (!credential) {
        throw new Error("גוגל לא החזירה אישור התחברות");
      }

      const apiUrl =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const res = await fetch(`${apiUrl}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "שגיאה בהתחברות עם Google");
      }

      login(data.token, {
        _id: data._id || data.userId,
        name: data.name,
        email: data.email,
        role: data.role || "user",
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "שגיאה בהתחברות עם Google";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div
        aria-busy={loading}
        className={`flex justify-center ${
          loading ? "pointer-events-none opacity-50" : ""
        }`}
      >
        <GoogleLogin
          onSuccess={(credentialResponse) =>
            void handleCredential(credentialResponse.credential)
          }
          onError={() => setError("ההתחברות עם Google בוטלה או נכשלה")}
          width="400"
        />
      </div>
      {loading && (
        <p className="text-center text-xs text-slate-500">
          מתחבר לגוגל...
        </p>
      )}
      {error && <p className="text-center text-xs text-red-600">{error}</p>}
    </div>
  );
}

export default function GoogleButton() {
  return <GoogleLoginInner />;
}