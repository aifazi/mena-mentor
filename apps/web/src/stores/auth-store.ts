import { create } from 'zustand';
import { api, setAuthToken } from '@/lib/api';
import { setSessionRole as saveSessionRole } from '@/lib/session';
import { primaryRole } from '@/lib/roles';

interface User {
  id: string;
  email: string;
  full_name: string;
  phone?: string;
  avatar_url?: string;
  role: string;
  roles?: string[];
  permissions?: string[];
  organization_id?: string;
  organization_slug?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  register: (data: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    organization_name?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  fetchMe: () => Promise<void>;
}

function loadToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('auth_token');
}

function saveToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem('auth_token', token);
  else localStorage.removeItem('auth_token');
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  token: loadToken(),
  isLoading: true,
  isAuthenticated: false,

  login: async (email, password, rememberMe) => {
    const { data } = await api.post('/auth/login', { email, password, remember_me: rememberMe });
    const token = data.access_token;
    saveToken(token);
    saveSessionRole(primaryRole(data.roles, data.role));
    setAuthToken(token);
    set({ user: data, token, isAuthenticated: true, isLoading: false });
  },

  register: async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    const token = data.access_token;
    saveToken(token);
    saveSessionRole(primaryRole(data.roles, data.role));
    setAuthToken(token);
    set({ user: data, token, isAuthenticated: true, isLoading: false });
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // clear even if server call fails
    }
    saveToken(null);
    saveSessionRole(null);
    setAuthToken(null);
    set({ user: null, token: null, isAuthenticated: false, isLoading: false });
  },

  fetchMe: async () => {
    const token = get().token;
    if (!token) {
      saveSessionRole(null);
      set({ user: null, isAuthenticated: false, isLoading: false });
      return;
    }
    setAuthToken(token);
    try {
      const { data } = await api.get('/auth/me');
      saveSessionRole(primaryRole(data.roles, data.role));
      set({ user: data, isAuthenticated: true, isLoading: false });
    } catch {
      saveToken(null);
      saveSessionRole(null);
      setAuthToken(null);
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
    }
  },
}));
