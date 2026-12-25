"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  useGoogleOAuth,
  type CredentialResponse,
  type GsiButtonConfiguration,
  type IdConfiguration,
} from "@react-oauth/google";
import { useAuth } from "@/context/AuthContext";

type GoogleIdentityApi = {
  initialize: (configuration: IdConfiguration) => void;
  renderButton: (
    container: HTMLElement,
    options: GsiButtonConfiguration
  ) => void;
};

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleIdentityApi;
      };
    };
    __studioCrmGoogleClientId?: string;
  }
}

const GOOGLE_CREDENTIAL_EVENT = "studio-crm-google-credential";

// מנהל את כפתור Google, התאמת הממשק ושליחת האישורים לשרת.
function GoogleLoginInner() {
  const { login } = useAuth();
  const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [buttonWidth, setButtonWidth] = useState<number | null>(null);
  const buttonContainerRef = useRef<HTMLDivElement>(null);

  // מתאים את רוחב כפתור Google לרוחב המכולה בעת שינוי גודל.
  useEffect(() => {
    const container = buttonContainerRef.current;
    if (!container) return;

    const updateButtonWidth = () => {
      const width = Math.min(
        400,
        Math.floor(container.getBoundingClientRect().width)
      );
      if (width > 0) setButtonWidth(width);
    };

    updateButtonWidth();

    const observer = new ResizeObserver(updateButtonWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // שולח את אישור Google לשרת ומחבר את המשתמש לאחר אימות.
  const handleCredential = useCallback(async (credential?: string) => {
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
  }, [login]);

  // מאתחל את Google Identity Services, מאזין לאישור ומציג את הכפתור.
  useEffect(() => {
    if (!scriptLoadedSuccessfully || buttonWidth === null) return;

    const container = buttonContainerRef.current;
    const googleIdentity = window.google?.accounts?.id;
    if (!container) return;
    if (!googleIdentity) {
      console.error(
        "Google Identity Services reported loaded but its ID API is unavailable."
      );
      return;
    }

    const initializedClientId = window.__studioCrmGoogleClientId;
    if (initializedClientId && initializedClientId !== clientId) {
      console.error(
        "Google Identity Services is already initialized with a different client ID."
      );
      return;
    }

    // מתרגם את אירוע אישור Google לקריאה למטפל ההתחברות.
    const handleGoogleCredential = (event: Event) => {
      const response = (event as CustomEvent<CredentialResponse>).detail;
      void handleCredential(response?.credential);
    };
    window.addEventListener(GOOGLE_CREDENTIAL_EVENT, handleGoogleCredential);

    // מאתחל את ממשק Google פעם אחת עבור מזהה הלקוח הנוכחי.
    if (!initializedClientId) {
      googleIdentity.initialize({
        client_id: clientId,
        callback: (response) => {
          window.dispatchEvent(
            new CustomEvent(GOOGLE_CREDENTIAL_EVENT, { detail: response })
          );
        },
      });
      window.__studioCrmGoogleClientId = clientId;
    }

    // מצייר את הכפתור בתוך המכולה ומנקה משאבים בסיום האפקט.
    container.replaceChildren();
    googleIdentity.renderButton(container, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "signin_with",
      shape: "rectangular",
      width: buttonWidth,
    });

    return () => {
      window.removeEventListener(
        GOOGLE_CREDENTIAL_EVENT,
        handleGoogleCredential
      );
      container.replaceChildren();
    };
  }, [buttonWidth, clientId, handleCredential, scriptLoadedSuccessfully]);

  return (
    <div className="space-y-2">
      <div
        ref={buttonContainerRef}
        aria-busy={loading}
        className={`mx-auto flex min-h-10 w-full max-w-[400px] justify-center ${
          loading ? "pointer-events-none opacity-50" : ""
        }`}
      />
      {loading && (
        <p className="text-center text-xs text-slate-500">
          מתחבר לגוגל...
        </p>
      )}
      {error && <p className="text-center text-xs text-red-600">{error}</p>}
    </div>
  );
}

// מציג את רכיב הכניסה באמצעות Google.
export default function GoogleButton() {
  return <GoogleLoginInner />;
}