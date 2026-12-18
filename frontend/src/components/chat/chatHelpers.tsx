import React from "react";
import { ExternalLink, FileText, Globe, Video } from "lucide-react";
import type { MessageItem } from "@/lib/types";

export interface ExtractedLinkItem {
  messageId: string;
  url: string;
  domainLabel: string;
  senderName: string;
  createdAt: string;
}

export interface DomainMeta {
  label: string;
  shortHost: string;
  kind: "doc" | "video" | "link";
}

export function getLinkDomainMeta(rawUrl: string): DomainMeta {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host.includes("drive.google.com")) return { label: "Google Drive", shortHost: host, kind: "doc" };
    if (host.includes("docs.google.com")) return { label: "Google Docs", shortHost: host, kind: "doc" };
    if (host.includes("sheets.google.com")) return { label: "Google Sheets", shortHost: host, kind: "doc" };
    if (host.includes("canva.com")) return { label: "Canva", shortHost: host, kind: "doc" };
    if (host.includes("figma.com")) return { label: "Figma", shortHost: host, kind: "doc" };
    if (host.includes("github.com")) return { label: "GitHub", shortHost: host, kind: "link" };
    if (host.includes("zoom.us") || host.includes("meet.google.com")) {
      return { label: host.includes("zoom") ? "Zoom" : "Google Meet", shortHost: host, kind: "video" };
    }
    if (host.includes("youtube.com") || host.includes("youtu.be")) {
      return { label: "YouTube", shortHost: host, kind: "video" };
    }
    return { label: host, shortHost: host, kind: "link" };
  } catch {
    return { label: "Link", shortHost: rawUrl, kind: "link" };
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface FileMessagePayload {
  filename: string;
  size: number;
  ext: string;
  caption?: string;
}

export function parseFileMessagePayload(raw: string): FileMessagePayload | null {
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj === "object" && typeof obj.filename === "string") {
      return {
        filename: obj.filename,
        size: Number(obj.size) || 0,
        ext: String(obj.ext || "file").toLowerCase(),
        caption: typeof obj.caption === "string" ? obj.caption : "",
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function getFileBadgeStyle(ext: string): { bg: string; text: string; label: string } {
  const e = ext.toLowerCase();
  if (e === "pdf") return { bg: "bg-rose-600", text: "text-white", label: "PDF" };
  if (e === "doc" || e === "docx") return { bg: "bg-[#1E40AF]", text: "text-white", label: e.toUpperCase() };
  if (e === "ppt" || e === "pptx") return { bg: "bg-amber-600", text: "text-white", label: e.toUpperCase() };
  if (e === "xls" || e === "xlsx" || e === "csv") return { bg: "bg-emerald-600", text: "text-white", label: e.toUpperCase() };
  if (e === "zip" || e === "rar") return { bg: "bg-[#0A192F]", text: "text-[#FFB800]", label: e.toUpperCase() };
  return { bg: "bg-slate-600", text: "text-white", label: e.toUpperCase().slice(0, 4) || "FILE" };
}

export function extractLinksFromMessages(messages: MessageItem[]): ExtractedLinkItem[] {
  const urlRegex = /(https?:\/\/[^\s<>"')]+)/g;
  const results: ExtractedLinkItem[] = [];
  const seen = new Set<string>();

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.message_type === "session_card") continue;
    const matches = (msg.content || "").match(urlRegex);
    if (!matches) continue;
    for (const url of matches) {
      const cleanUrl = url.replace(/[.,;!?]+$/, "");
      if (seen.has(cleanUrl)) continue;
      seen.add(cleanUrl);
      results.push({
        messageId: String(msg.id),
        url: cleanUrl,
        domainLabel: getLinkDomainMeta(cleanUrl).label,
        senderName: msg.sender_name || "Mahasiswa",
        createdAt: msg.created_at,
      });
    }
  }
  return results;
}

export function renderRichMessageText(text: string, isMine: boolean): React.ReactNode {
  const tokenRegex = /(https?:\/\/[^\s<>"')]+|@[A-Za-z0-9_.-]{2,28})/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (/^https?:\/\//.test(part)) {
      const cleanUrl = part.replace(/[.,;!?]+$/, "");
      const meta = getLinkDomainMeta(cleanUrl);
      const Icon = meta.kind === "video" ? Video : meta.kind === "doc" ? FileText : Globe;
      return (
        <a
          key={idx}
          href={cleanUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 my-0.5 rounded-md border text-[11px] font-bold no-underline transition-colors align-middle max-w-full ${
            isMine
              ? "bg-white/15 border-white/25 text-[#FFB800] hover:bg-white/25"
              : "bg-[#F5F8FF] border-blue-200/90 text-[#1E40AF] hover:bg-blue-100/70"
          }`}
          title={cleanUrl}
        >
          <Icon size={10} className="shrink-0" />
          <span className="truncate">{meta.label}</span>
          <ExternalLink size={9} className="shrink-0 opacity-75" />
        </a>
      );
    }

    if (/^@[A-Za-z0-9_.-]{2,28}$/.test(part)) {
      return (
        <span
          key={idx}
          className={`px-1 py-0.2 rounded font-extrabold ${
            isMine ? "bg-[#FFB800]/25 text-[#FFB800]" : "bg-[#1E40AF]/12 text-[#1E40AF]"
          }`}
        >
          {part}
        </span>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const DRAFT_PREFIX = "unpampride_draft_";

export function loadRoomDraft(roomId: string | number): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(`${DRAFT_PREFIX}${roomId}`) || "";
  } catch {
    return "";
  }
}

export function saveRoomDraft(roomId: string | number, text: string): void {
  if (typeof window === "undefined") return;
  try {
    const key = `${DRAFT_PREFIX}${roomId}`;
    if (!text) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, text);
    }
  } catch {
    // ignore storage errors
  }
}
