export type HobbyCategory = "Olahraga" | "Santai" | "Kreatif" | "Sosial";

export interface HobbyOption {
  slug: string;
  label: string;
  icon: string;
  category: HobbyCategory;
}

export const HOBBY_CATEGORIES: ("Semua" | HobbyCategory)[] = [
  "Semua",
  "Olahraga",
  "Santai",
  "Kreatif",
  "Sosial",
];

export const HOBBY_CATALOG: HobbyOption[] = [
  // Olahraga (Watercolor Sports Pack + Active)
  { slug: "football", label: "Futsal / Bola", icon: "/hobbies/football.png", category: "Olahraga" },
  { slug: "basketball", label: "Basket", icon: "/hobbies/basketball.png", category: "Olahraga" },
  { slug: "volleyball", label: "Voli", icon: "/hobbies/volleyball.png", category: "Olahraga" },
  { slug: "tennis", label: "Tenis", icon: "/hobbies/tennis.png", category: "Olahraga" },
  { slug: "running", label: "Lari", icon: "/hobbies/running.png", category: "Olahraga" },
  { slug: "gym", label: "Gym & Fitness", icon: "/hobbies/gym.png", category: "Olahraga" },
  { slug: "boxing", label: "Boxing", icon: "/hobbies/boxing.png", category: "Olahraga" },
  { slug: "swimming", label: "Renang", icon: "/hobbies/swimming.png", category: "Olahraga" },
  { slug: "cardio", label: "Cardio", icon: "/hobbies/cardio.png", category: "Olahraga" },
  { slug: "athletics", label: "Atletik", icon: "/hobbies/athletics.png", category: "Olahraga" },
  { slug: "cycling", label: "Bersepeda", icon: "/hobbies/cycling.png", category: "Olahraga" },
  { slug: "hiking", label: "Hiking", icon: "/hobbies/hiking.png", category: "Olahraga" },
  { slug: "camping", label: "Camping", icon: "/hobbies/camping.png", category: "Olahraga" },
  { slug: "skateboard", label: "Skateboard", icon: "/hobbies/skateboard.png", category: "Olahraga" },
  { slug: "yoga", label: "Yoga", icon: "/hobbies/yoga.png", category: "Olahraga" },
  { slug: "sports", label: "Olahraga", icon: "/hobbies/sports.png", category: "Olahraga" },
  { slug: "coaching", label: "Taktik Tim", icon: "/hobbies/coaching.png", category: "Olahraga" },
  { slug: "tournament", label: "Turnamen", icon: "/hobbies/tournament.png", category: "Olahraga" },
  { slug: "outdoor", label: "Jalan Alam", icon: "/hobbies/outdoor.png", category: "Olahraga" },
  { slug: "dance", label: "Dance", icon: "/hobbies/dance.png", category: "Olahraga" },

  // Santai
  { slug: "coffee", label: "Ngopi", icon: "/hobbies/coffee.png", category: "Santai" },
  { slug: "gaming", label: "Gaming", icon: "/hobbies/gaming.png", category: "Santai" },
  { slug: "music", label: "Musik", icon: "/hobbies/music.png", category: "Santai" },
  { slug: "movie", label: "Nonton Film", icon: "/hobbies/movie.png", category: "Santai" },
  { slug: "reading", label: "Baca Buku", icon: "/hobbies/reading.png", category: "Santai" },
  { slug: "meditation", label: "Relaksasi", icon: "/hobbies/meditation.png", category: "Santai" },
  { slug: "gardening", label: "Tanaman", icon: "/hobbies/gardening.png", category: "Santai" },

  // Kreatif
  { slug: "photography", label: "Fotografi", icon: "/hobbies/photography.png", category: "Kreatif" },
  { slug: "art", label: "Seni & Desain", icon: "/hobbies/art.png", category: "Kreatif" },
  { slug: "drawing", label: "Menggambar", icon: "/hobbies/drawing.png", category: "Kreatif" },
  { slug: "painting", label: "Melukis", icon: "/hobbies/painting.png", category: "Kreatif" },
  { slug: "writing", label: "Menulis", icon: "/hobbies/writing.png", category: "Kreatif" },
  { slug: "singing", label: "Nyanyi", icon: "/hobbies/singing.png", category: "Kreatif" },
  { slug: "guitar", label: "Alat Musik", icon: "/hobbies/guitar.png", category: "Kreatif" },
  { slug: "cooking", label: "Memasak", icon: "/hobbies/cooking.png", category: "Kreatif" },
  { slug: "baking", label: "Baking", icon: "/hobbies/baking.png", category: "Kreatif" },

  // Sosial
  { slug: "puzzle", label: "Puzzle", icon: "/hobbies/puzzle.png", category: "Sosial" },
  { slug: "boardgame", label: "Board Game", icon: "/hobbies/boardgame.png", category: "Sosial" },
  { slug: "chess", label: "Catur", icon: "/hobbies/chess.png", category: "Sosial" },
];

const HOBBY_MAP = new Map<string, HobbyOption>(HOBBY_CATALOG.map((h) => [h.slug, h]));

export function getHobbyOption(value: string): HobbyOption | null {
  const key = value.trim().toLowerCase();
  return HOBBY_MAP.get(key) || null;
}

export function getHobbyLabel(value: string): string {
  const found = getHobbyOption(value);
  if (found) return found.label;
  return value.charAt(0).toUpperCase() + value.slice(1);
}
