"use client";

import React, { useState, useMemo } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { formatRelativeTime } from "@/lib/utils";
import type { ChatMessage } from "@/types/chat";
import type { Agent } from "@/types/agent";
import { ROLE_AVATARS, ROLE_COLORS } from "@/types/agent";

interface MessageBubbleProps {
  message: ChatMessage;
  agentsById?: Map<string, Agent>;
  showAvatar?: boolean;
}

export const MessageBubble = React.memo(function MessageBubble({ message, agentsById, showAvatar = true }: MessageBubbleProps) {
  const [showTime, setShowTime] = useState(false);

  const renderedContent = useMemo((): React.ReactNode => {
    const { content, messageType } = message;
    if (messageType === "code") {
      return (
        <pre className="overflow-x-auto rounded bg-muted/60 p-2 text-xs font-mono">
          <code>{content}</code>
        </pre>
      );
    }

    // Render multi-line content: split on newlines first, then inline markdown per line
    const lines = content.split("\n");
    return (
      <span>
        {lines.map((line, lineIdx) => {
          const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\[([^\]]+)\]\(([^)]+)\))/g);
          const nodes: React.ReactNode[] = [];
          let i = 0;
          for (const part of parts) {
            if (part == null) { i++; continue; }
            if (part.startsWith("**") && part.endsWith("**")) {
              nodes.push(<strong key={i}>{part.slice(2, -2)}</strong>);
            } else if (part.startsWith("`") && part.endsWith("`")) {
              nodes.push(
                <code key={i} className="rounded bg-muted px-1 py-0.5 text-xs font-mono">
                  {part.slice(1, -1)}
                </code>
              );
            } else if (part.startsWith("[")) {
              const match = part.match(/\[([^\]]+)\]\(([^)]+)\)/);
              if (match) {
                nodes.push(
                  <a key={i} href={match[2]} className="underline" target="_blank" rel="noreferrer">
                    {match[1]}
                  </a>
                );
              } else {
                nodes.push(part);
              }
            } else if (part) {
              nodes.push(part);
            }
            i++;
          }
          return (
            <span key={lineIdx}>
              {nodes}
              {lineIdx < lines.length - 1 && <br />}
            </span>
          );
        })}
      </span>
    );
  }, [message.content, message.messageType]);

  const isUser = message.senderType === "user";
  const isSystem = message.senderType === "system" || message.messageType === "system";

  if (isSystem) {
    return (
      <div className="my-1 flex justify-center">
        <span className="rounded-full bg-muted px-3 py-0.5 text-[11px] text-muted-foreground">
          {message.content}
        </span>
      </div>
    );
  }

  const agent = !isUser && message.senderId !== "user"
    ? agentsById?.get(message.senderId)
    : undefined;

  const avatarColor = agent?.color ?? ROLE_COLORS[agent?.role ?? "custom"] ?? "#6B7280";
  const avatarEmoji = agent?.avatar ?? ROLE_AVATARS[agent?.role ?? "custom"] ?? "🤖";
  const senderName = agent?.name ?? (isUser ? "You" : message.senderId);

  return (
    <div
      className={cn(
        "group flex gap-2 px-3 py-1",
        isUser ? "flex-row-reverse" : "flex-row"
      )}
      onMouseEnter={() => setShowTime(true)}
      onMouseLeave={() => setShowTime(false)}
    >
      {/* Avatar */}
      {!isUser && showAvatar && (
        <div className="flex-shrink-0 self-end">
          <Avatar className="h-7 w-7">
            <AvatarFallback
              style={{ backgroundColor: avatarColor }}
              className="text-[11px]"
            >
              {avatarEmoji}
            </AvatarFallback>
          </Avatar>
        </div>
      )}

      {/* Bubble */}
      <div className={cn("flex max-w-[75%] flex-col gap-0.5", isUser ? "items-end" : "items-start")}>
        {!isUser && (
          <span className="pl-1 text-[10px] text-muted-foreground">{senderName}</span>
        )}

        {/* Reply indicator */}
        {message.replyToId && (
          <div className="ml-1 border-l-2 border-muted-foreground/40 pl-2 text-[11px] text-muted-foreground italic">
            Replying to a message
          </div>
        )}

        <div
          className={cn(
            "rounded-2xl px-3 py-2 text-sm leading-relaxed",
            isUser
              ? "rounded-tr-sm bg-primary text-primary-foreground"
              : "rounded-tl-sm bg-muted text-foreground",
            message.messageType === "error" && "border border-destructive/40 bg-destructive/10 text-destructive"
          )}
        >
          {message.messageType === "tool_use" && message.metadata ? (
            <div className="space-y-1">
              <div className="text-[11px] font-medium opacity-70">Tool: {String(message.metadata.tool ?? "unknown")}</div>
              <pre className="overflow-x-auto text-xs font-mono opacity-80">
                {typeof message.metadata.input === "string"
                  ? message.metadata.input
                  : JSON.stringify(message.metadata.input, null, 2)}
              </pre>
            </div>
          ) : (
            renderedContent
          )}
        </div>

        {/* Timestamp on hover */}
        <span
          className={cn(
            "px-1 text-[10px] text-muted-foreground transition-opacity",
            showTime ? "opacity-100" : "opacity-0"
          )}
        >
          {formatRelativeTime(message.createdAt)}
        </span>
      </div>
    </div>
  );
});
