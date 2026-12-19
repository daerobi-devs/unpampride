import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "UNPAM PRIDE",
    short_name: "UNPAM PRIDE",
    description:
      "Platform kolaborasi akademik, Study Pods, Project Hub, dan Campus Connect untuk seluruh mahasiswa Universitas Pamulang.",
    start_url: "/discover",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F5F8FF",
    theme_color: "#1E40AF",
    lang: "id",
    categories: ["education", "social", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Chat & Messages",
        short_name: "Chat",
        url: "/messages",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Discover Match",
        short_name: "Discover",
        url: "/discover",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Study Pods",
        short_name: "Pods",
        url: "/pods",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
