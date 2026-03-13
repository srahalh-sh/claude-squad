"use client";

import { useEffect, useRef } from "react";
import { useNotificationStore } from "@/stores/notification-store";
import { useChatStore } from "@/stores/chat-store";
import type { ChatMessage } from "@/types/chat";

let permissionRequested = false;

async function requestBrowserPermission() {
  if (permissionRequested) return;
  permissionRequested = true;
  if (typeof Notification !== "undefined" && Notification.permission === "default") {
    await Notification.requestPermission();
  }
}

function showBrowserNotification(title: string, body: string) {
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

export function useNotifications() {
  const { notifications, unreadCount, markRead, markAllRead } = useNotificationStore();
  const addNotification = useNotificationStore((s) => s.addNotification);
  // Stable primitive — only changes when room IDs actually change, not on every metadata update
  const roomIdsKey = useChatStore((s) => s.rooms.map((r) => r.id).sort().join(","));
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    requestBrowserPermission();
  }, []);

  useEffect(() => {
    if (!roomIdsKey) return;

    // Close any previous connection before opening a new one
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }

    // One single SSE connection for ALL rooms
    const es = new EventSource(`/api/chat/stream?roomIds=${roomIdsKey}`);
    esRef.current = es;

    es.onmessage = (event) => {
      try {
        const message: ChatMessage = JSON.parse(event.data);
        if (message.senderType === "user") return;

        // Deliver the message into the Zustand store (replaces per-room SSE)
        useChatStore.getState().appendMessage(message.chatRoomId, message);

        // Only show notification for rooms that are not currently active
        const { activeRoomId, rooms } = useChatStore.getState();
        if (message.chatRoomId === activeRoomId) return;

        const room = rooms.find((r) => r.id === message.chatRoomId);
        const title = `New message in ${room?.name ?? "chat"}`;
        const body = message.content.slice(0, 120);

        addNotification({ type: "message", title, body, roomId: message.chatRoomId });
        showBrowserNotification(title, body);
      } catch {
        // ignore parse errors
      }
    };

    es.onerror = () => {
      es.close();
      esRef.current = null;
    };

    return () => {
      es.close();
      esRef.current = null;
    };
  }, [roomIdsKey, addNotification]);

  return { notifications, unreadCount, markRead, markAllRead };
}
