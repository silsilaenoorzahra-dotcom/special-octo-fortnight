// Backend API client for Zenith.
// EXPO_PUBLIC_BACKEND_URL is provided by the platform; all routes use /api.

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

export type MoodKey =
  | "joyful"
  | "content"
  | "neutral"
  | "anxious"
  | "sad"
  | "angry";

export interface MoodAnalysis {
  mood: MoodKey;
  mood_score: number;
  insight: string;
  affirmation: string;
}

export interface JournalEntry {
  id: string;
  text: string;
  created_at: string;
  date: string;
  analysis: MoodAnalysis;
}

export interface InsightsStats {
  total_entries: number;
  current_streak: number;
  longest_streak: number;
  mood_distribution: Record<MoodKey, number>;
  calendar: Record<string, { mood: MoodKey; score: number }>;
}

export interface WeeklySummary {
  headline: string;
  themes: string[];
  suggestion: string;
  entry_count: number;
  average_score: number | null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return (await res.json()) as T;
}

export const api = {
  createEntry: (text: string) =>
    request<JournalEntry>("/journal/entries", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  listEntries: () => request<JournalEntry[]>("/journal/entries"),
  getEntry: (id: string) => request<JournalEntry>(`/journal/entries/${id}`),
  deleteEntry: (id: string) =>
    request<{ deleted: boolean }>(`/journal/entries/${id}`, {
      method: "DELETE",
    }),
  stats: () => request<InsightsStats>("/insights/stats"),
  weekly: () => request<WeeklySummary>("/insights/weekly"),
};
