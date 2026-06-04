// Design tokens for Zenith — single source of truth for colors, spacing,
// typography, and mood styling. Pulled from /app/design_guidelines.json.

import type { TextStyle } from "react-native";

export const colors = {
  primary: "#4A6741",
  primaryLight: "#E9F0E6",
  primaryDeep: "#3A5233",
  background: "#FDFCF8",
  surface: "#FFFFFF",
  surfaceAlt: "#F6F2E9",
  textPrimary: "#2D372B",
  textSecondary: "#5C6B5A",
  textMuted: "#A3B19B",
  border: "#E9F0E6",
  accentWarm: "#DDA77B",
  accentSoft: "#F4E6D7",
  danger: "#C0584C",
} as const;

export type MoodKey =
  | "joyful"
  | "content"
  | "neutral"
  | "anxious"
  | "sad"
  | "angry";

export const moodMeta: Record<
  MoodKey,
  { label: string; emoji: string; color: string; tint: string }
> = {
  joyful: { label: "Joyful", emoji: "☀️", color: "#E89B71", tint: "#FBE6D7" },
  content: { label: "Content", emoji: "🌿", color: "#7FA968", tint: "#E3EFD8" },
  neutral: { label: "Neutral", emoji: "🌾", color: "#C9B98C", tint: "#F1EAD3" },
  anxious: { label: "Anxious", emoji: "🌧", color: "#B89A6A", tint: "#EFE3CC" },
  sad: { label: "Sad", emoji: "💧", color: "#7E8C9A", tint: "#DDE3E8" },
  angry: { label: "Angry", emoji: "🔥", color: "#C0584C", tint: "#F2D9D5" },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 34, fontWeight: "700", letterSpacing: -0.8 } as TextStyle,
  h1: { fontSize: 28, fontWeight: "700", letterSpacing: -0.6 } as TextStyle,
  h2: { fontSize: 22, fontWeight: "700", letterSpacing: -0.4 } as TextStyle,
  h3: { fontSize: 18, fontWeight: "600", letterSpacing: -0.2 } as TextStyle,
  body: { fontSize: 16, fontWeight: "400", lineHeight: 24 } as TextStyle,
  bodyLg: { fontSize: 18, fontWeight: "400", lineHeight: 28 } as TextStyle,
  caption: { fontSize: 13, fontWeight: "500", letterSpacing: 0.2 } as TextStyle,
  micro: { fontSize: 11, fontWeight: "600", letterSpacing: 0.8 } as TextStyle,
};

export const shadows = {
  card: {
    shadowColor: "#4A6741",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 3,
  },
  fab: {
    shadowColor: "#4A6741",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 8,
  },
};
