"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "unpampride_install_dismissed";

export function InstallPwaPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // ignore storage errors
    }

    setDismissed(false);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = isIos && /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    if (isSafari) {
      setShowIosHint(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (dismissed || (!deferredPrompt && !showIosHint)) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDismissed(true);
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="bg-[#EFF6FF] border-b border-blue-200/80 px-3 sm:px-4 lg:px-7 py-2 flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <img
          src="/icons/icon-192.png"
          alt="UNPAM PRIDE"
          className="w-7 h-7 rounded-lg shrink-0 object-contain"
        />
        <div className="min-w-0">
          <p className="text-xs font-extrabold text-[#0A192F] truncate">
            Pasang UNPAM PRIDE di Layar Utama
          </p>
          {showIosHint && !deferredPrompt ? (
            <p className="text-[10px] text-slate-600 flex items-center gap-1 truncate">
              <span>Tekan ikon</span>
              <Share size={10} className="inline shrink-0 text-[#1E40AF]" />
              <span>Share lalu pilih Tambah ke Layar Utama</span>
            </p>
          ) : (
            <p className="text-[10px] text-slate-600 truncate">
              Akses lebih cepat fullscreen &amp; siap notifikasi HP
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-[11px] font-bold cursor-pointer"
          >
            <Download size={12} />
            <span>Install</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup ajakan install"
          className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-100/70 cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
