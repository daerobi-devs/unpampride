export interface AvatarOption {
  id: string;
  path: string;
  label: string;
  group: "unpam" | "crayon";
}

export const AVATAR_CATALOG: AvatarOption[] = [
  // 8 Custom UNPAM Special Avatars (Hijab & Kampus Lokal)
  { id: "unpam-01", path: "/avatars/unpam-01.png", label: "Hijab Royal Blue", group: "unpam" },
  { id: "unpam-02", path: "/avatars/unpam-02.png", label: "Hijab Sage Kacamata", group: "unpam" },
  { id: "unpam-03", path: "/avatars/unpam-03.png", label: "Hijab Dusty Pink", group: "unpam" },
  { id: "unpam-04", path: "/avatars/unpam-04.png", label: "Hijab Cream Headphone", group: "unpam" },
  { id: "unpam-05", path: "/avatars/unpam-05.png", label: "Varsity UNPAM", group: "unpam" },
  { id: "unpam-06", path: "/avatars/unpam-06.png", label: "Hoodie Olive Kacamata", group: "unpam" },
  { id: "unpam-07", path: "/avatars/unpam-07.png", label: "Topi Navy Santai", group: "unpam" },
  { id: "unpam-08", path: "/avatars/unpam-08.png", label: "Jaket Denim Kampus", group: "unpam" },

  // 36 Koleksi Crayon Pastel
  ...Array.from({ length: 36 }, (_, idx) => {
    const num = String(idx + 1).padStart(2, "0");
    return {
      id: `char-${num}`,
      path: `/avatars/char-${num}.png`,
      label: `Karakter ${num}`,
      group: "crayon" as const,
    };
  }),
];

/** Deterministically pick a character avatar when user has not set one yet. */
export function getFallbackAvatar(seed?: string | null): string {
  const raw = (seed || "unpampride").trim();
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  }
  const index = hash % AVATAR_CATALOG.length;
  return AVATAR_CATALOG[index].path;
}
