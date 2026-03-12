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
  const rooms = useChatStore((s) => s.rooms);
  const esRefs = useRef<Map<string, EventSource>>(new Map());

  useEffect(() => {
    requestBrowserPermission();
  }, []);

  useEffect(() => {
    const currentRoomIds = new Set(rooms.map((r) => r.id));

    // Close SSEs for rooms no longer present
    esRefs.current.forEach((es, roomId) => {
      if (!currentRoomIds.has(roomId)) {
        es.close();
        esRefs.current.delete(roomId);
      }
    });

    // Open SSEs for new rooms
    rooms.forEach((room) => {
      if (esRefs.current.has(room.id)) return;

      const es = new EventSource(`/api/chat/stream?roomId=${room.id}`);

      es.onmessage = (event) => {
        try {
          const message: ChatMessage = JSON.parse(event.data);
          // Only notify for non-user messages (agent/system)
          if (message.senderType === "user") return;

          const title = `New message in ${room.name}`;
          const body = message.content.slice(0, 120);

          addNotification({
            type: "message",
            title,
            body,
            roomId: room.id,
          });

          showBrowserNotification(title, body);
        } catch {
          // ignore parse errors
        }
      };

      es.onerror = () => {
        es.close();
        esRefs.current.delete(room.id);
      };

      esRefs.current.set(room.id, es);
    });

    return () => {
      // Cleanup handled by the next run of this effect or component unmount
    };
  }, [rooms, addNotification]);

  // Cleanup all on unmount
  useEffect(() => {
    return () => {
      esRefs.current.forEach((es) => es.close());
      esRefs.current.clear();
    };
  }, []);

  return { notifications, unreadCount, markRead, markAllRead };
}
