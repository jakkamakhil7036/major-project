import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 5000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function fetchHealth() {
  const startedAt = performance.now();
  const response = await apiClient.get('/health');
  const roundTripMs = Math.round(performance.now() - startedAt);
  return {
    data: response.data,
    roundTripMs,
  };
}
