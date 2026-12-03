import { create } from 'zustand';
import { fetchHealth } from '../services/api';

export const useSystemStore = create((set) => ({
  health: null,
  roundTripMs: null,
  loading: false,
  error: null,
  lastCheckedAt: null,

  checkHealth: async () => {
    set({ loading: true, error: null });
    try {
      const { data, roundTripMs } = await fetchHealth();
      set({
        health: data,
        roundTripMs,
        loading: false,
        error: null,
        lastCheckedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message =
        err.response?.data?.detail ||
        err.message ||
        'Unable to reach ADK Studio backend.';
      set({
        health: null,
        roundTripMs: null,
        loading: false,
        error: message,
        lastCheckedAt: new Date().toISOString(),
      });
    }
  },
}));
