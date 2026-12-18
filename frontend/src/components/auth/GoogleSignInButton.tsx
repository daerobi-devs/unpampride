"use client";

import React, { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: Record<string, string | number | boolean>
          ) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  onIdToken: (idToken: string) => void;
  onError?: (message: string) => void;
  onFallbackClick?: () => void;
  loading?: boolean;
  disabled?: boolean;
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

export function GoogleSignInButton({
  onIdToken,
  onError,
  onFallbackClick,
  loading = false,
  disabled = false,
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    const existing = document.getElementById("google-gsi-client");
    if (existing) {
      if (window.google?.accounts?.id) {
        setScriptReady(true);
      } else {
        existing.addEventListener("load", () => setScriptReady(true), { once: true });
      }
      return;
    }

    const script = document.createElement("script");
    script.id = "google-gsi-client";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => setScriptReady(true);
    script.onerror = () => onError?.("Gagal memuat layanan Login Google.");
    document.head.appendChild(script);
  }, [onError]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !scriptReady || !containerRef.current || !window.google?.accounts?.id) {
      return;
    }

    containerRef.current.innerHTML = "";
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (res) => {
        if (res?.credential) {
          onIdToken(res.credential);
        } else {
          onError?.("Token Google tidak diterima. Silakan coba lagi.");
        }
      },
    });
    window.google.accounts.id.renderButton(containerRef.current, {
      theme: "outline",
      size: "large",
      shape: "pill",
      text: "continue_with",
      width: 340,
      logo_alignment: "center",
    });
  }, [scriptReady, onIdToken, onError]);

  if (GOOGLE_CLIENT_ID) {
    return (
      <div className="w-full flex flex-col items-center justify-center min-h-[44px]">
        {loading ? (
          <div className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#0A192F]">
            <Loader2 size={18} className="animate-spin text-[#1E40AF]" />
            <span>Memverifikasi akun Google...</span>
          </div>
        ) : (
          <div
            ref={containerRef}
            className={`w-full flex justify-center ${disabled ? "pointer-events-none opacity-60" : ""}`}
          />
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled || loading}
      onClick={onFallbackClick}
      className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] text-sm font-bold text-[#0A192F] transition-colors shadow-2xs cursor-pointer disabled:opacity-60"
    >
      {loading ? (
        <Loader2 size={18} className="animate-spin text-[#1E40AF]" />
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
          />
          <path
            fill="#34A853"
            d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
          />
          <path
            fill="#EA4335"
            d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
          />
        </svg>
      )}
      <span>Lanjutkan dengan Google</span>
    </button>
  );
}
