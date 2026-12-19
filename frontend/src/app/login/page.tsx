"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  Shield,
  User,
  Users,
} from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { UnpamPrideLogo } from "@/components/brand/UnpamPrideLogo";
import { PrideMascot } from "@/components/brand/PrideMascot";
import { Badge } from "@/components/ui/Badge";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

type AuthTab = "login" | "register";

const DEMO_STUDENT_CANDIDATES = [
  "rafi.pratama@student.unpampride.id",
  "siti.rahma@student.unpampride.id",
  "dimas.pratama@unpampride.id",
];

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, user, loading: authLoading, setSession } = useAuth();

  const [tab, setTab] = useState<AuthTab>("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState<"student" | "admin" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && isAuthenticated && user) {
      if (user.role === "mitra_admin") {
        router.replace("/admin");
      } else if (!user.major_id || !user.campus) {
        router.replace("/onboarding");
      } else {
        router.replace("/discover");
      }
    }
  }, [authLoading, isAuthenticated, user, router]);

  const finishAuth = (auth: Awaited<ReturnType<typeof api.login>>) => {
    setSession(auth);
    if (auth.user.role === "mitra_admin") {
      router.push("/admin");
    } else if (auth.needs_onboarding || !auth.user.major_id || !auth.user.campus) {
      router.push("/onboarding");
    } else {
      router.push("/discover");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (tab === "register") {
        if (fullName.trim().length < 2) {
          setError("Nama lengkap minimal 2 karakter.");
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          setError("Kata sandi minimal 6 karakter.");
          setSubmitting(false);
          return;
        }
        const auth = await api.register({
          full_name: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
        finishAuth(auth);
      } else {
        const auth = await api.login({
          email: email.trim().toLowerCase(),
          password,
        });
        finishAuth(auth);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else {
        setError("Tidak dapat terhubung ke server UNPAM PRIDE. Pastikan backend aktif.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleIdToken = useCallback(
    async (idToken: string) => {
      setError(null);
      setDemoLoading("google");
      try {
        const auth = await api.googleLogin({ id_token: idToken });
        finishAuth(auth);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.detail
            : "Gagal memverifikasi akun Google. Pastikan backend aktif."
        );
      } finally {
        setDemoLoading(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleGoogleLogin = async () => {
    setError(null);
    setDemoLoading("google");
    try {
      const targetEmail =
        email.trim() && email.includes("@")
          ? email.trim().toLowerCase()
          : "mahasiswa.google@unpampride.id";
      const targetName =
        fullName.trim().length >= 2 ? fullName.trim() : "Mahasiswa UNPAM Google";

      const auth = await api.googleLogin({
        email: targetEmail,
        full_name: targetName,
        google_id: `google_${targetEmail.replace(/[^a-z0-9]/g, "_")}`,
      });
      finishAuth(auth);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : "Gagal masuk dengan Google. Pastikan server backend berjalan."
      );
    } finally {
      setDemoLoading(null);
    }
  };

  const handleDemoStudent = async () => {
    setError(null);
    setDemoLoading("student");
    try {
      for (const candidateEmail of DEMO_STUDENT_CANDIDATES) {
        try {
          const auth = await api.login({
            email: candidateEmail,
            password: "Unpam123!",
          });
          finishAuth(auth);
          return;
        } catch {
          // Try next seeded student email
        }
      }

      // Fallback via Google demo upsert if seeded email differs
      const auth = await api.googleLogin({
        email: "demo.mahasiswa@unpampride.id",
        full_name: "Raka Pratama",
        google_id: "demo_unpam_student_001",
      });
      finishAuth(auth);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : "Gagal masuk ke akun demo mahasiswa. Pastikan backend aktif."
      );
    } finally {
      setDemoLoading(null);
    }
  };

  const handleDemoAdmin = async () => {
    setError(null);
    setDemoLoading("admin");
    try {
      const auth = await api.login({
        email: "admin@unpampride.id",
        password: "AdminUnpam123!",
      });
      finishAuth(auth);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : "Gagal masuk ke akun demo Admin Mitra. Pastikan seed database sudah dijalankan."
      );
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8FF] flex flex-col lg:flex-row">
      {/* Left Brand & Mascot Showcase Panel (Desktop only — keeps mobile login instant & clean) */}
      <div className="relative hidden lg:flex lg:w-[46%] xl:w-[48%] bg-[#1E40AF] text-white p-12 flex-col justify-between overflow-hidden">
        {/* Subtle Decorative Geometry */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/8"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 w-72 h-72 rounded-full bg-[#FFB800]/15"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" aria-label="Kembali ke beranda UNPAM PRIDE">
            <UnpamPrideLogo variant="sidebar" size="md" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-100 hover:text-white bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-full transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Beranda</span>
          </Link>
        </div>

        <div className="relative z-10 my-8 lg:my-0 flex flex-col items-center lg:items-start text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-xs font-semibold text-blue-50 mb-5">
            <CheckCircle2 size={14} className="text-[#FFB800]" />
            <span>100% Gratis untuk Mahasiswa Universitas Pamulang</span>
          </div>

          <h1 className="text-2xl sm:text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight">
            Belajar bareng, bentuk tim lomba, dan perluas relasi lintas 10 fakultas.
          </h1>
          <p className="mt-3 text-sm sm:text-base text-blue-100/90 max-w-md leading-relaxed">
            Cocokkan topik kuliah, skill proyek, dan jadwal luang Reguler A, B, maupun C dalam
            satu platform rapi buat belajar bareng dan bikin proyek.
          </p>

          <div className="mt-8 w-full flex flex-col sm:flex-row items-center gap-6 bg-white/10 border border-white/15 rounded-2xl p-5 backdrop-blur-xs">
            <PrideMascot size="md" mood="wave" className="shrink-0" />
            <div className="space-y-2.5 text-left">
              <div className="flex items-start gap-2.5">
                <BookOpen size={16} className="text-[#FFB800] shrink-0 mt-0.5" />
                <p className="text-xs text-blue-50 leading-relaxed">
                  <strong className="text-white">Study Match &amp; Pods:</strong> Rekomendasi partner
                  sesuai minat &amp; slot waktu luang.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <Briefcase size={16} className="text-[#FFB800] shrink-0 mt-0.5" />
                <p className="text-xs text-blue-50 leading-relaxed">
                  <strong className="text-white">Project & Lomba Hub:</strong> Bentuk tim
                  multi-role lintas prodi untuk PKM, KP, dan kompetisi.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <Users size={16} className="text-[#FFB800] shrink-0 mt-0.5" />
                <p className="text-xs text-blue-50 leading-relaxed">
                  <strong className="text-white">4 Kampus UNPAM:</strong> Pusat, Viktor, Witana
                  Harja, Serang, hingga kolaborasi Online.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-blue-200/80 flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-white/12">
          <span>UNPAM PRIDE — Peer-Learning & Campus Connect</span>
          <span>10 Fakultas · 25+ Program Studi</span>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-start lg:justify-center p-4 sm:p-8 lg:p-14">
        {/* Compact Mobile Top Header (zero giant blue wall pushing form down) */}
        <div className="flex lg:hidden w-full max-w-md items-center justify-between py-2 mb-3">
          <Link href="/" aria-label="Kembali ke beranda UNPAM PRIDE">
            <UnpamPrideLogo variant="light" size="sm" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A192F] hover:text-[#1E40AF] bg-white border border-slate-200 px-3 py-1.5 rounded-full shadow-2xs transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Beranda</span>
          </Link>
        </div>

        <div className="w-full max-w-md space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_12px_40px_rgba(10,25,47,0.06)] p-5 sm:p-8">
            {/* Header & Tabs */}
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold text-[#0A192F] tracking-tight">
                {tab === "login" ? "Masuk ke UNPAM PRIDE" : "Buat Akun Mahasiswa"}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {tab === "login"
                  ? "Lanjutkan diskusi, jadwal sesi belajar, dan proyek tim kamu."
                  : "Daftar dalam hitungan detik dan lengkapi profil akademikmu."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F5F8FF] border border-slate-200/80 mb-6">
              <button
                type="button"
                onClick={() => {
                  setTab("login");
                  setError(null);
                }}
                className={`py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                  tab === "login"
                    ? "bg-white text-[#1E40AF] shadow-xs"
                    : "text-slate-500 hover:text-[#0A192F]"
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("register");
                  setError(null);
                }}
                className={`py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                  tab === "register"
                    ? "bg-white text-[#1E40AF] shadow-xs"
                    : "text-slate-500 hover:text-[#0A192F]"
                }`}
              >
                Daftar Baru
              </button>
            </div>

            {/* Google Primary Login (Official GIS with real id_token verification) */}
            <GoogleSignInButton
              onIdToken={handleGoogleIdToken}
              onError={(msg) => setError(msg)}
              onFallbackClick={handleGoogleLogin}
              loading={demoLoading === "google"}
              disabled={submitting || (demoLoading !== null && demoLoading !== "google")}
            />

            <div className="relative my-5 flex items-center">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-3 text-xs font-semibold text-slate-400">
                atau dengan email
              </span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === "register" && (
                <div>
                  <label
                    htmlFor="fullName"
                    className="block text-xs font-bold text-[#0A192F] mb-1.5"
                  >
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <User
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="fullName"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Contoh: Ahmad Fauzi"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="email" className="block text-xs font-bold text-[#0A192F] mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@unpampride.id"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-bold text-[#0A192F] mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={tab === "register" ? "Minimal 6 karakter" : "Masukkan kata sandi"}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F5F8FF]/50 text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20 focus:border-[#1E40AF]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || demoLoading !== null}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#1E40AF] hover:bg-[#2563EB] text-white text-sm font-bold shadow-[0_6px_18px_rgba(30,64,175,0.25)] transition-all cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <>
                    <span>{tab === "login" ? "Masuk Sekarang" : "Daftar & Lanjutkan"}</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* One-Click Demo Helpers */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0A192F] uppercase tracking-wider">
                Akses Cepat Demo
              </span>
              <Badge variant="gold" size="sm">
                1-Klik
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Ingin langsung mencoba fitur matchmaking, study pod, chat, atau dashboard mitra?
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting || demoLoading !== null}
                onClick={handleDemoStudent}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F5F8FF] hover:bg-blue-50 border border-blue-200/90 text-xs font-bold text-[#1E40AF] transition-colors cursor-pointer disabled:opacity-60"
              >
                {demoLoading === "student" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <User size={15} />
                )}
                <span>Coba Akun Demo Mahasiswa</span>
              </button>

              <button
                type="button"
                disabled={submitting || demoLoading !== null}
                onClick={handleDemoAdmin}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50/70 hover:bg-amber-50 border border-[#FFB800]/50 text-xs font-bold text-[#8A5A00] transition-colors cursor-pointer disabled:opacity-60"
              >
                {demoLoading === "admin" ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Shield size={15} />
                )}
                <span>Coba Akun Demo Admin Mitra</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
