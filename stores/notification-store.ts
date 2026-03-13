"use client";

import { create } from "zustand";

export interface Notification {
  id: string;
  type: "message" | "agent_done" | "agent_error" | "task_moved";
  title: string;
  body: string;
  agentId?: string;
  taskId?: string;
  roomId?: string;
  read: boolean;
  createdAt: number;
}

const MAX_NOTIFICATIONS = 50;

interface NotificationStoreState {
  notifications: Notification[];
  unreadCount: number;

  addNotification: (n: Omit<Notification, "id" | "read" | "createdAt">) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clear: () => void;
}

export const useNotificationStore = create<NotificationStoreState>()((set, get) => ({
  notifications: [],
  unreadCount: 0,

  addNotification: (n) => {
    const notification: Notification = {
      ...n,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      read: false,
      createdAt: Date.now(),
    };
    set((s) => {
      const updated = [notification, ...s.notifications].slice(0, MAX_NOTIFICATIONS);
      return {
        notifications: updated,
        unreadCount: updated.filter((x) => !x.read).length,
      };
    });
  },

  markRead: (id) => {
    set((s) => {
      const updated = s.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      );
      return {
        notifications: updated,
        unreadCount: updated.filter((x) => !x.read).length,
      };
    });
  },

  markAllRead: () => {
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    }));
  },

  clear: () => {
    set({ notifications: [], unreadCount: 0 });
  },
}));
