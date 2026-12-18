export type AvatarGender = "female" | "male";

export interface AvatarOption {
  id: string;
  path: string;
  label: string;
  gender: AvatarGender;
}

const CRAYON_FEMALE_IDS = new Set([
  1, 3, 5, 8, 10, 12, 13, 15, 18, 20, 22, 24, 26, 27, 29, 31, 33, 35, 36,
]);
const STICK_FEMALE_IDS = new Set([1, 3, 5, 7, 9]);
const POP_FEMALE_IDS = new Set([1, 3, 4, 8, 10, 11]);
const INK_A_FEMALE_IDS = new Set([1, 4, 5]);
const INK_B_FEMALE_IDS = new Set([1, 3, 5, 7, 8, 11]);
const INK_C_FEMALE_IDS = new Set([1, 4, 6, 7, 9, 10]);

export const AVATAR_CATALOG: AvatarOption[] = [
  // Koleksi UNPAM (Hijab & Kampus Lokal)
  { id: "unpam-01", path: "/avatars/unpam-01.png", label: "Hijab Royal Blue", gender: "female" },
  { id: "unpam-02", path: "/avatars/unpam-02.png", label: "Hijab Sage Kacamata", gender: "female" },
  { id: "unpam-03", path: "/avatars/unpam-03.png", label: "Hijab Dusty Pink", gender: "female" },
  { id: "unpam-04", path: "/avatars/unpam-04.png", label: "Hijab Cream Headphone", gender: "female" },
  { id: "unpam-05", path: "/avatars/unpam-05.png", label: "Varsity UNPAM", gender: "male" },
  { id: "unpam-06", path: "/avatars/unpam-06.png", label: "Hoodie Olive Kacamata", gender: "male" },
  { id: "unpam-07", path: "/avatars/unpam-07.png", label: "Topi Navy Santai", gender: "male" },
  { id: "unpam-08", path: "/avatars/unpam-08.png", label: "Jaket Denim Kampus", gender: "male" },

  // Koleksi Chibi Hijab & Cowok
  ...Array.from({ length: 4 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      id: `chibi-f-${n}`,
      path: `/avatars/chibi-f-${n}.png`,
      label: `Hijab Chibi ${n}`,
      gender: "female" as const,
    };
  }),
  ...Array.from({ length: 3 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      id: `chibi-m-${n}`,
      path: `/avatars/chibi-m-${n}.png`,
      label: `Cowok Chibi ${n}`,
      gender: "male" as const,
    };
  }),

  // Koleksi Hijabi Cozy & Cute Girl
  ...Array.from({ length: 9 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      id: `hijab-${n}`,
      path: `/avatars/hijab-${n}.png`,
      label: `Hijab Cozy ${n}`,
      gender: "female" as const,
    };
  }),
  ...Array.from({ length: 9 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      id: `girl-${n}`,
      path: `/avatars/girl-${n}.png`,
      label: `Perempuan Chibi ${n}`,
      gender: "female" as const,
    };
  }),
  ...Array.from({ length: 25 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      id: `cute-f-${n}`,
      path: `/avatars/cute-f-${n}.png`,
      label: `Cute Chibi ${n}`,
      gender: "female" as const,
    };
  }),

  // Koleksi Ilustrasi Monokrom, Pop Kuning & Stickman
  ...Array.from({ length: 12 }, (_, i) => {
    const id = i + 1;
    const n = String(id).padStart(2, "0");
    return {
      id: `pop-${n}`,
      path: `/avatars/pop-${n}.png`,
      label: `Pop Kuning ${n}`,
      gender: POP_FEMALE_IDS.has(id) ? ("female" as const) : ("male" as const),
    };
  }),
  ...Array.from({ length: 9 }, (_, i) => {
    const id = i + 1;
    const n = String(id).padStart(2, "0");
    return {
      id: `stick-${n}`,
      path: `/avatars/stick-${n}.png`,
      label: `Crayon Lucu ${n}`,
      gender: STICK_FEMALE_IDS.has(id) ? ("female" as const) : ("male" as const),
    };
  }),
  ...Array.from({ length: 6 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      id: `line-m-${n}`,
      path: `/avatars/line-m-${n}.png`,
      label: `Line Cowok ${n}`,
      gender: "male" as const,
    };
  }),
  ...Array.from({ length: 6 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      id: `line-f-${n}`,
      path: `/avatars/line-f-${n}.png`,
      label: `Line Cewek ${n}`,
      gender: "female" as const,
    };
  }),
  ...Array.from({ length: 9 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return {
      id: `mono-f-${n}`,
      path: `/avatars/mono-f-${n}.png`,
      label: `Editorial ${n}`,
      gender: "female" as const,
    };
  }),
  ...Array.from({ length: 6 }, (_, i) => {
    const id = i + 1;
    const n = String(id).padStart(2, "0");
    return {
      id: `ink-a-${n}`,
      path: `/avatars/ink-a-${n}.png`,
      label: `Sketsa A-${n}`,
      gender: INK_A_FEMALE_IDS.has(id) ? ("female" as const) : ("male" as const),
    };
  }),
  ...Array.from({ length: 12 }, (_, i) => {
    const id = i + 1;
    const n = String(id).padStart(2, "0");
    return {
      id: `ink-b-${n}`,
      path: `/avatars/ink-b-${n}.png`,
      label: `Sketsa B-${n}`,
      gender: INK_B_FEMALE_IDS.has(id) ? ("female" as const) : ("male" as const),
    };
  }),
  ...Array.from({ length: 12 }, (_, i) => {
    const id = i + 1;
    const n = String(id).padStart(2, "0");
    return {
      id: `ink-c-${n}`,
      path: `/avatars/ink-c-${n}.png`,
      label: `Sketsa C-${n}`,
      gender: INK_C_FEMALE_IDS.has(id) ? ("female" as const) : ("male" as const),
    };
  }),

  // 36 Koleksi Crayon Pastel
  ...Array.from({ length: 36 }, (_, idx) => {
    const n = idx + 1;
    const num = String(n).padStart(2, "0");
    return {
      id: `char-${num}`,
      path: `/avatars/char-${num}.png`,
      label: `Karakter ${num}`,
      gender: CRAYON_FEMALE_IDS.has(n) ? ("female" as const) : ("male" as const),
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
