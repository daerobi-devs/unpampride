import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "UNPAM PRIDE — Peer-Learning, Project Hub & Campus Connect",
  description:
    "Platform kolaborasi akademik gratis untuk seluruh mahasiswa Universitas Pamulang lintas 10 fakultas dan 25+ program studi.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${inter.variable}`}>
      <body className="min-h-screen bg-[#F5F8FF] text-[#0A192F] font-sans antialiased selection:bg-[#1E40AF]/15 selection:text-[#1E40AF]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
