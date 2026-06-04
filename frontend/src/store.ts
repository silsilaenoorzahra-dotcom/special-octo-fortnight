// Lightweight global store for journal entries to keep tabs in sync.
// React's `useSyncExternalStore` subscribes screens to refreshes without
// pulling in a heavier state library.

import { useSyncExternalStore } from "react";

import { JournalEntry, api } from "./api";

type Listener = () => void;

interface State {
  entries: JournalEntry[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
}

let state: State = {
  entries: [],
  loading: false,
  loaded: false,
  error: null,
};

const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  emit();
}

export const journalStore = {
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  getSnapshot() {
    return state;
  },
  async refresh() {
    set({ loading: true, error: null });
    try {
      const entries = await api.listEntries();
      set({ entries, loading: false, loaded: true });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Could not load entries";
      set({ loading: false, error: message, loaded: true });
    }
  },
  async addEntry(text: string): Promise<JournalEntry> {
    const created = await api.createEntry(text);
    set({ entries: [created, ...state.entries], loaded: true });
    return created;
  },
  async remove(id: string) {
    await api.deleteEntry(id);
    set({ entries: state.entries.filter((e) => e.id !== id) });
  },
};

export function useJournal() {
  return useSyncExternalStore(journalStore.subscribe, journalStore.getSnapshot, journalStore.getSnapshot);
}
