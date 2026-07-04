import { create } from 'zustand'

// UI-only state that must survive navigation between file-based routes:
// which upload session / forecast run the wizard is currently working on.
// Server data itself lives in the TanStack Query cache, not here — per the
// "Zustand for UI state, TanStack Query for server state" split.

interface SessionState {
  currentSessionId: string | null
  currentRunId: string | null
  setSession: (id: string | null) => void
  setRun: (id: string | null) => void
  reset: () => void
}

export const useSessionStore = create<SessionState>((set) => ({
  currentSessionId: null,
  currentRunId: null,
  setSession: (id) => set({ currentSessionId: id }),
  setRun: (id) => set({ currentRunId: id }),
  reset: () => set({ currentSessionId: null, currentRunId: null }),
}))
