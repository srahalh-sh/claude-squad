"use client";

import { create } from "zustand";
import type { ChatRoom, ChatMessage, CreateChatRoomInput, SendMessageInput } from "@/types/chat";

interface ChatStoreState {
  rooms: ChatRoom[];
  activeRoomId: string | null;
  messagesByRoom: Map<string, ChatMessage[]>;
  sseCleanup: Map<string, () => void>;
  unreadByRoom: Map<string, number>;

  setRooms: (rooms: ChatRoom[]) => void;
  addRoom: (room: ChatRoom) => void;
  removeRoom: (roomId: string) => void;
  setActiveRoom: (roomId: string | null) => void;
  clearUnread: (roomId: string) => void;
  setMessages: (roomId: string, messages: ChatMessage[]) => void;
  appendMessage: (roomId: string, message: ChatMessage) => void;
  prependMessages: (roomId: string, messages: ChatMessage[]) => void;
  clearRoomMessages: (roomId: string) => void;

  fetchRooms: () => Promise<void>;
  createRoom: (input: CreateChatRoomInput) => Promise<ChatRoom>;
  deleteRoom: (roomId: string) => Promise<void>;
  fetchMessages: (roomId: string, offset?: number) => Promise<ChatMessage[]>;
  clearMessages: (roomId: string) => Promise<void>;
  sendMessage: (input: SendMessageInput & { senderId?: string; senderType?: string }) => Promise<ChatMessage>;
  subscribeToRoom: (roomId: string) => void;
  unsubscribeFromRoom: (roomId: string) => void;
}

export const useChatStore = create<ChatStoreState>()((set, get) => ({
  rooms: [],
  activeRoomId: null,
  messagesByRoom: new Map(),
  sseCleanup: new Map(),
  unreadByRoom: new Map(),

  setRooms: (rooms) => set({ rooms }),
  addRoom: (room) => set((s) => ({ rooms: [...s.rooms.filter((r) => r.id !== room.id), room] })),
  removeRoom: (roomId) =>
    set((s) => {
      const map = new Map(s.messagesByRoom);
      map.delete(roomId);
      return {
        rooms: s.rooms.filter((r) => r.id !== roomId),
        messagesByRoom: map,
        activeRoomId: s.activeRoomId === roomId ? null : s.activeRoomId,
      };
    }),
  clearRoomMessages: (roomId) =>
    set((s) => {
      const map = new Map(s.messagesByRoom);
      map.set(roomId, []);
      return { messagesByRoom: map };
    }),
  setActiveRoom: (roomId) => {
    set((s) => {
      const unreadByRoom = new Map(s.unreadByRoom);
      if (roomId) unreadByRoom.set(roomId, 0);
      return { activeRoomId: roomId, unreadByRoom };
    });
    if (roomId) {
      get().subscribeToRoom(roomId);
    }
  },
  clearUnread: (roomId) =>
    set((s) => {
      const unreadByRoom = new Map(s.unreadByRoom);
      unreadByRoom.set(roomId, 0);
      return { unreadByRoom };
    }),
  setMessages: (roomId, messages) =>
    set((s) => {
      const map = new Map(s.messagesByRoom);
      map.set(roomId, messages);
      return { messagesByRoom: map };
    }),
  appendMessage: (roomId, message) =>
    set((s) => {
      const map = new Map(s.messagesByRoom);
      const existing = map.get(roomId) ?? [];
      // Avoid duplicates
      if (existing.some((m) => m.id === message.id)) return {};
      map.set(roomId, [...existing, message]);
      // Increment unread if message is not from user and room is not active
      let unreadByRoom = s.unreadByRoom;
      if (message.senderType !== 'user' && roomId !== s.activeRoomId) {
        unreadByRoom = new Map(s.unreadByRoom);
        unreadByRoom.set(roomId, (unreadByRoom.get(roomId) ?? 0) + 1);
      }
      return { messagesByRoom: map, unreadByRoom };
    }),
  prependMessages: (roomId, messages) =>
    set((s) => {
      const map = new Map(s.messagesByRoom);
      const existing = map.get(roomId) ?? [];
      const existingIds = new Set(existing.map((m) => m.id));
      const newMessages = messages.filter((m) => !existingIds.has(m.id));
      map.set(roomId, [...newMessages, ...existing]);
      return { messagesByRoom: map };
    }),

  fetchRooms: async () => {
    const res = await fetch('/api/chat/rooms');
    if (!res.ok) throw new Error('Failed to fetch rooms');
    const rooms: ChatRoom[] = await res.json();
    set({ rooms });
  },

  createRoom: async (input) => {
    const res = await fetch('/api/chat/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error('Failed to create room');
    const room: ChatRoom = await res.json();
    get().addRoom(room);
    return room;
  },

  deleteRoom: async (roomId) => {
    get().unsubscribeFromRoom(roomId);
    const res = await fetch(`/api/chat/rooms/${roomId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete room');
    get().removeRoom(roomId);
  },

  clearMessages: async (roomId) => {
    const res = await fetch(`/api/chat/rooms/${roomId}/messages`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to clear messages');
    get().clearRoomMessages(roomId);
  },

  fetchMessages: async (roomId, offset = 0) => {
    const res = await fetch(`/api/chat/rooms/${roomId}/messages?limit=50&offset=${offset}`);
    if (!res.ok) throw new Error('Failed to fetch messages');
    const data: { messages: ChatMessage[] } = await res.json();
    if (offset === 0) {
      get().setMessages(roomId, data.messages);
    } else {
      get().prependMessages(roomId, data.messages);
    }
    return data.messages;
  },

  sendMessage: async (input) => {
    const { chatRoomId, ...body } = input;
    const res = await fetch(`/api/chat/rooms/${chatRoomId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error('Failed to send message');
    const message: ChatMessage = await res.json();
    get().appendMessage(chatRoomId, message);
    return message;
  },

  subscribeToRoom: (roomId) => {
    const { sseCleanup } = get();
    // Already subscribed
    if (sseCleanup.has(roomId)) return;

    const es = new EventSource(`/api/chat/stream?roomId=${roomId}`);

    es.onmessage = (event) => {
      try {
        const message: ChatMessage = JSON.parse(event.data);
        get().appendMessage(roomId, message);
      } catch {
        // ignore parse errors
      }
    };

    es.onerror = () => {
      es.close();
      set((s) => {
        const map = new Map(s.sseCleanup);
        map.delete(roomId);
        return { sseCleanup: map };
      });
    };

    const cleanup = () => es.close();

    set((s) => {
      const map = new Map(s.sseCleanup);
      map.set(roomId, cleanup);
      return { sseCleanup: map };
    });
  },

  unsubscribeFromRoom: (roomId) => {
    const { sseCleanup } = get();
    const cleanup = sseCleanup.get(roomId);
    if (cleanup) {
      cleanup();
      set((s) => {
        const map = new Map(s.sseCleanup);
        map.delete(roomId);
        return { sseCleanup: map };
      });
    }
  },
}));
