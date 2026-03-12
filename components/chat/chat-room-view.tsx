"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { ArrowDown, Loader2, Users } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useChatStore } from "@/stores/chat-store";
import { useProjectStore } from "@/stores/project-store";
import { useChatMessages, useSendMessage } from "@/hooks/use-chat";
import { MessageBubble } from "./message-bubble";
import { MessageInput } from "./message-input";
import type { ChatRoom, ChatMessage } from "@/types/chat";
import type { Agent } from "@/types/agent";
import { ROLE_AVATARS, ROLE_COLORS } from "@/types/agent";

interface ChatRoomViewProps {
  room: ChatRoom;
  agents: Agent[];
  headerActions?: React.ReactNode;
}

const PAGE_SIZE = 50;
const EMPTY_MESSAGES: ChatMessage[] = [];

export function ChatRoomView({ room, agents, headerActions }: ChatRoomViewProps) {
  const agentsById = new Map(agents.map((a) => [a.id, a]));
  // Use a stable fallback to avoid new array reference on every render (infinite loop)
  const messagesFromStore = useChatStore((s) => s.messagesByRoom.get(room.id) ?? EMPTY_MESSAGES);
  const fetchMessages = useChatStore((s) => s.fetchMessages);
  const subscribeToRoom = useChatStore((s) => s.subscribeToRoom);
  const unsubscribeFromRoom = useChatStore((s) => s.unsubscribeFromRoom);
  const appendMessage = useChatStore((s) => s.appendMessage);

  const activeProjectId = useProjectStore((s) => s.activeProjectId);

  const { isLoading } = useChatMessages(room.id);
  const sendMessageMutation = useSendMessage();

  // Agent responding state
  const [isAgentTyping, setIsAgentTyping] = useState(false);
  const agentParticipant = room.type === "individual"
    ? agents.find((a) => room.participantIds.includes(a.id))
    : null;
  const groupParticipants = room.type === "group"
    ? agents.filter((a) => room.participantIds.includes(a.id))
    : [];

  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const prevMessagesLength = useRef(0);

  // Subscribe to SSE on mount
  useEffect(() => {
    subscribeToRoom(room.id);
    return () => {
      unsubscribeFromRoom(room.id);
    };
  }, [room.id, subscribeToRoom, unsubscribeFromRoom]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    const newLength = messagesFromStore.length;
    if (newLength > prevMessagesLength.current) {
      // Only auto-scroll if near bottom
      if (!showScrollDown) {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    }
    prevMessagesLength.current = newLength;
  }, [messagesFromStore.length, showScrollDown]);

  // Detect scroll position
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollDown(distanceFromBottom > 100);
  }, []);

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    setShowScrollDown(false);
  };

  const loadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const newOffset = offset + PAGE_SIZE;
      const fetched = await fetchMessages(room.id, newOffset);
      if (fetched.length < PAGE_SIZE) setHasMore(false);
      setOffset(newOffset);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleSend = async (content: string) => {
    await sendMessageMutation.mutateAsync({
      chatRoomId: room.id,
      content,
      messageType: "text",
      senderId: "user",
      senderType: "user",
    });
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });

    // Trigger agent response for individual rooms
    if (agentParticipant) {
      setIsAgentTyping(true);
      try {
        const res = await fetch(`/api/chat/rooms/${room.id}/respond`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agentId: agentParticipant.id, projectId: activeProjectId }),
        });
        if (res.ok) {
          const msg = await res.json();
          if (msg.id) appendMessage(room.id, msg);
        }
      } catch (err) {
        console.error("Agent respond error:", err);
      } finally {
        setIsAgentTyping(false);
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    }

    // Trigger agent responses for group rooms
    if (room.type === "group" && groupParticipants.length > 0) {
      // Check for @mentions in the message
      const mentionRegex = /@(\w[\w\s]*?)(?=\s|$|[,!?.])/g;
      const mentions = [...content.matchAll(mentionRegex)].map((m) => m[1].toLowerCase().trim());

      const respondingAgents = mentions.length > 0
        ? groupParticipants.filter((a) => mentions.some((m) => a.name.toLowerCase().includes(m)))
        : groupParticipants;

      if (respondingAgents.length > 0) {
        setIsAgentTyping(true);
        try {
          // Respond sequentially so messages appear in order
          for (const agent of respondingAgents) {
            const res = await fetch(`/api/chat/rooms/${room.id}/respond`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ agentId: agent.id, projectId: activeProjectId }),
            });
            if (res.ok) {
              const msg = await res.json();
              if (msg.id) appendMessage(room.id, msg);
            }
            bottomRef.current?.scrollIntoView({ behavior: "smooth" });
          }
        } catch (err) {
          console.error("Group agent respond error:", err);
        } finally {
          setIsAgentTyping(false);
          bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }
      }
    }
  };

  const participants = room.participantIds
    .map((id) => agentsById.get(id))
    .filter(Boolean) as Agent[];

  const isTyping = isAgentTyping;

  return (
    <div className="flex h-full flex-col">
      {/* Room header */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <div className="flex -space-x-2">
          {participants.slice(0, 3).map((agent) => (
            <Avatar key={agent.id} className="h-7 w-7 ring-2 ring-background">
              <AvatarFallback
                style={{ backgroundColor: agent.color ?? ROLE_COLORS[agent.role] ?? "#6B7280" }}
                className="text-[10px]"
              >
                {agent.avatar ?? ROLE_AVATARS[agent.role] ?? "🤖"}
              </AvatarFallback>
            </Avatar>
          ))}
          {room.type === "group" && participants.length > 3 && (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted ring-2 ring-background text-[10px] text-muted-foreground">
              +{participants.length - 3}
            </div>
          )}
        </div>
        <div className="flex-1 overflow-hidden">
          <p className="truncate text-sm font-medium">{room.name}</p>
          <p className="text-[11px] text-muted-foreground">
            {room.type === "individual"
              ? participants[0]?.role ?? "Agent"
              : `${participants.length} participants`}
          </p>
        </div>
        {headerActions}
      </div>

      {/* Messages area */}
      <div className="relative flex-1 overflow-hidden">
        <div
          className="h-full overflow-y-auto py-2"
          onScroll={handleScroll}
        >
          {/* Load more */}
          {hasMore && (
            <div className="flex justify-center pb-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={loadMore}
                disabled={isLoadingMore}
                className="text-xs text-muted-foreground"
              >
                {isLoadingMore ? (
                  <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                ) : null}
                Load earlier messages
              </Button>
            </div>
          )}

          {isLoading && messagesFromStore.length === 0 ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : messagesFromStore.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-sm text-muted-foreground">
              <Users className="mb-2 h-8 w-8 opacity-50" />
              <p>No messages yet</p>
              <p className="text-xs">Start the conversation</p>
            </div>
          ) : (
            <>
              {messagesFromStore.map((message, idx) => {
                const prevMessage = idx > 0 ? messagesFromStore[idx - 1] : null;
                const showAvatar =
                  !prevMessage ||
                  prevMessage.senderId !== message.senderId ||
                  message.createdAt - prevMessage.createdAt > 60_000;

                return (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    agentsById={agentsById}
                    showAvatar={showAvatar}
                  />
                );
              })}

              {/* Typing indicator */}
              {isTyping && (
                <div className="flex items-center gap-2 px-3 py-1">
                  <div className="flex gap-1">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:0ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:150ms]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:300ms]" />
                  </div>
                  <span className="text-[11px] text-muted-foreground">typing...</span>
                </div>
              )}
            </>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Scroll to bottom button */}
        {showScrollDown && (
          <button
            onClick={scrollToBottom}
            className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md hover:bg-primary/90"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <Separator />

      {/* Input */}
      <div className="p-3">
        <MessageInput
          onSend={handleSend}
          disabled={sendMessageMutation.isPending || isAgentTyping}
          agents={agents}
          placeholder={`Message ${room.name}...`}
        />
      </div>
    </div>
  );
}
