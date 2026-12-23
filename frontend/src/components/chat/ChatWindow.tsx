"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  Ban,
  Calendar,
  CalendarPlus,
  Check,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CornerUpLeft,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Globe,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MoreVertical,
  Paperclip,
  Phone,
  Pin,
  RotateCcw,
  Search,
  Send,
  Shield,
  Trash2,
  Upload,
  Users,
  Video,
  Wifi,
  WifiOff,
  X,
  ZoomIn,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { StudentAvatar } from "@/components/ui/StudentAvatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { IcebreakerCard } from "./IcebreakerCard";
import { CallOverlay, type CallSessionInfo } from "./CallOverlay";
import { SessionModal } from "./SessionModal";
import {
  compressImageFile,
  extractLinksFromMessages,
  formatBytes,
  getFileBadgeStyle,
  loadRoomDraft,
  parseFileMessagePayload,
  renderRichMessageText,
  saveRoomDraft,
} from "./chatHelpers";
import { api, ApiError, buildPublicMediaUrl, buildRoomWsUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { MessageItem, RoomItem, RoomMember } from "@/lib/types";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const GROUP_WINDOW_MS = 5 * 60 * 1000;

interface SessionCardPayload {
  title: string;
  scheduled_at: string;
  duration_mins: number;
  meeting_type: "gmeet" | "campus";
  meeting_location: string;
  status?: string;
  created_by_name?: string;
}

interface ParsedMessageContent {
  quoteAuthor?: string;
  quoteText?: string;
  body: string;
}

function parseSessionCard(raw: string): SessionCardPayload | null {
  try {
    const obj = JSON.parse(raw);
    if (obj && typeof obj === "object" && obj.title) {
      return obj as SessionCardPayload;
    }
  } catch {
    return null;
  }
  return null;
}

function parseQuoteContent(raw: string): ParsedMessageContent {
  const match = raw.match(/^>\s*([^:\n]{1,60}):\s*([^\n]+)\n([\s\S]*)$/);
  if (!match) return { body: raw };
  return {
    quoteAuthor: match[1].trim(),
    quoteText: match[2].trim(),
    body: match[3].trim(),
  };
}

function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function formatSessionDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDateDivider(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (getDateKey(iso) === getDateKey(now.toISOString())) return "Hari Ini";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (getDateKey(iso) === getDateKey(yesterday.toISOString())) return "Kemarin";
  return d.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function renderLinkifiedText(text: string, isMine: boolean): React.ReactNode {
  const urlRegex = /(https?:\/\/[^\s<]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, idx) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline underline-offset-2 break-all font-semibold ${
            isMine ? "text-[#FFB800] hover:text-amber-200" : "text-[#1E40AF] hover:text-[#2563EB]"
          }`}
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export interface ChatWindowProps {
  room: RoomItem;
  onBackMobile?: () => void;
  onRoomUpdated?: () => void;
  onBlockedPeer?: (roomId: string) => void;
}

export function ChatWindow({
  room,
  onBackMobile,
  onRoomUpdated,
  onBlockedPeer,
}: ChatWindowProps) {
  const { user, token } = useAuth();
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [members, setMembers] = useState<RoomMember[]>(room.members || []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; author: string; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeMsgId, setActiveMsgId] = useState<string | null>(null);
  const [deleteTargetMsg, setDeleteTargetMsg] = useState<MessageItem | null>(null);
  const [deletingMsg, setDeletingMsg] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Image & Document upload & drag-drop state
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [pendingOriginalSize, setPendingOriginalSize] = useState<number | null>(null);
  const [compressingImage, setCompressingImage] = useState(false);
  const [pendingDoc, setPendingDoc] = useState<File | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  // Lightbox zoom state
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [lightboxCaption, setLightboxCaption] = useState<string>("");

  // Room Info Drawer (Anggota + Galeri Media + Link)
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [infoTab, setInfoTab] = useState<"members" | "media" | "links">("members");

  // Multi-select mode (WhatsApp-style bulk copy / delete)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Search in chat & highlight jump
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const msgRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Mention @nama autocomplete
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);

  // Delivery status for optimistic / failed text messages
  const [failedMessages, setFailedMessages] = useState<
    { id: string; content: string; created_at: string }[]
  >([]);
  const [sendingTempIds, setSendingTempIds] = useState<Set<string>>(new Set());

  // Scroll tracking (fixes delete scroll-jump + N new messages badge)
  const feedRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [unreadNewCount, setUnreadNewCount] = useState(0);
  const isNearBottomRef = useRef(true);
  const prevMsgCountRef = useRef(0);
  const initialScrollDoneRef = useRef(false);

  // WebSocket live connection & typing state
  const [wsStatus, setWsStatus] = useState<"connecting" | "connected" | "reconnecting">("connecting");
  const [onlineCount, setOnlineCount] = useState<number>(1);

  // Pinned message bar (persisted per room locally)
  const [pinnedMsg, setPinnedMsg] = useState<{
    id: string;
    author: string;
    text: string;
  } | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`unpampride_pin_${room.id}`);
      setPinnedMsg(raw ? JSON.parse(raw) : null);
    } catch {
      setPinnedMsg(null);
    }
  }, [room.id]);

  const handleTogglePin = (id: string, author: string, text: string) => {
    if (pinnedMsg && pinnedMsg.id === id) {
      setPinnedMsg(null);
      try {
        window.localStorage.removeItem(`unpampride_pin_${room.id}`);
      } catch {
        // ignore
      }
      return;
    }
    const next = { id, author, text: text.slice(0, 140) };
    setPinnedMsg(next);
    try {
      window.localStorage.setItem(`unpampride_pin_${room.id}`, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // LiveKit Voice & Video Call state
  const [activeCall, setActiveCall] = useState<CallSessionInfo | null>(null);
  const [incomingCall, setIncomingCall] = useState<{
    callType: "audio" | "video";
    callerName: string;
    participantCount?: number;
  } | null>(null);
  const [startingCall, setStartingCall] = useState(false);

  // Sync active ongoing call status when opening/switching rooms (fixes late joiners)
  useEffect(() => {
    let cancelled = false;
    setIncomingCall(null);
    api
      .getCallStatus(room.id)
      .then((res) => {
        if (cancelled) return;
        if (res.active && res.caller) {
          setIncomingCall({
            callType: res.call_type === "video" ? "video" : "audio",
            callerName: String(res.caller.full_name || "Anggota grup"),
            participantCount: res.participant_count || 1,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [room.id]);

  const handleStartOrJoinCall = useCallback(
    async (callType: "audio" | "video", notify = true) => {
      if (startingCall) return;
      setStartingCall(true);
      setError(null);
      try {
        const res = await api.getCallToken(room.id, callType, notify);
        setIncomingCall(null);
        setActiveCall({
          token: res.token,
          url: res.url,
          roomTitle: res.room_title || room.title || "Ruang Panggilan",
          callType,
        });
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.detail
            : "Gagal memulai panggilan. Pastikan izin mikrofon/kamera tersedia."
        );
      } finally {
        setStartingCall(false);
      }
    },
    [startingCall, room.id, room.title]
  );

  const handleCloseCall = useCallback(() => {
    setActiveCall(null);
    api.endRoomCall(room.id).catch(() => {});
  }, [room.id]);
  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const typingTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const lastTypingSentRef = useRef<number>(0);
  const stopTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modals & Safety menu
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [safetyMenuOpen, setSafetyMenuOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportTargetId, setReportTargetId] = useState<string>("");
  const [blockTargetId, setBlockTargetId] = useState<string>("");
  const [safetySubmitting, setSafetySubmitting] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const otherMembers = useMemo(
    () => members.filter((m) => String(m.user_id) !== String(user?.id)),
    [members, user?.id]
  );

  const roomDisplayTitle = useMemo(() => {
    if (room.type === "direct") {
      return room.display_title || otherMembers[0]?.full_name || room.title;
    }
    return room.title;
  }, [room.type, room.display_title, room.title, otherMembers]);

  const mediaMessages = useMemo(
    () =>
      messages
        .filter((m) => m.message_type === "image")
        .map((m) => ({
          id: String(m.id),
          url: m.image_url || buildPublicMediaUrl(m.image_path, { width: 800, quality: 80 }) || "",
          caption: m.content || "",
          senderName: m.sender_name || "Mahasiswa UNPAM",
          createdAt: m.created_at,
        }))
        .filter((m) => Boolean(m.url)),
    [messages]
  );

  const appendUniqueMessage = useCallback((incoming: MessageItem) => {
    setMessages((prev) => {
      if (prev.some((m) => String(m.id) === String(incoming.id))) {
        return prev;
      }
      return [...prev, incoming];
    });
  }, []);

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRoomMessages(room.id);
      if (Array.isArray(res)) {
        setMessages(res);
      } else {
        setMessages(res.messages || []);
        const rawRes = res as { messages?: MessageItem[]; members?: RoomMember[] };
        if (Array.isArray(rawRes.members)) {
          setMembers(rawRes.members);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal memuat riwayat pesan.");
    } finally {
      setLoading(false);
    }
  }, [room.id]);

  useEffect(() => {
    setMembers(room.members || []);
    setPendingFile(null);
    setPendingPreviewUrl(null);
    setPendingOriginalSize(null);
    setCompressingImage(false);
    setPendingDoc(null);
    setAttachMenuOpen(false);
    setSafetyMenuOpen(false);
    setInfoDrawerOpen(false);
    setReplyTo(null);
    setActiveMsgId(null);
    setDeleteTargetMsg(null);
    setTypingUsers({});
    setFeedbackBanner(null);
    setSelectionMode(false);
    setSelectedIds(new Set());
    setBulkDeleteOpen(false);
    setSearchOpen(false);
    setSearchQuery("");
    setActiveMatchIdx(0);
    setHighlightedMsgId(null);
    setMentionQuery(null);
    setFailedMessages([]);
    setUnreadNewCount(0);
    initialScrollDoneRef.current = false;
    prevMsgCountRef.current = 0;
    isNearBottomRef.current = true;
    setInputText(loadRoomDraft(room.id));
    fetchMessages();
  }, [room.id, room.members, fetchMessages]);

  // Persist draft per room
  useEffect(() => {
    saveRoomDraft(room.id, inputText);
  }, [room.id, inputText]);

  // Auto-dismiss floating feedback toast after 2.5s
  useEffect(() => {
    if (!feedbackBanner) return;
    const t = setTimeout(() => setFeedbackBanner(null), 2500);
    return () => clearTimeout(t);
  }, [feedbackBanner]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [inputText]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    bottomRef.current?.scrollIntoView({ behavior });
  }, []);

  // Scroll ONLY on initial load (instant) or when NEW messages arrive while near bottom.
  // Never scroll when messages are deleted (prevMsgCountRef > messages.length)!
  useEffect(() => {
    if (loading) return;
    if (!initialScrollDoneRef.current) {
      initialScrollDoneRef.current = true;
      prevMsgCountRef.current = messages.length;
      requestAnimationFrame(() => scrollToBottom("auto"));
      return;
    }

    const prev = prevMsgCountRef.current;
    prevMsgCountRef.current = messages.length;

    if (messages.length > prev) {
      const added = messages.length - prev;
      const lastMsg = messages[messages.length - 1];
      const isMyLatest = lastMsg && String(lastMsg.sender_id) === String(user?.id);
      if (isNearBottomRef.current || isMyLatest) {
        setUnreadNewCount(0);
        scrollToBottom("smooth");
      } else {
        setUnreadNewCount((c) => c + added);
      }
    }
  }, [messages, loading, scrollToBottom, user?.id]);

  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= 140;
    isNearBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom);
    if (nearBottom) {
      setUnreadNewCount(0);
    }
  };

  // Keep latest message visible when mobile keyboard opens/resizes viewport
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return;
    const handleViewportResize = () => {
      if (isNearBottomRef.current) {
        requestAnimationFrame(() => scrollToBottom("auto"));
      }
    };
    vv.addEventListener("resize", handleViewportResize);
    return () => vv.removeEventListener("resize", handleViewportResize);
  }, [scrollToBottom]);

  // WebSocket connection with clean reconnect & typing indicator
  useEffect(() => {
    let active = true;
    let attempt = 0;

    const connect = () => {
      if (!active) return;
      const wsUrl = buildRoomWsUrl(room.id, token);
      setWsStatus(attempt === 0 ? "connecting" : "reconnecting");

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        attempt = 0;
        setWsStatus("connected");
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const payload = JSON.parse(event.data);
          if (payload?.event === "connected" || payload?.event === "presence") {
            if (Array.isArray(payload.online_users)) {
              setOnlineCount(payload.online_users.length);
            }
          } else if (payload?.event === "typing") {
            const uid = String(payload.user_id || "");
            if (!uid || uid === String(user?.id)) return;
            if (typingTimersRef.current[uid]) {
              clearTimeout(typingTimersRef.current[uid]);
            }
            if (payload.is_typing) {
              setTypingUsers((prev) => ({
                ...prev,
                [uid]: String(payload.full_name || "Seseorang"),
              }));
              typingTimersRef.current[uid] = setTimeout(() => {
                setTypingUsers((prev) => {
                  const next = { ...prev };
                  delete next[uid];
                  return next;
                });
              }, 3500);
            } else {
              setTypingUsers((prev) => {
                const next = { ...prev };
                delete next[uid];
                return next;
              });
            }
          } else if (payload?.event === "message" && payload.message) {
            const msg = payload.message as MessageItem;
            appendUniqueMessage(msg);
            const senderId = String(msg.sender_id || "");
            if (senderId) {
              setTypingUsers((prev) => {
                if (!prev[senderId]) return prev;
                const next = { ...prev };
                delete next[senderId];
                return next;
              });
            }
            onRoomUpdated?.();
          } else if (payload?.event === "message_deleted" && payload.message_id) {
            const deletedId = String(payload.message_id);
            setMessages((prev) => prev.filter((m) => String(m.id) !== deletedId));
            setActiveMsgId((prev) => (prev === deletedId ? null : prev));
            onRoomUpdated?.();
          } else if (
            (payload?.event === "call_started" || payload?.event === "call_updated") &&
            payload.caller
          ) {
            const callerId = String(payload.caller.id || "");
            if (payload.event === "call_updated" || (callerId && callerId !== String(user?.id))) {
              setIncomingCall({
                callType: payload.call_type === "video" ? "video" : "audio",
                callerName: String(payload.caller.full_name || "Seseorang"),
                participantCount: Number(payload.participant_count || 1),
              });
            }
          } else if (payload?.event === "call_ended") {
            setIncomingCall(null);
          } else if (payload?.event === "error" && payload.detail) {
            setError(String(payload.detail));
          }
        } catch {
          // ignore non-JSON frames
        }
      };

      ws.onclose = () => {
        if (!active) return;
        wsRef.current = null;
        attempt += 1;
        setWsStatus("reconnecting");
        const delayMs = Math.min(1000 * Math.pow(1.6, attempt), 8000);
        reconnectTimerRef.current = setTimeout(connect, delayMs);
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    };

    connect();

    const pingInterval = setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "ping" }));
      }
    }, 25000);

    return () => {
      active = false;
      clearInterval(pingInterval);
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
      Object.values(typingTimersRef.current).forEach(clearTimeout);
      typingTimersRef.current = {};
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [room.id, token, user?.id, appendUniqueMessage, onRoomUpdated]);

  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    };
  }, [pendingPreviewUrl]);

  const emitTyping = useCallback((isTyping: boolean) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "typing", is_typing: isTyping }));
  }, []);

  const handleComposerChange = (value: string) => {
    setInputText(value);
    const mentionMatch = value.match(/(?:^|\s)@([A-Za-z0-9_.-]{0,24})$/);
    setMentionQuery(mentionMatch ? mentionMatch[1].toLowerCase() : null);

    const now = Date.now();
    if (value.trim() && now - lastTypingSentRef.current > 2000) {
      lastTypingSentRef.current = now;
      emitTyping(true);
    }
    if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
    stopTypingTimerRef.current = setTimeout(() => emitTyping(false), 2500);
  };

  const insertMention = (member: RoomMember) => {
    const handle = member.full_name.trim().split(/\s+/)[0].replace(/[^A-Za-z0-9_.-]/g, "");
    if (!handle) return;
    setInputText((prev) => prev.replace(/@([A-Za-z0-9_.-]{0,24})$/, `@${handle} `));
    setMentionQuery(null);
    textareaRef.current?.focus();
  };

  const jumpToMessage = useCallback((targetId: string) => {
    const el = msgRefs.current[targetId];
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMsgId(targetId);
    setTimeout(() => {
      setHighlightedMsgId((prev) => (prev === targetId ? null : prev));
    }, 1800);
  }, []);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return messages
      .filter((m) => m.message_type !== "session_card" && (m.content || "").toLowerCase().includes(q))
      .map((m) => String(m.id));
  }, [messages, searchQuery]);

  const linkItems = useMemo(() => extractLinksFromMessages(messages), [messages]);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    return members
      .filter((m) => String(m.user_id) !== String(user?.id))
      .filter((m) => !mentionQuery || m.full_name.toLowerCase().includes(mentionQuery))
      .slice(0, 5);
  }, [members, mentionQuery, user?.id]);

  const toggleSelectMessage = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const enterSelectionMode = (id: string) => {
    setSelectionMode(true);
    setActiveMsgId(null);
    setSelectedIds(new Set([id]));
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const selectedMessages = useMemo(
    () => messages.filter((m) => selectedIds.has(String(m.id))),
    [messages, selectedIds]
  );

  const canBulkDeleteSelected = useMemo(
    () =>
      selectedMessages.length > 0 &&
      selectedMessages.every((m) => String(m.sender_id) === String(user?.id)),
    [selectedMessages, user?.id]
  );

  const handleBulkCopy = async () => {
    if (selectedMessages.length === 0) return;
    const text = selectedMessages
      .map((m) => {
        const who = String(m.sender_id) === String(user?.id) ? "Kamu" : m.sender_name || "Mahasiswa";
        const body = parseQuoteContent(m.content || "").body;
        return `${who}: ${body || "[Lampiran gambar]"}`;
      })
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setFeedbackBanner(`${selectedMessages.length} pesan disalin.`);
    } catch {
      setError("Gagal menyalin pesan.");
    }
    exitSelectionMode();
  };

  const handleConfirmBulkDelete = async () => {
    if (!canBulkDeleteSelected || bulkDeleting) return;
    setBulkDeleting(true);
    const ids = selectedMessages.map((m) => String(m.id));
    const results = await Promise.allSettled(ids.map((id) => api.deleteRoomMessage(room.id, id)));
    const deletedOk = ids.filter((_, i) => results[i].status === "fulfilled");
    if (deletedOk.length > 0) {
      const delSet = new Set(deletedOk);
      setMessages((prev) => prev.filter((m) => !delSet.has(String(m.id))));
      setFeedbackBanner(`${deletedOk.length} pesan berhasil dihapus.`);
      onRoomUpdated?.();
    }
    if (deletedOk.length < ids.length) {
      setError(`${ids.length - deletedOk.length} pesan gagal dihapus.`);
    }
    setBulkDeleting(false);
    setBulkDeleteOpen(false);
    exitSelectionMode();
  };

  const acceptImageFile = useCallback(
    async (file: File | null | undefined) => {
      if (!file) return;
      if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
        setError("Format gambar harus JPG, PNG, atau WebP.");
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        setError("Ukuran gambar mentah maksimal 15 MB.");
        return;
      }
      setError(null);
      setCompressingImage(true);
      try {
        const result = await compressImageFile(file, 1280, 0.78);
        if (result.file.size > MAX_IMAGE_BYTES) {
          setError("Ukuran gambar setelah kompresi masih melebihi 5 MB.");
          return;
        }
        if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
        setPendingDoc(null);
        setPendingOriginalSize(result.originalSize);
        setPendingFile(result.file);
        setPendingPreviewUrl(URL.createObjectURL(result.file));
      } finally {
        setCompressingImage(false);
      }
    },
    [pendingPreviewUrl]
  );

  const handleSelectImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    acceptImageFile(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === "file" && item.type.startsWith("image/")) {
        e.preventDefault();
        acceptImageFile(item.getAsFile());
        return;
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith("image/")) {
      acceptImageFile(file);
    }
  };

  const sendTextMessage = async (rawText: string, retryId?: string) => {
    const clean = rawText.trim();
    if (!clean || sending) return;

    const finalContent = retryId
      ? clean
      : replyTo
      ? `> ${replyTo.author}: ${replyTo.text.replace(/\s+/g, " ").slice(0, 90)}\n${clean}`
      : clean;

    const tempId = retryId || `tmp-${Date.now()}`;
    setSending(true);
    setError(null);
    emitTyping(false);
    setMentionQuery(null);
    if (retryId) {
      setFailedMessages((prev) => prev.filter((f) => f.id !== retryId));
    } else {
      setInputText("");
      saveRoomDraft(room.id, "");
      setReplyTo(null);
    }
    setSendingTempIds((prev) => new Set(prev).add(tempId));

    try {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "message", content: finalContent }));
      } else {
        const created = await api.sendRoomMessage(room.id, finalContent);
        appendUniqueMessage(created);
        onRoomUpdated?.();
      }
      isNearBottomRef.current = true;
      setShowScrollBottom(false);
      setUnreadNewCount(0);
    } catch (err) {
      setFailedMessages((prev) => [
        ...prev,
        { id: tempId, content: finalContent, created_at: new Date().toISOString() },
      ]);
      setError(err instanceof ApiError ? err.detail : "Gagal mengirim pesan. Coba kirim ulang.");
    } finally {
      setSendingTempIds((prev) => {
        const next = new Set(prev);
        next.delete(tempId);
        return next;
      });
      setSending(false);
    }
  };

  const handleSendImage = async () => {
    if (!pendingFile || uploadingImage) return;
    setUploadingImage(true);
    setError(null);
    try {
      const created = await api.uploadRoomImage(
        room.id,
        pendingFile,
        inputText.trim() || undefined
      );
      appendUniqueMessage(created);
      onRoomUpdated?.();
      if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
      setPendingFile(null);
      setPendingPreviewUrl(null);
      setInputText("");
      setShowScrollBottom(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal mengunggah gambar.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSelectDocFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError("Ukuran dokumen maksimal 15 MB.");
      return;
    }
    const ext = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
    const allowed = new Set(["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "csv", "zip", "rar"]);
    if (!allowed.has(ext)) {
      setError("Format file tidak didukung. Gunakan PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, CSV, ZIP, atau RAR.");
      return;
    }
    setError(null);
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    setPendingFile(null);
    setPendingPreviewUrl(null);
    setPendingDoc(file);
    setAttachMenuOpen(false);
  };

  const handleSendDoc = async () => {
    if (!pendingDoc || uploadingImage) return;
    setUploadingImage(true);
    setError(null);
    try {
      const created = await api.uploadRoomFile(
        room.id,
        pendingDoc,
        inputText.trim() || undefined
      );
      appendUniqueMessage(created);
      onRoomUpdated?.();
      setPendingDoc(null);
      setInputText("");
      saveRoomDraft(room.id, "");
      setShowScrollBottom(false);
      setUnreadNewCount(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal mengunggah dokumen.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleComposerSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pendingDoc) {
      await handleSendDoc();
      return;
    }
    if (pendingFile) {
      await handleSendImage();
      return;
    }
    await sendTextMessage(inputText);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleComposerSubmit();
    }
  };

  const handleCopyText = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(msgId);
      setTimeout(() => setCopiedId((prev) => (prev === msgId ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleConfirmDeleteMessage = async () => {
    if (!deleteTargetMsg || deletingMsg) return;
    setDeletingMsg(true);
    setError(null);
    try {
      const targetId = String(deleteTargetMsg.id);
      await api.deleteRoomMessage(room.id, targetId);
      setMessages((prev) => prev.filter((m) => String(m.id) !== targetId));
      setDeleteTargetMsg(null);
      setActiveMsgId(null);
      setFeedbackBanner("Pesan berhasil dihapus untuk semua anggota.");
      onRoomUpdated?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal menghapus pesan.");
    } finally {
      setDeletingMsg(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    setSafetySubmitting(true);
    try {
      await api.submitReport({
        room_id: room.id,
        target_user_id:
          reportTargetId || (otherMembers.length === 1 ? otherMembers[0].user_id : null),
        reason: reportReason.trim(),
      });
      setReportModalOpen(false);
      setReportReason("");
      setFeedbackBanner("Laporan berhasil dikirim ke tim moderasi UNPAM PRIDE.");
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal mengirim laporan.");
    } finally {
      setSafetySubmitting(false);
    }
  };

  const handleConfirmBlock = async () => {
    const target =
      blockTargetId || (otherMembers.length === 1 ? String(otherMembers[0].user_id) : "");
    if (!target) return;
    setSafetySubmitting(true);
    try {
      await api.blockUser(target);
      setBlockModalOpen(false);
      setFeedbackBanner("Pengguna berhasil diblokir. Akses chat pribadi telah diputus.");
      onBlockedPeer?.(String(room.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Gagal memblokir pengguna.");
    } finally {
      setSafetySubmitting(false);
    }
  };

  const typingNames = Object.values(typingUsers);

  return (
    <section
      className="relative flex-1 flex flex-col min-w-0 h-full bg-[#F5F8FF]/55"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFile) setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={handleDrop}
    >
      {/* Drag-and-Drop Overlay */}
      {isDraggingFile && (
        <div className="pointer-events-none absolute inset-0 z-40 bg-[#1E40AF]/10 backdrop-blur-[2px] border-2 border-dashed border-[#1E40AF] flex flex-col items-center justify-center gap-2">
          <div className="w-14 h-14 rounded-2xl bg-[#1E40AF] text-white flex items-center justify-center shadow-lg">
            <Upload size={24} />
          </div>
          <p className="text-sm font-extrabold text-[#0A192F]">
            Lepas gambar untuk dikirim ke chat
          </p>
          <p className="text-xs font-medium text-slate-600">JPG, PNG, atau WebP (maks 5 MB)</p>
        </div>
      )}

      {/* Selection Header Bar (WhatsApp-style) OR Clean Responsive Room Header */}
      {selectionMode ? (
        <header className="px-3 sm:px-4 lg:px-5 py-3 bg-[#F5F8FF] border-b border-blue-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={exitSelectionMode}
              aria-label="Batal pilih"
              className="p-2 rounded-xl bg-white border border-slate-200 text-[#0A192F] hover:bg-slate-50 cursor-pointer"
            >
              <X size={16} />
            </button>
            <span className="text-sm font-extrabold text-[#0A192F]">
              {selectedIds.size} dipilih
            </span>
            {selectedMessages.length > 0 && !canBulkDeleteSelected && (
              <span className="hidden sm:inline text-[11px] font-semibold text-slate-500">
                (Hanya bisa hapus pesan sendiri)
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={selectedMessages.length === 0}
              onClick={handleBulkCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-blue-50 text-xs font-bold text-[#0A192F] disabled:opacity-40 cursor-pointer"
            >
              <Copy size={14} className="text-[#1E40AF]" />
              <span>Salin</span>
            </button>
            <button
              type="button"
              disabled={!canBulkDeleteSelected}
              onClick={() => setBulkDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
            >
              <Trash2 size={14} />
              <span>Hapus</span>
            </button>
          </div>
        </header>
      ) : (
      <header className="px-3 sm:px-4 lg:px-5 py-3 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Kembali ke daftar chat"
              className="md:hidden p-2 rounded-xl text-[#0A192F] hover:bg-[#F5F8FF] cursor-pointer shrink-0"
            >
              <ArrowLeft size={18} />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setInfoTab("members");
              setInfoDrawerOpen(true);
            }}
            className="flex items-center gap-2.5 min-w-0 text-left rounded-xl p-1 -ml-1 hover:bg-[#F5F8FF] transition-colors cursor-pointer"
          >
            {room.type === "direct" && otherMembers[0] ? (
              <StudentAvatar
                src={otherMembers[0].avatar_url || otherMembers[0].avatar_path}
                name={otherMembers[0].full_name}
                seed={otherMembers[0].user_id}
                size="sm"
                verified={Boolean(otherMembers[0].is_verified)}
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-[#1E40AF]/10 text-[#1E40AF] flex items-center justify-center shrink-0">
                <Users size={17} />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-extrabold text-[#0A192F] truncate">
                  {roomDisplayTitle}
                </h3>
                <span className="hidden sm:inline-flex">
                  <Badge
                    variant={
                      room.type === "project_team"
                        ? "amber"
                        : room.type === "study_pod"
                        ? "sky"
                        : "indigo"
                    }
                    size="sm"
                  >
                    {room.type === "project_team"
                      ? "Project"
                      : room.type === "study_pod"
                      ? "Study Pod"
                      : "Direct"}
                  </Badge>
                </span>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500 truncate">
                <span className="inline-flex items-center gap-1 font-semibold">
                  {wsStatus === "connected" ? (
                    <Wifi size={10} className="text-emerald-600" />
                  ) : (
                    <WifiOff size={10} className="text-amber-600" />
                  )}
                  <span className={wsStatus === "connected" ? "text-emerald-700" : "text-amber-700"}>
                    {wsStatus === "connected" ? `Live (${onlineCount})` : "Koneksi ulang"}
                  </span>
                </span>
                <span>&bull;</span>
                <span>{members.length || room.member_count || 1} anggota</span>
                {room.campus && (
                  <>
                    <span className="hidden sm:inline">&bull;</span>
                    <span className="hidden sm:inline">{room.campus}</span>
                  </>
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={startingCall}
            onClick={() => handleStartOrJoinCall("audio", true)}
            title="Panggilan Suara (Voice Call)"
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-700 text-slate-600 transition-colors cursor-pointer disabled:opacity-50"
          >
            {startingCall ? <Loader2 size={15} className="animate-spin" /> : <Phone size={15} />}
          </button>

          <button
            type="button"
            disabled={startingCall}
            onClick={() => handleStartOrJoinCall("video", true)}
            title="Panggilan Video & Share Screen"
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 hover:text-[#1E40AF] text-slate-600 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Video size={15} />
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              setSearchQuery("");
              setActiveMatchIdx(0);
            }}
            title="Cari pesan di obrolan ini"
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              searchOpen
                ? "bg-[#1E40AF]/10 border-[#1E40AF]/40 text-[#1E40AF]"
                : "border-slate-200 bg-white hover:bg-[#F5F8FF] text-slate-600"
            }`}
          >
            <Search size={15} />
          </button>

          <button
            type="button"
            onClick={() => {
              setInfoTab("media");
              setInfoDrawerOpen(true);
            }}
            title="Galeri Media & Anggota"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] text-xs font-bold text-[#0A192F] cursor-pointer"
          >
            <ImageIcon size={14} className="text-[#1E40AF]" />
            <span className="hidden lg:inline">Media ({mediaMessages.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSessionModalOpen(true)}
            title="Jadwalkan Sesi Belajar"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <CalendarPlus size={15} />
            <span className="hidden sm:inline">Jadwalkan</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setSafetyMenuOpen((prev) => !prev)}
              aria-label="Menu lainnya"
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FF] text-slate-600 cursor-pointer"
            >
              <MoreVertical size={16} />
            </button>

            {safetyMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-52 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setSafetyMenuOpen(false);
                    setInfoTab("members");
                    setInfoDrawerOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#0A192F] hover:bg-[#F5F8FF] flex items-center gap-2 cursor-pointer"
                >
                  <Users size={14} className="text-[#1E40AF]" />
                  <span>Anggota &amp; Media</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSafetyMenuOpen(false);
                    setReportModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-amber-800 hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
                >
                  <Flag size={14} />
                  <span>Laporkan Ruang / Pengguna</span>
                </button>
                {otherMembers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSafetyMenuOpen(false);
                      setBlockTargetId(String(otherMembers[0].user_id));
                      setBlockModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Ban size={14} />
                    <span>Blokir Pengguna</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>
      )}

      {/* Search in Chat Bar */}
      {searchOpen && !selectionMode && (
        <div className="px-3 sm:px-4 py-2 bg-[#F5F8FF] border-b border-blue-100 flex items-center gap-2 shrink-0">
          <Search size={14} className="text-[#1E40AF] shrink-0" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setActiveMatchIdx(0);
            }}
            placeholder="Cari kata kunci, link, atau tugas di chat ini..."
            className="flex-1 min-w-0 bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20"
          />
          {searchQuery.trim() && (
            <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
              {searchMatches.length === 0
                ? "0 hasil"
                : `${activeMatchIdx + 1}/${searchMatches.length}`}
            </span>
          )}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={searchMatches.length === 0}
              onClick={() => {
                const next = (activeMatchIdx - 1 + searchMatches.length) % searchMatches.length;
                setActiveMatchIdx(next);
                jumpToMessage(searchMatches[next]);
              }}
              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 disabled:opacity-40 cursor-pointer"
            >
              <ChevronUp size={13} />
            </button>
            <button
              type="button"
              disabled={searchMatches.length === 0}
              onClick={() => {
                const next = (activeMatchIdx + 1) % searchMatches.length;
                setActiveMatchIdx(next);
                jumpToMessage(searchMatches[next]);
              }}
              className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 disabled:opacity-40 cursor-pointer"
            >
              <ChevronDown size={13} />
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setSearchQuery("");
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Pinned Important Message Banner */}
      {pinnedMsg && (
        <div className="shrink-0 flex items-center justify-between gap-2 border-b border-blue-100 bg-[#F5F8FF] px-3 sm:px-4 lg:px-5 py-2">
          <button
            type="button"
            onClick={() => jumpToMessage(pinnedMsg.id)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
          >
            <Pin size={13} className="shrink-0 text-[#1E40AF]" />
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold text-[#1E40AF]">
                Pesan Disematkan · {pinnedMsg.author}
              </p>
              <p className="truncate text-xs text-slate-700">{pinnedMsg.text}</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => handleTogglePin(pinnedMsg.id, pinnedMsg.author, pinnedMsg.text)}
            aria-label="Lepas sematan pesan"
            className="rounded-lg p-1 text-slate-400 hover:bg-blue-100/70 hover:text-[#0A192F] cursor-pointer shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Floating Auto-Dismiss Toast (Zero Layout Shift) */}
      {feedbackBanner && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-full bg-[#0A192F]/90 text-white text-xs font-bold shadow-lg flex items-center gap-1.5 whitespace-nowrap">
          <Shield size={12} className="text-[#FFB800]" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {error && (
        <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-rose-700 text-xs font-semibold flex items-center justify-between gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle size={13} />
            {error}
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="p-0.5 rounded hover:bg-rose-100 cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Messages Feed */}
      <div
        ref={feedRef}
        onScroll={handleFeedScroll}
        className="relative flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 lg:px-6 py-4 space-y-1.5"
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-2.5 text-slate-500">
            <Loader2 size={22} className="animate-spin text-[#1E40AF]" />
            <span className="text-xs font-semibold">Memuat percakapan...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-14 text-slate-500 text-sm">
            Belum ada pesan di ruang ini. Mulai perkenalan singkat sekarang.
          </div>
        ) : (
          messages.map((msg, idx) => {
            const prevMsg = idx > 0 ? messages[idx - 1] : null;
            const showDateDivider =
              !prevMsg || getDateKey(prevMsg.created_at) !== getDateKey(msg.created_at);

            const dateDividerEl = showDateDivider ? (
              <div key={`date-${msg.id}`} className="py-2 flex justify-center">
                <span className="px-3 py-1 rounded-full bg-white border border-slate-200/80 text-[10px] font-bold text-slate-500 shadow-2xs">
                  {formatDateDivider(msg.created_at)}
                </span>
              </div>
            ) : null;

            if (msg.message_type === "system_agenda") {
              return (
                <React.Fragment key={String(msg.id)}>
                  {dateDividerEl}
                  <div className="py-1.5">
                    <IcebreakerCard
                      content={msg.content}
                      disabled={sending}
                      onSelectPrompt={(promptText) => sendTextMessage(promptText)}
                    />
                  </div>
                </React.Fragment>
              );
            }

            if (msg.message_type === "session_card") {
              const card = parseSessionCard(msg.content);
              if (card) {
                const isGmeet = card.meeting_type === "gmeet";
                const isLink =
                  card.meeting_location.startsWith("http://") ||
                  card.meeting_location.startsWith("https://");
                return (
                  <React.Fragment key={String(msg.id)}>
                    {dateDividerEl}
                    <div className="py-2 flex justify-center">
                      <div className="w-full max-w-md rounded-2xl bg-white border border-blue-200/90 shadow-sm overflow-hidden">
                        <div className="px-4 py-2.5 bg-[#F5F8FF] border-b border-blue-100 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E40AF]">
                            <Calendar size={14} />
                            <span>Jadwal Sesi Kolaborasi</span>
                          </span>
                          <Badge variant="gold" size="sm">
                            {card.duration_mins} Menit
                          </Badge>
                        </div>
                        <div className="p-4 space-y-2.5">
                          <h4 className="text-sm font-bold text-[#0A192F]">{card.title}</h4>
                          <div className="space-y-1.5 text-xs text-slate-600">
                            <div className="flex items-center gap-2">
                              <Clock size={13} className="text-[#1E40AF] shrink-0" />
                              <span className="font-semibold">
                                {formatSessionDate(card.scheduled_at)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {isGmeet ? (
                                <Video size={13} className="text-[#1E40AF] shrink-0" />
                              ) : (
                                <MapPin size={13} className="text-[#E5A93B] shrink-0" />
                              )}
                              <span className="truncate font-medium">{card.meeting_location}</span>
                            </div>
                          </div>
                          <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
                            <Link
                              href="/schedule"
                              className="text-xs font-bold text-[#1E40AF] hover:text-[#2563EB]"
                            >
                              Kelola di Schedule
                            </Link>
                            {isGmeet && isLink && (
                              <a
                                href={card.meeting_location}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold transition-colors"
                              >
                                <span>Buka Meet</span>
                                <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </React.Fragment>
                );
              }
            }

            const isMine = String(msg.sender_id) === String(user?.id);
            const prevSameSender =
              Boolean(prevMsg) &&
              !showDateDivider &&
              prevMsg?.message_type !== "system_agenda" &&
              prevMsg?.message_type !== "session_card" &&
              String(prevMsg?.sender_id) === String(msg.sender_id) &&
              Math.abs(
                new Date(msg.created_at).getTime() - new Date(prevMsg!.created_at).getTime()
              ) <= GROUP_WINDOW_MS;

            const resolvedImage =
              msg.message_type === "image"
                ? msg.image_url || buildPublicMediaUrl(msg.image_path, { width: 800, quality: 80 })
                : null;
            const filePayload =
              msg.message_type === "file" ? parseFileMessagePayload(msg.content || "") : null;
            const fileBadge = filePayload ? getFileBadgeStyle(filePayload.ext) : null;
            const resolvedFileUrl =
              msg.message_type === "file" ? msg.image_url || "" : "";
            const memberMatch = members.find(
              (m) => String(m.user_id) === String(msg.sender_id)
            );
            const senderAvatar =
              msg.sender_avatar_url ||
              memberMatch?.avatar_url ||
              memberMatch?.avatar_path ||
              (isMine ? user?.avatar_url || user?.avatar_path : null);
            const parsed = parseQuoteContent(msg.content || "");

            return (
              <React.Fragment key={String(msg.id)}>
                {dateDividerEl}
                <div
                  className={`group flex items-end gap-2 ${prevSameSender ? "mt-0.5" : "mt-2.5"} ${
                    isMine ? "justify-end" : "justify-start"
                  }`}
                >
                  {!isMine && (
                    <div className="w-7 shrink-0">
                      {!prevSameSender && (
                        <StudentAvatar
                          src={senderAvatar}
                          name={msg.sender_name || "Mahasiswa UNPAM"}
                          seed={msg.sender_id || msg.sender_name}
                          size="xs"
                          verified={Boolean(msg.sender_verified)}
                        />
                      )}
                    </div>
                  )}

                  <div
                    className={`flex flex-col max-w-[82%] sm:max-w-[70%] ${
                      isMine ? "items-end" : "items-start"
                    }`}
                  >
                    {!isMine && !prevSameSender && (
                      <div className="flex items-center gap-1.5 mb-1 ml-1">
                        <span className="text-[11px] font-bold text-[#0A192F]">
                          {msg.sender_name || "Mahasiswa UNPAM"}
                        </span>
                        <VerifiedBadge verified={Boolean(msg.sender_verified)} showLabel={false} />
                      </div>
                    )}

                    <div
                      className={`relative flex items-center gap-1.5 ${
                        isMine ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      <div
                        ref={(el) => {
                          msgRefs.current[String(msg.id)] = el;
                        }}
                        onClick={() => {
                          if (selectionMode) {
                            toggleSelectMessage(String(msg.id));
                          } else {
                            setActiveMsgId((prev) =>
                              prev === String(msg.id) ? null : String(msg.id)
                            );
                          }
                        }}
                        onTouchStart={() => {
                          if (selectionMode) return;
                          longPressTimerRef.current = setTimeout(() => {
                            enterSelectionMode(String(msg.id));
                          }, 450);
                        }}
                        onTouchEnd={() => {
                          if (longPressTimerRef.current) {
                            clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onTouchMove={() => {
                          if (longPressTimerRef.current) {
                            clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        className={`rounded-2xl px-3.5 py-2 shadow-[0_1px_4px_rgba(10,25,47,0.05)] cursor-pointer transition-all ${
                          isMine
                            ? "bg-[#1E40AF] text-white rounded-br-md"
                            : "bg-white text-[#0A192F] border border-slate-200/80 rounded-bl-md"
                        } ${
                          selectedIds.has(String(msg.id))
                            ? "ring-2 ring-[#FFB800] ring-offset-1"
                            : highlightedMsgId === String(msg.id)
                            ? "ring-2 ring-[#FFB800] ring-offset-2"
                            : searchQuery.trim() &&
                              (msg.content || "").toLowerCase().includes(searchQuery.trim().toLowerCase())
                            ? "ring-2 ring-sky-400/80"
                            : ""
                        }`}
                      >
                        {selectionMode && (
                          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold opacity-90">
                            <span
                              className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                                selectedIds.has(String(msg.id))
                                  ? "bg-[#FFB800] border-[#FFB800] text-[#0A192F]"
                                  : isMine
                                  ? "border-white/60"
                                  : "border-slate-400"
                              }`}
                            >
                              {selectedIds.has(String(msg.id)) && <Check size={9} strokeWidth={3} />}
                            </span>
                            <span>{selectedIds.has(String(msg.id)) ? "Dipilih" : "Pilih"}</span>
                          </div>
                        )}
                        {parsed.quoteAuthor && parsed.quoteText && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const target = messages.find(
                                (m) =>
                                  (m.content || "")
                                    .toLowerCase()
                                    .includes(parsed.quoteText!.toLowerCase().slice(0, 24))
                              );
                              if (target) jumpToMessage(String(target.id));
                            }}
                            className={`w-full text-left mb-1.5 px-2.5 py-1.5 rounded-lg border-l-2 text-[11px] cursor-pointer ${
                              isMine
                                ? "bg-white/12 border-[#FFB800] text-blue-100 hover:bg-white/20"
                                : "bg-[#F5F8FF] border-[#1E40AF] text-slate-600 hover:bg-blue-100/70"
                            }`}
                          >
                            <div className={`font-extrabold ${isMine ? "text-[#FFB800]" : "text-[#1E40AF]"}`}>
                              {parsed.quoteAuthor}
                            </div>
                            <div className="line-clamp-2">{parsed.quoteText}</div>
                          </button>
                        )}

                        {resolvedImage && (
                          <button
                            type="button"
                            onClick={() => {
                              setLightboxUrl(resolvedImage);
                              setLightboxCaption(parsed.body || "");
                            }}
                            className="group/img relative block mb-1.5 rounded-xl overflow-hidden border border-white/20 cursor-pointer"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={resolvedImage}
                              alt={parsed.body || "Lampiran chat UNPAM PRIDE"}
                              className="max-h-60 w-auto object-cover rounded-xl transition-transform group-hover/img:scale-[1.02]"
                            />
                            <span className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-[#0A192F]/70 text-white opacity-0 group-hover/img:opacity-100 transition-opacity">
                              <ZoomIn size={14} />
                            </span>
                          </button>
                        )}

                        {filePayload && fileBadge && resolvedFileUrl ? (
                          <div className="space-y-1.5 min-w-[210px] sm:min-w-[240px]">
                            <a
                              href={resolvedFileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={filePayload.filename}
                              onClick={(e) => e.stopPropagation()}
                              className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                                isMine
                                  ? "bg-white/12 hover:bg-white/20 border-white/20"
                                  : "bg-[#F5F8FF] hover:bg-blue-50 border-blue-100"
                              }`}
                            >
                              <div
                                className={`w-10 h-10 rounded-lg ${fileBadge.bg} ${fileBadge.text} flex items-center justify-center text-[10px] font-extrabold shrink-0`}
                              >
                                {fileBadge.label}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p
                                  className={`text-xs font-extrabold truncate ${
                                    isMine ? "text-white" : "text-[#0A192F]"
                                  }`}
                                >
                                  {filePayload.filename}
                                </p>
                                <p
                                  className={`text-[10px] font-semibold mt-0.5 ${
                                    isMine ? "text-blue-200" : "text-slate-500"
                                  }`}
                                >
                                  {fileBadge.label} &bull; {formatBytes(filePayload.size)}
                                </p>
                              </div>
                              <Download
                                size={15}
                                className={`shrink-0 ${
                                  isMine ? "text-[#FFB800]" : "text-[#1E40AF]"
                                }`}
                              />
                            </a>
                            {filePayload.caption && (
                              <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                                {renderRichMessageText(filePayload.caption, isMine)}
                              </p>
                            )}
                          </div>
                        ) : (
                          parsed.body && (
                            <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                              {renderRichMessageText(parsed.body, isMine)}
                            </p>
                          )
                        )}

                        <div
                          className={`mt-1 text-[10px] font-medium flex items-center justify-end gap-1 ${
                            isMine ? "text-blue-200" : "text-slate-400"
                          }`}
                        >
                          <span>{formatMessageTime(msg.created_at)}</span>
                          {isMine && (
                            <CheckCheck
                              size={12}
                              className="text-sky-200"
                              aria-label="Terkirim"
                            />
                          )}
                        </div>
                      </div>

                      {/* Quick Actions (Desktop Hover + Mobile Tap: Reply, Copy, Select, Delete Own) */}
                      {!selectionMode && (
                      <div
                        className={`flex items-center gap-0.5 transition-opacity shrink-0 ${
                          activeMsgId === String(msg.id)
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                        }`}
                      >
                        <button
                          type="button"
                          title="Pilih banyak pesan"
                          onClick={() => enterSelectionMode(String(msg.id))}
                          className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-[#1E40AF] hover:border-blue-200 cursor-pointer"
                        >
                          <CheckSquare size={12} />
                        </button>
                        <button
                          type="button"
                          title="Balas pesan"
                          onClick={() => {
                            setReplyTo({
                              id: String(msg.id),
                              author: isMine ? "Kamu" : msg.sender_name || "Mahasiswa",
                              text: parsed.body || (resolvedImage ? "[Lampiran gambar]" : ""),
                            });
                            setActiveMsgId(null);
                          }}
                          className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-[#1E40AF] hover:border-blue-200 cursor-pointer"
                        >
                          <CornerUpLeft size={12} />
                        </button>
                        <button
                          type="button"
                          title={
                            pinnedMsg?.id === String(msg.id)
                              ? "Lepas sematan"
                              : "Sematkan pesan"
                          }
                          onClick={() => {
                            handleTogglePin(
                              String(msg.id),
                              isMine ? "Kamu" : msg.sender_name || "Mahasiswa",
                              parsed.body || (resolvedImage ? "[Lampiran gambar]" : "[Lampiran]")
                            );
                            setActiveMsgId(null);
                          }}
                          className={`p-1.5 rounded-lg border cursor-pointer ${
                            pinnedMsg?.id === String(msg.id)
                              ? "bg-[#1E40AF] border-[#1E40AF] text-white"
                              : "bg-white border-slate-200 text-slate-500 hover:text-[#1E40AF] hover:border-blue-200"
                          }`}
                        >
                          <Pin size={12} />
                        </button>
                        {parsed.body && (
                          <button
                            type="button"
                            title="Salin teks"
                            onClick={() => handleCopyText(String(msg.id), parsed.body)}
                            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-[#1E40AF] hover:border-blue-200 cursor-pointer"
                          >
                            {copiedId === String(msg.id) ? (
                              <Check size={12} className="text-emerald-600" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        )}
                        {isMine && (
                          <button
                            type="button"
                            title="Hapus pesan"
                            onClick={() => {
                              setDeleteTargetMsg(msg);
                              setActiveMsgId(null);
                            }}
                            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                      )}
                    </div>
                  </div>

                  {isMine && (
                    <div className="w-7 shrink-0">
                      {!prevSameSender && (
                        <StudentAvatar
                          src={senderAvatar}
                          name={user?.full_name}
                          seed={user?.id}
                          size="xs"
                          verified={Boolean(user?.is_verified)}
                        />
                      )}
                    </div>
                  )}
                </div>
              </React.Fragment>
            );
          })
        )}

        {/* Failed Messages with Retry */}
        {failedMessages.map((fm) => (
          <div key={fm.id} className="flex justify-end pt-1">
            <div className="max-w-[78%] rounded-2xl rounded-br-md bg-rose-50 border border-rose-200 px-3.5 py-2 space-y-1">
              <p className="text-sm text-rose-900 whitespace-pre-wrap break-words">
                {parseQuoteContent(fm.content).body}
              </p>
              <div className="flex items-center justify-end gap-2 text-[10px] font-bold text-rose-700">
                <span>Gagal terkirim</span>
                <button
                  type="button"
                  onClick={() => sendTextMessage(fm.content, fm.id)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white cursor-pointer"
                >
                  <RotateCcw size={10} />
                  <span>Kirim Ulang</span>
                </button>
              </div>
            </div>
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* Pinned Typing Indicator Bar (outside scroll feed so never clipped) */}
      {typingNames.length > 0 && (
        <div className="px-4 py-1.5 bg-[#F5F8FF]/90 border-t border-blue-100/80 text-[11px] font-bold text-[#1E40AF] shrink-0 truncate">
          {typingNames.length === 1
            ? `${typingNames[0]} sedang mengetik...`
            : `${typingNames.slice(0, 2).join(", ")} sedang mengetik...`}
        </div>
      )}

      {/* Scroll to Bottom Button with N New Messages Badge */}
      {showScrollBottom && (
        <button
          type="button"
          onClick={() => {
            setShowScrollBottom(false);
            setUnreadNewCount(0);
            isNearBottomRef.current = true;
            scrollToBottom("smooth");
          }}
          aria-label="Ke pesan terbaru"
          className="absolute right-4 sm:right-6 bottom-24 z-20 inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-slate-200 shadow-lg text-[#1E40AF] hover:bg-[#F5F8FF] text-xs font-extrabold cursor-pointer"
        >
          {unreadNewCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#1E40AF] text-white text-[10px] leading-none">
              {unreadNewCount} baru
            </span>
          )}
          <ArrowDown size={15} />
        </button>
      )}

      {/* Mention @nama Autocomplete Popover */}
      {mentionCandidates.length > 0 && (
        <div className="px-3 sm:px-4 pb-1.5 bg-white border-t border-slate-100 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto py-1">
            {mentionCandidates.map((m) => (
              <button
                key={String(m.user_id)}
                type="button"
                onClick={() => insertMention(m)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5F8FF] hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#0A192F] whitespace-nowrap cursor-pointer"
              >
                <StudentAvatar
                  src={m.avatar_url || m.avatar_path}
                  name={m.full_name}
                  seed={m.user_id}
                  size="xs"
                />
                <span>@{m.full_name.split(" ")[0]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reply Quote Bar */}
      {replyTo && (
        <div className="px-4 py-2 bg-[#F5F8FF] border-t border-blue-100 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 border-l-2 border-[#1E40AF] pl-2.5">
            <p className="text-[11px] font-extrabold text-[#1E40AF]">
              Membalas {replyTo.author}
            </p>
            <p className="text-xs text-slate-600 truncate">{replyTo.text}</p>
          </div>
          <button
            type="button"
            onClick={() => setReplyTo(null)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Pending Document Preview Bar (WhatsApp-style) */}
      {pendingDoc && (() => {
        const ext = pendingDoc.name.includes(".")
          ? pendingDoc.name.split(".").pop()!.toLowerCase()
          : "file";
        const badge = getFileBadgeStyle(ext);
        return (
          <div className="px-4 lg:px-5 py-2.5 bg-white border-t border-blue-100 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-xl ${badge.bg} ${badge.text} flex items-center justify-center text-[10px] font-extrabold shrink-0`}
              >
                {badge.label}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0A192F] truncate">{pendingDoc.name}</p>
                <p className="text-[11px] text-slate-500">
                  {badge.label} &bull; {formatBytes(pendingDoc.size)} - Tambah keterangan opsional lalu kirim
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingDoc(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        );
      })()}

      {/* Compressing Image Indicator */}
      {compressingImage && (
        <div className="px-4 lg:px-5 py-2.5 bg-[#F5F8FF] border-t border-blue-100 flex items-center gap-2.5 text-xs font-bold text-[#1E40AF] shrink-0">
          <Loader2 size={14} className="animate-spin" />
          <span>Mengompres foto agar hemat storage &amp; cepat dikirim...</span>
        </div>
      )}

      {/* Pending Image Preview Bar */}
      {pendingFile && pendingPreviewUrl && !compressingImage && (
        <div className="px-4 lg:px-5 py-2.5 bg-white border-t border-blue-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pendingPreviewUrl}
              alt="Preview unggahan"
              className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0A192F] truncate">{pendingFile.name}</p>
              <p className="text-[11px] text-slate-500">
                {pendingOriginalSize && pendingOriginalSize > pendingFile.size
                  ? `${formatBytes(pendingOriginalSize)} -> ${formatBytes(pendingFile.size)} (auto-kompres)`
                  : `${formatBytes(pendingFile.size)}`}{" "}
                - Tambah keterangan opsional lalu kirim
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
              setPendingFile(null);
              setPendingPreviewUrl(null);
              setPendingOriginalSize(null);
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Multiline Composer (Enter to send, Shift+Enter newline, Ctrl+V image) */}
      <form
        onSubmit={handleComposerSubmit}
        className="px-3 sm:px-4 lg:px-5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200/80 flex items-end gap-2 shrink-0"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleSelectImageFile}
          className="hidden"
        />
        <input
          ref={docInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip,.rar"
          onChange={handleSelectDocFile}
          className="hidden"
        />

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setAttachMenuOpen((v) => !v)}
            disabled={uploadingImage}
            title="Lampirkan foto atau dokumen"
            className={`p-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
              attachMenuOpen
                ? "bg-[#1E40AF] text-white border-[#1E40AF]"
                : "border-slate-200 bg-[#F5F8FF] text-[#1E40AF] hover:bg-blue-100/70"
            }`}
          >
            <Paperclip size={18} />
          </button>

          {attachMenuOpen && (
            <div className="absolute bottom-13 left-0 z-30 w-60 p-2 rounded-2xl bg-white border border-slate-200 shadow-xl space-y-1">
              <button
                type="button"
                onClick={() => {
                  setAttachMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="w-full p-2.5 rounded-xl hover:bg-[#F5F8FF] flex items-center gap-3 text-left cursor-pointer transition-colors"
              >
                <div className="w-9 h-9 rounded-xl bg-sky-100 text-[#1E40AF] flex items-center justify-center shrink-0">
                  <ImageIcon size={17} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#0A192F]">Foto &amp; Gambar</div>
                  <div className="text-[10px] text-slate-500">JPG, PNG, WebP (maks 5 MB)</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAttachMenuOpen(false);
                  docInputRef.current?.click();
                }}
                className="w-full p-2.5 rounded-xl hover:bg-[#F5F8FF] flex items-center gap-3 text-left cursor-pointer transition-colors"
              >
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-[#92610A] flex items-center justify-center shrink-0">
                  <FileText size={17} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#0A192F]">Dokumen</div>
                  <div className="text-[10px] text-slate-500">PDF, Word, PPT, Excel, ZIP (15 MB)</div>
                </div>
              </button>
            </div>
          )}
        </div>

        <textarea
          ref={textareaRef}
          rows={1}
          value={inputText}
          onChange={(e) => handleComposerChange(e.target.value)}
          onKeyDown={handleTextareaKeyDown}
          onPaste={handlePaste}
          onFocus={() => {
            if (isNearBottomRef.current) {
              setTimeout(() => scrollToBottom("auto"), 120);
            }
          }}
          placeholder={
            pendingDoc
              ? "Tulis keterangan dokumen (opsional)..."
              : pendingFile
              ? "Tulis keterangan gambar (opsional)..."
              : "Tulis pesan... (Shift+Enter baris baru, @ mention)"
          }
          className="flex-1 resize-none max-h-[120px] px-3.5 py-2.5 rounded-xl bg-[#F5F8FF] border border-slate-200/90 text-base sm:text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF] leading-snug"
        />

        <button
          type="submit"
          disabled={sending || uploadingImage || compressingImage || (!inputText.trim() && !pendingFile && !pendingDoc)}
          className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer shrink-0"
        >
          {sending || uploadingImage || compressingImage ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Send size={15} />
          )}
          <span className="hidden sm:inline">Kirim</span>
        </button>
      </form>

      {/* Room Info Drawer Modal (Anggota + Galeri Media) */}
      <Modal
        open={infoDrawerOpen}
        onClose={() => setInfoDrawerOpen(false)}
        title={roomDisplayTitle}
        description={room.description || "Detail anggota dan galeri foto/catatan di ruang obrolan ini."}
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F5F8FF] border border-blue-100">
            <button
              type="button"
              onClick={() => setInfoTab("members")}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                infoTab === "members" ? "bg-[#1E40AF] text-white" : "text-slate-600"
              }`}
            >
              Anggota ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setInfoTab("media")}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                infoTab === "media" ? "bg-[#1E40AF] text-white" : "text-slate-600"
              }`}
            >
              Media ({mediaMessages.length})
            </button>
            <button
              type="button"
              onClick={() => setInfoTab("links")}
              className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                infoTab === "links" ? "bg-[#1E40AF] text-white" : "text-slate-600"
              }`}
            >
              Link ({linkItems.length})
            </button>
          </div>

          {infoTab === "members" ? (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {members.map((m) => (
                <div
                  key={String(m.user_id)}
                  className="p-2.5 rounded-xl bg-[#F5F8FF]/70 border border-slate-200/70 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <StudentAvatar
                      src={m.avatar_url || m.avatar_path}
                      name={m.full_name}
                      seed={m.user_id}
                      size="sm"
                      verified={Boolean(m.is_verified)}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-[#0A192F] truncate">
                          {m.full_name}
                        </span>
                        <VerifiedBadge verified={Boolean(m.is_verified)} showLabel={false} />
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {[m.faculty_code, m.major_name, m.campus].filter(Boolean).join(" - ") ||
                          "Mahasiswa UNPAM"}
                      </p>
                    </div>
                  </div>
                  <Badge variant={m.member_role === "owner" ? "gold" : "sky"} size="sm">
                    {m.role_label || (m.member_role === "owner" ? "Host" : "Anggota")}
                  </Badge>
                </div>
              ))}
            </div>
          ) : infoTab === "links" ? (
            linkItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Belum ada tautan (Google Drive, Zoom, GitHub, Figma, dll) di ruang ini.
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {linkItems.map((item) => (
                  <a
                    key={`${item.messageId}-${item.url}`}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-3 rounded-xl bg-[#F5F8FF]/80 hover:bg-blue-50 border border-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E40AF]">
                        <Globe size={13} />
                        {item.domainLabel}
                      </span>
                      <ExternalLink size={12} className="text-slate-400 shrink-0" />
                    </div>
                    <p className="text-[11px] text-slate-600 truncate mt-1">{item.url}</p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Dibagikan oleh {item.senderName} &bull; {formatMessageTime(item.createdAt)}
                    </p>
                  </a>
                ))}
              </div>
            )
          ) : mediaMessages.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Belum ada foto catatan atau soal yang dibagikan di ruang ini.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 max-h-80 overflow-y-auto pr-1">
              {mediaMessages.map((media) => (
                <button
                  key={media.id}
                  type="button"
                  onClick={() => {
                    setInfoDrawerOpen(false);
                    setLightboxUrl(media.url);
                    setLightboxCaption(media.caption);
                  }}
                  className="group relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={media.url}
                    alt={media.caption || "Foto catatan"}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Session Scheduler Modal */}
      <SessionModal
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        roomId={room.id}
        roomTitle={roomDisplayTitle}
        onCreated={() => {
          setFeedbackBanner("Sesi berhasil dijadwalkan dan dibagikan ke ruang chat.");
          onRoomUpdated?.();
        }}
      />

      {/* Image Lightbox Modal */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#0A192F]/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="self-end flex items-center gap-2">
              <a
                href={lightboxUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
              >
                <Download size={16} />
                <span>Unduh</span>
              </a>
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                aria-label="Tutup pratinjau gambar"
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl}
              alt={lightboxCaption || "Pratinjau gambar"}
              className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-2xl border border-white/15"
            />
            {lightboxCaption && (
              <p className="text-sm text-white/90 font-medium text-center max-w-xl">
                {lightboxCaption}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Report Modal */}
      <Modal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        title="Laporkan Pengguna atau Ruang"
        description="Laporan akan ditinjau secara rahasia oleh tim moderasi Mitra UNPAM PRIDE."
        size="sm"
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          {otherMembers.length > 1 && (
            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Target Pengguna (Opsional)
              </label>
              <select
                value={reportTargetId}
                onChange={(e) => setReportTargetId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200 text-xs font-medium text-[#0A192F]"
              >
                <option value="">Seluruh Ruang Ini</option>
                {otherMembers.map((m) => (
                  <option key={String(m.user_id)} value={String(m.user_id)}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
              Alasan Pelaporan
            </label>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Jelaskan perilaku tidak pantas, spam, atau pelanggaran privasi..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F8FF] border border-slate-200 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20"
              required
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={safetySubmitting || !reportReason.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {safetySubmitting && <Loader2 size={13} className="animate-spin" />}
              <span>Kirim Laporan</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Bulk Delete Confirmation Modal */}
      <Modal
        open={bulkDeleteOpen}
        onClose={() => !bulkDeleting && setBulkDeleteOpen(false)}
        title={`Hapus ${selectedMessages.length} Pesan?`}
        description="Semua pesan terpilih akan dihapus permanen untuk seluruh anggota di ruang ini."
        size="sm"
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={bulkDeleting}
            onClick={() => setBulkDeleteOpen(false)}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={bulkDeleting}
            onClick={handleConfirmBulkDelete}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            {bulkDeleting ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Trash2 size={13} />
            )}
            <span>Hapus Semua</span>
          </button>
        </div>
      </Modal>

      {/* Delete Message Confirmation Modal */}
      <Modal
        open={Boolean(deleteTargetMsg)}
        onClose={() => !deletingMsg && setDeleteTargetMsg(null)}
        title="Hapus Pesan?"
        description="Pesan ini akan dihapus permanen untuk semua anggota di ruang chat."
        size="sm"
      >
        <div className="space-y-4">
          {deleteTargetMsg && (
            <div className="p-3 rounded-xl bg-[#F5F8FF] border border-slate-200/80 text-xs text-slate-600 line-clamp-3">
              {deleteTargetMsg.message_type === "image"
                ? deleteTargetMsg.content
                  ? `Gambar: ${deleteTargetMsg.content}`
                  : "Lampiran gambar"
                : parseQuoteContent(deleteTargetMsg.content || "").body}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={deletingMsg}
              onClick={() => setDeleteTargetMsg(null)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={deletingMsg}
              onClick={handleConfirmDeleteMessage}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {deletingMsg ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Trash2 size={13} />
              )}
              <span>Hapus Pesan</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Block Modal */}
      <Modal
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="Blokir Pengguna"
        description="Pengguna yang diblokir tidak dapat mengirim pesan pribadi dan akan disembunyikan dari rekomendasi matchmaking."
        size="sm"
      >
        <div className="space-y-4">
          {otherMembers.length > 1 && (
            <div>
              <label className="block text-xs font-bold text-[#0A192F] mb-1.5">
                Pilih Pengguna untuk Diblokir
              </label>
              <select
                value={blockTargetId}
                onChange={(e) => setBlockTargetId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F5F8FF] border border-slate-200 text-xs font-medium text-[#0A192F]"
              >
                {otherMembers.map((m) => (
                  <option key={String(m.user_id)} value={String(m.user_id)}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <p className="text-xs text-slate-600 leading-relaxed">
            Kamu bisa membuka blokir kapan saja melalui halaman Profil &amp; Verifikasi.
          </p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBlockModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={safetySubmitting}
              onClick={handleConfirmBlock}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {safetySubmitting && <Loader2 size={13} className="animate-spin" />}
              <span>Ya, Blokir Pengguna</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Incoming / Active Room Call Banner */}
      {incomingCall && !activeCall && (
        <div className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-emerald-400/40 bg-[#0A192F] px-4 py-3 text-white shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
              {incomingCall.callType === "video" ? <Video size={16} /> : <Phone size={16} />}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold">{incomingCall.callerName}</p>
              <p className="text-[11px] text-emerald-300">
                {incomingCall.callType === "video" ? "Video Call" : "Voice Call"} sedang berlangsung
                {incomingCall.participantCount ? ` (${incomingCall.participantCount} di dalam)` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIncomingCall(null)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Abaikan
            </button>
            <button
              type="button"
              onClick={() => handleStartOrJoinCall(incomingCall.callType, false)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-xs font-extrabold text-white cursor-pointer"
            >
              Gabung
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen LiveKit Call Overlay */}
      {activeCall && <CallOverlay session={activeCall} onClose={handleCloseCall} />}
    </section>
  );
}
