"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PhoneOff,
  Users,
  Video,
  VideoOff,
} from "lucide-react";
import {
  Room,
  RoomEvent,
  Track,
  type LocalParticipant,
  type Participant,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client";
import { StudentAvatar } from "@/components/ui/StudentAvatar";

export interface CallSessionInfo {
  token: string;
  url: string;
  roomTitle: string;
  callType: "audio" | "video";
}

interface CallOverlayProps {
  session: CallSessionInfo;
  onClose: () => void;
}

interface TileState {
  identity: string;
  name: string;
  avatar?: string;
  isLocal: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  videoTrack: Track | null;
  screenTrack: Track | null;
}

function parseAvatarFromMeta(meta?: string): string | undefined {
  if (!meta) return undefined;
  try {
    const parsed = JSON.parse(meta);
    return typeof parsed?.avatar === "string" && parsed.avatar ? parsed.avatar : undefined;
  } catch {
    return undefined;
  }
}

function VideoElement({ track, mirror = false }: { track: Track; mirror?: boolean }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={mirror}
      className={`h-full w-full object-cover ${mirror ? "-scale-x-100" : ""}`}
    />
  );
}

function AudioSink({ track }: { track: RemoteTrack }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);
  return <audio ref={ref} autoPlay playsInline />;
}

export function CallOverlay({ session, onClose }: CallOverlayProps) {
  const roomRef = useRef<Room | null>(null);
  const [status, setStatus] = useState<"connecting" | "connected" | "error">("connecting");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(session.callType === "video");
  const [screenEnabled, setScreenEnabled] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [tiles, setTiles] = useState<TileState[]>([]);
  const [remoteAudioTracks, setRemoteAudioTracks] = useState<RemoteTrack[]>([]);

  const syncParticipants = useCallback((room: Room) => {
    const buildTile = (p: Participant, isLocal: boolean): TileState => {
      const camPub = p.getTrackPublication(Track.Source.Camera);
      const screenPub = p.getTrackPublication(Track.Source.ScreenShare);
      const micPub = p.getTrackPublication(Track.Source.Microphone);

      return {
        identity: p.identity,
        name: p.name || (isLocal ? "Kamu" : "Mahasiswa"),
        avatar: parseAvatarFromMeta(p.metadata),
        isLocal,
        isSpeaking: p.isSpeaking,
        isMuted: !micPub || micPub.isMuted,
        videoTrack:
          camPub && !camPub.isMuted && camPub.track ? (camPub.track as Track) : null,
        screenTrack:
          screenPub && !screenPub.isMuted && screenPub.track
            ? (screenPub.track as Track)
            : null,
      };
    };

    const nextTiles: TileState[] = [buildTile(room.localParticipant as LocalParticipant, true)];
    const audios: RemoteTrack[] = [];

    room.remoteParticipants.forEach((rp: RemoteParticipant) => {
      nextTiles.push(buildTile(rp, false));
      rp.audioTrackPublications.forEach((pub: RemoteTrackPublication) => {
        if (pub.isSubscribed && pub.track) {
          audios.push(pub.track);
        }
      });
    });

    setTiles(nextTiles);
    setRemoteAudioTracks(audios);
  }, []);

  useEffect(() => {
    let mounted = true;
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    });
    roomRef.current = room;

    const refresh = () => {
      if (mounted) syncParticipants(room);
    };

    room
      .on(RoomEvent.ParticipantConnected, refresh)
      .on(RoomEvent.ParticipantDisconnected, refresh)
      .on(RoomEvent.TrackSubscribed, refresh)
      .on(RoomEvent.TrackUnsubscribed, refresh)
      .on(RoomEvent.TrackMuted, refresh)
      .on(RoomEvent.TrackUnmuted, refresh)
      .on(RoomEvent.LocalTrackPublished, refresh)
      .on(RoomEvent.LocalTrackUnpublished, refresh)
      .on(RoomEvent.ActiveSpeakersChanged, refresh)
      .on(RoomEvent.Disconnected, () => {
        if (mounted) onClose();
      });

    (async () => {
      try {
        await room.connect(session.url, session.token);
        if (!mounted) {
          await room.disconnect();
          return;
        }
        await room.localParticipant.setMicrophoneEnabled(true);
        if (session.callType === "video") {
          await room.localParticipant.setCameraEnabled(true);
        }
        if (mounted) {
          setStatus("connected");
          syncParticipants(room);
        }
      } catch (err) {
        if (!mounted) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Gagal menyambungkan panggilan. Pastikan izin mikrofon/kamera aktif.";
        setErrorMsg(msg);
        setStatus("error");
      }
    })();

    return () => {
      mounted = false;
      room.disconnect().catch(() => {});
      roomRef.current = null;
    };
  }, [session.url, session.token, session.callType, syncParticipants, onClose]);

  useEffect(() => {
    if (status !== "connected") return;
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [status]);

  const toggleMic = async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !micEnabled;
    await room.localParticipant.setMicrophoneEnabled(next);
    setMicEnabled(next);
    syncParticipants(room);
  };

  const toggleCam = async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !camEnabled;
    await room.localParticipant.setCameraEnabled(next);
    setCamEnabled(next);
    syncParticipants(room);
  };

  const toggleScreen = async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !screenEnabled;
    try {
      await room.localParticipant.setScreenShareEnabled(next);
      setScreenEnabled(next);
      syncParticipants(room);
    } catch {
      // User canceled screen share picker
    }
  };

  const handleHangup = async () => {
    const room = roomRef.current;
    if (room) {
      await room.disconnect().catch(() => {});
    }
    onClose();
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const activeScreenTile = tiles.find((t) => t.screenTrack);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0A192F] text-white">
      {/* Hidden audio sinks for remote participants */}
      {remoteAudioTracks.map((track) => (
        <AudioSink key={track.sid || Math.random().toString()} track={track} />
      ))}

      {/* Top Bar (respects iOS PWA notch / Dynamic Island safe area) */}
      <header className="flex items-center justify-between border-b border-white/10 bg-[#0A192F]/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-extrabold sm:text-base">{session.roomTitle}</h2>
          <div className="mt-0.5 flex items-center gap-2 text-xs text-blue-200/80">
            <span>
              {status === "connecting"
                ? "Menyambungkan..."
                : status === "error"
                ? "Gagal terhubung"
                : formatTimer(elapsedSec)}
            </span>
            <span>&bull;</span>
            <span className="inline-flex items-center gap-1">
              <Users size={12} />
              {tiles.length} peserta
            </span>
          </div>
        </div>

        <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-blue-100">
          {session.callType === "video" ? "Video Call" : "Voice Call"}
        </span>
      </header>

      {/* Main Stage */}
      <main className="relative flex flex-1 flex-col items-center justify-center overflow-y-auto p-4 sm:p-6">
        {status === "connecting" ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <Loader2 size={32} className="animate-spin text-[#FFB800]" />
            <p className="text-sm font-bold text-blue-100">
              Menyiapkan ruang panggilan aman...
            </p>
          </div>
        ) : status === "error" ? (
          <div className="max-w-md rounded-2xl border border-rose-400/30 bg-rose-500/15 p-5 text-center space-y-3">
            <AlertCircle size={28} className="mx-auto text-rose-300" />
            <p className="text-sm font-bold text-white">Panggilan tidak dapat tersambung</p>
            <p className="text-xs text-rose-100/90 leading-relaxed">{errorMsg}</p>
            <button
              type="button"
              onClick={handleHangup}
              className="px-4 py-2 rounded-xl bg-white text-[#0A192F] text-xs font-bold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        ) : (
          <div className="w-full max-w-5xl space-y-4">
            {/* Active Screen Share Showcase */}
            {activeScreenTile?.screenTrack && (
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl">
                <VideoElement track={activeScreenTile.screenTrack} />
                <span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-3 py-1 text-xs font-bold text-white">
                  Layar {activeScreenTile.name}
                </span>
              </div>
            )}

            {/* Participant Grid */}
            <div
              className={`grid gap-3 sm:gap-4 ${
                tiles.length <= 1
                  ? "mx-auto max-w-md grid-cols-1"
                  : tiles.length === 2
                  ? "grid-cols-1 sm:grid-cols-2"
                  : "grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {tiles.map((tile) => (
                <div
                  key={tile.identity}
                  className={`relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl border transition-all ${
                    tile.isSpeaking
                      ? "border-[#FFB800] ring-2 ring-[#FFB800]/50 bg-[#112645]"
                      : "border-white/12 bg-[#112240]"
                  }`}
                >
                  {tile.videoTrack ? (
                    <VideoElement track={tile.videoTrack} mirror={tile.isLocal} />
                  ) : (
                    <div className="flex flex-col items-center gap-2.5 p-4 text-center">
                      <StudentAvatar
                        src={tile.avatar}
                        name={tile.name}
                        seed={tile.identity}
                        size="lg"
                      />
                      <span className="text-xs font-bold text-blue-100">
                        {tile.isLocal ? `${tile.name} (Kamu)` : tile.name}
                      </span>
                    </div>
                  )}

                  {/* Bottom Name & Mic Pill */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                    <span className="truncate rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                      {tile.isLocal ? "Kamu" : tile.name}
                    </span>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full ${
                        tile.isMuted ? "bg-rose-500/85 text-white" : "bg-emerald-500/85 text-white"
                      }`}
                    >
                      {tile.isMuted ? <MicOff size={12} /> : <Mic size={12} />}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Controls */}
      <footer className="border-t border-white/10 bg-[#0A192F]/95 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-md items-center justify-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={toggleMic}
            disabled={status !== "connected"}
            title={micEnabled ? "Bisukan mikrofon" : "Nyalakan mikrofon"}
            className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors cursor-pointer disabled:opacity-40 ${
              micEnabled
                ? "bg-white/15 hover:bg-white/25 text-white"
                : "bg-rose-600 hover:bg-rose-700 text-white"
            }`}
          >
            {micEnabled ? <Mic size={20} /> : <MicOff size={20} />}
          </button>

          <button
            type="button"
            onClick={toggleCam}
            disabled={status !== "connected"}
            title={camEnabled ? "Matikan kamera" : "Nyalakan kamera"}
            className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors cursor-pointer disabled:opacity-40 ${
              camEnabled
                ? "bg-white/15 hover:bg-white/25 text-white"
                : "bg-white/10 hover:bg-white/20 text-slate-300"
            }`}
          >
            {camEnabled ? <Video size={20} /> : <VideoOff size={20} />}
          </button>

          <button
            type="button"
            onClick={toggleScreen}
            disabled={status !== "connected"}
            title={screenEnabled ? "Hentikan berbagi layar" : "Bagikan layar"}
            className={`hidden sm:flex h-12 w-12 items-center justify-center rounded-full transition-colors cursor-pointer disabled:opacity-40 ${
              screenEnabled
                ? "bg-[#FFB800] text-[#0A192F]"
                : "bg-white/15 hover:bg-white/25 text-white"
            }`}
          >
            {screenEnabled ? <MonitorOff size={20} /> : <Monitor size={20} />}
          </button>

          <button
            type="button"
            onClick={handleHangup}
            title="Tutup panggilan"
            className="flex h-12 px-6 items-center justify-center gap-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-lg shadow-rose-900/40 transition-colors cursor-pointer"
          >
            <PhoneOff size={18} />
            <span>Tutup</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
