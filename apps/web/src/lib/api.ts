import type {
  AppNotification,
  AuthResponse,
  DashboardSummary,
  ModelMetrics,
  ScanReport,
  User,
  WatchItem,
} from '../../../../packages/shared-types';

const TOKEN_KEY = 'veritycart_jwt';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) msg = String(err.detail);
    } catch {
      // ignore non-json error body
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => request<{ status: string; ml_loaded: boolean; zero_llm: boolean }>('/health'),

  signup: (payload: { email: string; password: string; full_name: string }) =>
    request<AuthResponse>('/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  me: () => request<User>('/auth/me'),

  dashboardSummary: () => request<DashboardSummary>('/dashboard/summary'),

  analyzeDom: (payload: {
    url?: string;
    source_type?: string;
    snippets: string[];
    reload_second_snippets?: string[];
  }) => request<ScanReport>('/analyze/dom', { method: 'POST', body: JSON.stringify(payload) }),

  analyzeUrl: (payload: { url: string; reload_diff?: boolean }) =>
    request<ScanReport>('/analyze/url', { method: 'POST', body: JSON.stringify(payload) }),

  analyzeScreenshot: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<ScanReport>('/analyze/screenshot', { method: 'POST', body: fd });
  },

  listScans: () => request<ScanReport[]>('/scans'),
  getScan: (id: number) => request<ScanReport>(`/scans/${id}`),
  deleteScan: (id: number) => request<{ status: string }>(`/scans/${id}`, { method: 'DELETE' }),

  listWatchlist: () => request<WatchItem[]>('/watchlist'),
  addWatchItem: (payload: { url: string; last_stock_text?: string; last_price?: number }) =>
    request<WatchItem>('/watchlist', { method: 'POST', body: JSON.stringify(payload) }),
  deleteWatchItem: (id: number) => request<{ status: string }>(`/watchlist/${id}`, { method: 'DELETE' }),

  listNotifications: () => request<AppNotification[]>('/notifications'),
  markRead: (id: number) => request<{ status: string }>(`/notifications/${id}/read`, { method: 'POST' }),

  modelMetrics: () => request<ModelMetrics>('/model/metrics'),
};

export async function fetchProtectedImageUrl(url: string): Promise<string> {
  const token = getStoredToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Unable to load image');
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
