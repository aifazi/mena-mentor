import { create } from 'zustand';
import { api } from '@/lib/api';

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
}

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  fetch: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

export const useNotifications = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,

  fetch: async () => {
    set({ isLoading: true });
    try {
      const { data } = await api.get('/notifications/', { params: { limit: 50 } });
      set({
        notifications: data,
        unreadCount: data.filter((n: Notification) => !n.read_at).length,
        isLoading: false,
      });
    } catch {
      set({ isLoading: false });
    }
  },

  markRead: async (id) => {
    await api.put(`/notifications/${id}/read`);
    const notifications = get().notifications.map((n) =>
      n.id === id ? { ...n, read_at: new Date().toISOString() } : n
    );
    set({ notifications, unreadCount: notifications.filter((n) => !n.read_at).length });
  },

  markAllRead: async () => {
    await api.put('/notifications/read-all');
    const notifications = get().notifications.map((n) => ({ ...n, read_at: new Date().toISOString() }));
    set({ notifications, unreadCount: 0 });
  },
}));
