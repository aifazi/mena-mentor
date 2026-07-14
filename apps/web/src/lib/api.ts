import axios from 'axios';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001/api/v1';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

function getCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? match[1] : '';
}

function getCsrfToken(): string {
  return getCookie('csrf_token');
}

function getOrgSlug(): string | null {
  return getCookie('org_slug') || null;
}

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    if (authToken && !config.url?.includes('/auth/csrf')) {
      config.headers['Authorization'] = `Bearer ${authToken}`;
    }
    const csrf = getCsrfToken();
    if (csrf && !config.url?.includes('/auth/csrf')) {
      config.headers['X-CSRF-Token'] = csrf;
    }
    const orgSlug = getOrgSlug();
    if (orgSlug) {
      config.headers['X-Org-Slug'] = orgSlug;
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry && !original.url?.includes('/auth/')) {
      original._retry = true;
      try {
        await axios.post(`${API_BASE}/auth/refresh`, {}, { withCredentials: true });
        const csrf = getCsrfToken();
        if (csrf) original.headers['X-CSRF-Token'] = csrf;
        return api(original);
      } catch {
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);
