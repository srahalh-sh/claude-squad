"use client";

import React, { useRef, useState, useCallback, useEffect } from "react";
import { Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { ChatRoomView } from "@/components/chat/chat-room-view";
import { AgentConsole } from "@/components/agents/agent-console";
import { ROLE_AVATARS, ROLE_COLORS } from "@/types/agent";
import type { ChatRoom } from "@/types/chat";
import type { Agent } from "@/types/agent";

interface SplitChatConsoleProps {
  room: ChatRoom;
  agents: Agent[];
}

const MIN_CONSOLE_HEIGHT = 120;
const DEFAULT_CONSOLE_HEIGHT = 280;

export function SplitChatConsole({ room, agents }: SplitChatConsoleProps) {
  const [showChat, setShowChat] = useState(true);
  const [showConsole, setShowConsole] = useState(true);
  const [consoleHeight, setConsoleHeight] = useState(DEFAULT_CONSOLE_HEIGHT);
  const [activeTab, setActiveTab] = useState<string>("");
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const dragStartY = useRef(0);
  const dragStartHeight = useRef(0);

  const agentParticipants = agents.filter((a) =>
    room.participantIds.includes(a.id)
  );
  const isIndividual = room.type === "individual";
  const consoleAgentId =
    isIndividual && agentParticipants.length > 0
      ? agentParticipants[0].id
      : (activeTab || agentParticipants[0]?.id) ?? "";

  // Set default active tab for group rooms
  useEffect(() => {
    if (!isIndividual && agentParticipants.length > 0 && !activeTab) {
      setActiveTab(agentParticipants[0].id);
    }
  }, [isIndividual, agentParticipants, activeTab]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    dragStartY.current = e.clientY;
    dragStartHeight.current = consoleHeight;

    const handleMouseMove = (ev: MouseEvent) => {
      if (!isDragging.current) return;
      const delta = dragStartY.current - ev.clientY;
      const containerH = containerRef.current?.clientHeight ?? 800;
      const maxHeight = containerH * 0.6;
      setConsoleHeight(
        Math.max(MIN_CONSOLE_HEIGHT, Math.min(maxHeight, dragStartHeight.current + delta))
      );
    };

    const handleMouseUp = () => {
      isDragging.current = false;
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  }, [consoleHeight]);

  const toggleConsole = () => {
    if (showConsole && !showChat) return; // can't hide last panel
    setShowConsole((v) => !v);
  };

  const toggleChat = () => {
    if (showChat && !showConsole) return; // can't hide last panel
    setShowChat((v) => !v);
  };

  const headerActions = (
    <Button
      variant="ghost"
      size="sm"
      className="h-6 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
      onClick={toggleConsole}
      title={showConsole ? "Hide console" : "Show console"}
    >
      <Terminal className="h-3 w-3" />
      {showConsole ? "Hide Console" : "Console"}
    </Button>
  );

  return (
    <div ref={containerRef} className="flex h-full flex-col overflow-hidden">
      {/* Chat section */}
      {showChat && (
        <div
          className={cn(
            "min-h-0 overflow-hidden",
            showConsole ? "flex-1" : "flex-1"
          )}
        >
          <ChatRoomView room={room} agents={agents} headerActions={headerActions} />
        </div>
      )}

      {/* Drag handle */}
      {showChat && showConsole && (
        <div
          className="h-1 cursor-row-resize bg-border hover:bg-primary/50 transition-colors flex-shrink-0"
          onMouseDown={handleMouseDown}
        />
      )}

      {/* Console section */}
      {showConsole && (
        <div
          className="flex flex-col overflow-hidden flex-shrink-0 border-t border-border"
          style={showChat ? { height: consoleHeight } : { flex: 1 }}
        >
          {/* Console header */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-zinc-950 border-b border-zinc-800 flex-shrink-0">
            {isIndividual ? (
              /* Individual agent header */
              agentParticipants[0] && (
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Avatar className="h-5 w-5 flex-shrink-0">
                    <AvatarFallback
                      style={{
                        backgroundColor:
                          agentParticipants[0].color ??
                          ROLE_COLORS[agentParticipants[0].role] ??
                          "#6B7280",
                      }}
                      className="text-[9px]"
                    >
                      {agentParticipants[0].avatar ??
                        ROLE_AVATARS[agentParticipants[0].role] ??
                        "🤖"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate text-xs text-zinc-300 font-medium">
                    {agentParticipants[0].name}
                  </span>
                </div>
              )
            ) : (
              /* Group tabs */
              <div className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto">
                {agentParticipants.map((agent) => (
                  <button
                    key={agent.id}
                    onClick={() => setActiveTab(agent.id)}
                    className={cn(
                      "flex items-center gap-1.5 rounded px-2 py-0.5 text-xs whitespace-nowrap transition-colors",
                      activeTab === agent.id
                        ? "bg-zinc-700 text-zinc-100"
                        : "text-zinc-500 hover:text-zinc-300"
                    )}
                  >
                    <Avatar className="h-4 w-4 flex-shrink-0">
                      <AvatarFallback
                        style={{
                          backgroundColor:
                            agent.color ??
                            ROLE_COLORS[agent.role] ??
                            "#6B7280",
                        }}
                        className="text-[8px]"
                      >
                        {agent.avatar ?? ROLE_AVATARS[agent.role] ?? "🤖"}
                      </AvatarFallback>
                    </Avatar>
                    {agent.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 ml-auto flex-shrink-0">
              {!showChat && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 px-1.5 text-[10px] text-zinc-500 hover:text-zinc-300"
                  onClick={toggleChat}
                >
                  Show Chat
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-5 px-1.5 text-[10px] text-zinc-500 hover:text-zinc-300"
                onClick={toggleConsole}
              >
                ▼ Hide
              </Button>
            </div>
          </div>

          {/* Console content */}
          <div className="flex-1 overflow-hidden p-2 bg-zinc-950">
            {consoleAgentId && (
              <AgentConsole agentId={consoleAgentId} />
            )}
          </div>
        </div>
      )}

      {/* Show chat ribbon when chat is hidden */}
      {!showChat && showConsole && (
        <div className="flex items-center justify-center border-t border-border py-1 bg-muted/30">
          <Button
            variant="ghost"
            size="sm"
            className="h-5 text-[10px] text-muted-foreground hover:text-foreground"
            onClick={toggleChat}
          >
            ▲ Show Chat
          </Button>
        </div>
      )}
    </div>
  );
}
