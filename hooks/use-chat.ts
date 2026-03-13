"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useChatStore } from '@/stores/chat-store';
import type { ChatRoom, ChatMessage, CreateChatRoomInput, SendMessageInput } from '@/types/chat';

const ROOMS_KEY = ['chat', 'rooms'] as const;
const messagesKey = (roomId: string) => ['chat', 'messages', roomId] as const;

async function fetchRooms(params?: { participantId?: string; taskId?: string }): Promise<ChatRoom[]> {
  const url = new URL('/api/chat/rooms', window.location.origin);
  if (params?.participantId) url.searchParams.set('participantId', params.participantId);
  if (params?.taskId) url.searchParams.set('taskId', params.taskId);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error('Failed to fetch rooms');
  return res.json();
}

async function fetchMessages(
  roomId: string,
  limit = 50,
  offset = 0
): Promise<{ messages: ChatMessage[]; limit: number; offset: number; roomId: string }> {
  const res = await fetch(`/api/chat/rooms/${roomId}/messages?limit=${limit}&offset=${offset}`);
  if (!res.ok) throw new Error('Failed to fetch messages');
  return res.json();
}

async function createRoom(input: CreateChatRoomInput): Promise<ChatRoom> {
  const res = await fetch('/api/chat/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error ?? 'Failed to create room');
  }
  return res.json();
}

async function sendMessage(
  input: SendMessageInput & { senderId?: string; senderType?: string }
): Promise<ChatMessage> {
  const { chatRoomId, ...body } = input;
  const res = await fetch(`/api/chat/rooms/${chatRoomId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error ?? 'Failed to send message');
  }
  return res.json();
}

export function useChatRooms(params?: { participantId?: string; taskId?: string }) {
  const setRooms = useChatStore((s) => s.setRooms);

  return useQuery({
    queryKey: [...ROOMS_KEY, params],
    queryFn: async () => {
      const rooms = await fetchRooms(params);
      setRooms(rooms);
      return rooms;
    },
    staleTime: 60_000,
  });
}

export function useChatMessages(roomId: string | null) {
  const setMessages = useChatStore((s) => s.setMessages);

  return useQuery({
    queryKey: messagesKey(roomId ?? ''),
    queryFn: async () => {
      if (!roomId) return [];
      const data = await fetchMessages(roomId);
      setMessages(roomId, data.messages);
      return data.messages;
    },
    enabled: !!roomId,
    staleTime: 30_000, // don't refetch on every room switch
  });
}

export function useCreateRoom() {
  const qc = useQueryClient();
  const addRoom = useChatStore((s) => s.addRoom);

  return useMutation({
    mutationFn: createRoom,
    onSuccess: (room) => {
      addRoom(room);
      qc.invalidateQueries({ queryKey: ROOMS_KEY });
    },
  });
}

export function useSendMessage() {
  const qc = useQueryClient();
  const appendMessage = useChatStore((s) => s.appendMessage);

  return useMutation({
    mutationFn: sendMessage,
    onSuccess: (message) => {
      appendMessage(message.chatRoomId, message);
      // SSE handles real-time updates; no need to invalidate query cache
    },
  });
}
