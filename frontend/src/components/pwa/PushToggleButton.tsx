"use client";

import React, { useEffect, useState } from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { api } from "@/lib/api";

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    view[i] = rawData.charCodeAt(i);
  }
  return buffer;
}

interface PushToggleButtonProps {
  compact?: boolean;
}

export function PushToggleButton({ compact = false }: PushToggleButtonProps) {
  const [supported, setSupported] = useState(false);
  const [checkedSupport, setCheckedSupport] = useState(false);
  const [isIosBrowser, setIsIosBrowser] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const ok =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setSupported(ok);
    if (typeof window !== "undefined") {
      const ua = window.navigator.userAgent.toLowerCase();
      setIsIosBrowser(/iphone|ipad|ipod/.test(ua));
    }
    setCheckedSupport(true);
    if (!ok) return;

    api
      .getVapidPublicKey()
      .then((res) => setEnabled(Boolean(res.enabled && res.public_key)))
      .catch(() => setEnabled(false));

    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        setSubscribed(Boolean(sub));
        if (sub) {
          const json = sub.toJSON();
          if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
            api
              .subscribePush({
                endpoint: json.endpoint,
                keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
              })
              .catch(() => {});
          }
        }
      })
      .catch(() => {});
  }, []);

  if (!checkedSupport) return null;
  if (!supported) {
    if (compact) return null;
    return (
      <div className="rounded-xl border border-blue-100 bg-[#F5F8FF] p-3 text-xs text-slate-600 leading-relaxed">
        {isIosBrowser
          ? "Di iPhone/iPad, ketuk ikon Share lalu pilih Tambah ke Layar Utama (Add to Home Screen) terlebih dahulu untuk mengaktifkan Notifikasi Push."
          : "Browser atau perangkat ini belum mendukung Notifikasi Push Web."}
      </div>
    );
  }
  if (!enabled) return null;

  const handleToggle = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      if (subscribed) {
        const current = await reg.pushManager.getSubscription();
        if (current) {
          await api.unsubscribePush(current.endpoint).catch(() => {});
          await current.unsubscribe();
        }
        setSubscribed(false);
        setMessage("Notifikasi perangkat ini dimatikan.");
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage("Izin notifikasi ditolak di pengaturan browser.");
        return;
      }

      const { public_key } = await api.getVapidPublicKey();
      if (!public_key) {
        setMessage("Server notifikasi belum aktif.");
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(public_key),
      });
      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error("Format subscription tidak lengkap.");
      }

      await api.subscribePush({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      });
      setSubscribed(true);
      setMessage("Notifikasi aktif di perangkat ini.");
    } catch (err) {
      const detail = err instanceof Error ? err.message : "";
      setMessage(
        detail
          ? `Gagal mengubah pengaturan notifikasi (${detail}).`
          : "Gagal mengubah pengaturan notifikasi."
      );
    } finally {
      setBusy(false);
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        title={subscribed ? "Matikan notifikasi HP" : "Aktifkan notifikasi HP"}
        className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
          subscribed
            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
            : "bg-[#F5F8FF] border-slate-200 text-slate-600 hover:text-[#1E40AF] hover:border-blue-200"
        }`}
      >
        {busy ? (
          <Loader2 size={14} className="animate-spin" />
        ) : subscribed ? (
          <Bell size={14} />
        ) : (
          <BellOff size={14} />
        )}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
          subscribed
            ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800"
            : "bg-[#1E40AF] hover:bg-[#2563EB] border-[#1E40AF] text-white"
        }`}
      >
        {busy ? (
          <Loader2 size={14} className="animate-spin" />
        ) : subscribed ? (
          <Bell size={14} />
        ) : (
          <BellOff size={14} />
        )}
        <span>
          {subscribed ? "Notifikasi Push Aktif (Klik untuk Matikan)" : "Aktifkan Notifikasi Push"}
        </span>
      </button>
      {message && (
        <p className="text-[11px] font-semibold text-slate-600 text-center">{message}</p>
      )}
    </div>
  );
}
