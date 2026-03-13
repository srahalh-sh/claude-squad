"use client";

import { useState, useCallback } from "react";
import { Bot, Users, Plus, Loader2, X, Trash2, Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useAgentStore } from "@/stores/agent-store";
import { useChatStore } from "@/stores/chat-store";
import { useChatRooms, useCreateRoom } from "@/hooks/use-chat";
import { useAgents } from "@/hooks/use-agents";
import { ChatRoomView } from "@/components/chat/chat-room-view";
import { SplitChatConsole } from "@/components/chat/split-chat-console";
import { ROLE_AVATARS, ROLE_COLORS } from "@/types/agent";
import type { Agent } from "@/types/agent";
import type { ChatRoom } from "@/types/chat";

function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-medium min-w-[18px] h-[18px] px-1 flex-shrink-0">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function AgentListItem({
  agent,
  isActive,
  onClick,
  status,
  unreadCount,
}: {
  agent: Agent;
  isActive: boolean;
  onClick: () => void;
  status: string;
  unreadCount: number;
}) {
  return (
    <button
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent",
        isActive && "bg-accent"
      )}
      onClick={onClick}
    >
      <Avatar className="h-8 w-8 flex-shrink-0">
        <AvatarFallback
          style={{
            backgroundColor: agent.color ?? ROLE_COLORS[agent.role] ?? "#6B7280",
          }}
          className="text-sm"
        >
          {agent.avatar ?? ROLE_AVATARS[agent.role] ?? "🤖"}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 overflow-hidden">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{agent.name}</span>
          <div
            className={cn(
              "h-2 w-2 flex-shrink-0 rounded-full",
              status === "running"
                ? "bg-green-500"
                : status === "error"
                  ? "bg-red-500"
                  : "bg-muted-foreground/30"
            )}
          />
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {agent.description ?? agent.role}
        </p>
      </div>
      <UnreadBadge count={unreadCount} />
    </button>
  );
}

function GroupRoomItem({
  room,
  isActive,
  onClick,
  onDelete,
  unreadCount,
}: {
  room: ChatRoom;
  isActive: boolean;
  onClick: () => void;
  onDelete: () => void;
  unreadCount: number;
}) {
  return (
    <div
      className={cn(
        "group flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent",
        isActive && "bg-accent"
      )}
    >
      <button className="flex flex-1 items-center gap-3 overflow-hidden" onClick={onClick}>
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-muted text-base">
          <Users className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex-1 overflow-hidden">
          <p className="truncate font-medium">{room.name}</p>
          <p className="text-xs text-muted-foreground">
            {room.participantIds.length} participants
          </p>
        </div>
        <UnreadBadge count={unreadCount} />
      </button>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="hidden rounded p-1 text-muted-foreground hover:text-destructive group-hover:block"
        title="Delete group"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ChatPanel() {
  const { data: fetchedAgents = [], isLoading: agentsLoading } = useAgents();
  const agents = fetchedAgents;
  const [activeTab, setActiveTab] = useState("agents");
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedAgentIds, setSelectedAgentIds] = useState<string[]>([]);

  const activeRoomId = useChatStore((s) => s.activeRoomId);
  const setActiveRoom = useChatStore((s) => s.setActiveRoom);
  const rooms = useChatStore((s) => s.rooms);
  const deleteRoom = useChatStore((s) => s.deleteRoom);
  const clearMessages = useChatStore((s) => s.clearMessages);
  const unreadByRoom = useChatStore((s) => s.unreadByRoom);
  const runtimeStates = useAgentStore((s) => s.runtimeStates);

  useChatRooms();
  const createRoomMutation = useCreateRoom();

  const groupRooms = rooms.filter((r) => r.type === "group" || r.type === "task");
  const individualRooms = rooms.filter((r) => r.type === "individual");

  // Find or open an individual room for an agent
  const openAgentRoom = async (agent: Agent) => {
    // Look for existing room
    const existing = individualRooms.find((r) => r.participantIds.includes(agent.id));
    if (existing) {
      setActiveRoom(existing.id);
      return;
    }

    // Create new individual room
    try {
      const room = await createRoomMutation.mutateAsync({
        name: agent.name,
        type: "individual",
        participantIds: [agent.id],
      });
      setActiveRoom(room.id);
    } catch {
      console.error("Failed to create room");
    }
  };

  const activeRoom = activeRoomId ? rooms.find((r) => r.id === activeRoomId) : null;

  const handleCreateGroup = async () => {
    if (!groupName.trim() || selectedAgentIds.length === 0) return;
    try {
      const room = await createRoomMutation.mutateAsync({
        name: groupName.trim(),
        type: "group",
        participantIds: selectedAgentIds,
      });
      setActiveRoom(room.id);
      setShowCreateGroup(false);
      setGroupName("");
      setSelectedAgentIds([]);
      setActiveTab("groups");
    } catch {
      console.error("Failed to create group");
    }
  };

  const toggleAgentSelection = (agentId: string) => {
    setSelectedAgentIds((ids) =>
      ids.includes(agentId) ? ids.filter((id) => id !== agentId) : [...ids, agentId]
    );
  };

  return (
    <>
      <aside className="flex h-full w-full flex-col border-l border-border bg-background">
        {activeRoom ? (
          /* Active chat room view */
          <div className="flex h-full flex-col">
            <div className="flex h-14 items-center gap-2 border-b border-border px-4">
              <button
                onClick={() => setActiveRoom(null)}
                className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                title="Back to list"
              >
                <X className="h-4 w-4" />
              </button>
              <span className="flex-1 truncate text-sm font-medium">
                {activeRoom?.name}
              </span>
              <button
                onClick={async () => { if (activeRoomId) await clearMessages(activeRoomId); }}
                className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                title="Clear messages"
              >
                <Eraser className="h-4 w-4" />
              </button>
              <button
                onClick={async () => {
                  if (activeRoomId) {
                    await deleteRoom(activeRoomId);
                  }
                }}
                className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-destructive"
                title="Delete chat"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <SplitChatConsole room={activeRoom} agents={agents} />
            </div>
          </div>
        ) : (
          /* Room list tabs */
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="flex h-full flex-col"
          >
            <div className="flex h-14 items-center border-b border-border px-4">
              <TabsList className="w-full">
                <TabsTrigger value="agents" className="flex-1 gap-1.5">
                  <Bot className="h-3.5 w-3.5" />
                  Agents
                </TabsTrigger>
                <TabsTrigger value="groups" className="flex-1 gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  Groups
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="agents" className="mt-0 flex-1 overflow-hidden">
              <ScrollArea className="h-full">
                <div className="space-y-0.5 p-2">
                  {agentsLoading ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground">
                      <Loader2 className="mb-2 h-6 w-6 animate-spin" />
                      <p className="text-xs">Loading agents...</p>
                    </div>
                  ) : agents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground">
                      <Bot className="mb-2 h-8 w-8" />
                      <p>No agents configured yet</p>
                      <p className="text-xs">Go to Agents to set them up</p>
                    </div>
                  ) : (
                    agents.map((agent) => {
                      const agentRoom = individualRooms.find(
                        (r) => r.participantIds.includes(agent.id)
                      );
                      const agentUnread = agentRoom ? (unreadByRoom.get(agentRoom.id) ?? 0) : 0;
                      const agentStatus = runtimeStates.get(agent.id)?.status ?? 'idle';
                      return (
                        <AgentListItem
                          key={agent.id}
                          agent={agent}
                          isActive={false}
                          onClick={() => openAgentRoom(agent)}
                          status={agentStatus}
                          unreadCount={agentUnread}
                        />
                      );
                    })
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="groups" className="mt-0 flex-1 overflow-hidden">
              <div className="flex h-full flex-col">
                <div className="p-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-1.5"
                    onClick={() => setShowCreateGroup(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New group chat
                  </Button>
                </div>
                <ScrollArea className="flex-1">
                  <div className="space-y-0.5 px-2 pb-2">
                    {groupRooms.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 text-center text-sm text-muted-foreground">
                        <Users className="mb-2 h-8 w-8" />
                        <p>No group chats yet</p>
                      </div>
                    ) : (
                      groupRooms.map((room) => (
                        <GroupRoomItem
                          key={room.id}
                          room={room}
                          isActive={activeRoomId === room.id}
                          onClick={() => setActiveRoom(room.id)}
                          onDelete={() => deleteRoom(room.id)}
                          unreadCount={unreadByRoom.get(room.id) ?? 0}
                        />
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
            </TabsContent>
          </Tabs>
        )}
      </aside>

      {/* Create group dialog */}
      <Dialog open={showCreateGroup} onOpenChange={setShowCreateGroup}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New group chat</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Group name</label>
              <Input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g. Frontend team"
                autoFocus
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                Select agents ({selectedAgentIds.length} selected)
              </label>
              <ScrollArea className="h-48 rounded-md border border-border">
                <div className="space-y-0.5 p-1">
                  {agents.map((agent) => {
                    const selected = selectedAgentIds.includes(agent.id);
                    return (
                      <button
                        key={agent.id}
                        onClick={() => toggleAgentSelection(agent.id)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent",
                          selected && "bg-accent"
                        )}
                      >
                        <Avatar className="h-6 w-6 flex-shrink-0">
                          <AvatarFallback
                            style={{
                              backgroundColor:
                                agent.color ?? ROLE_COLORS[agent.role] ?? "#6B7280",
                            }}
                            className="text-[10px]"
                          >
                            {agent.avatar ?? ROLE_AVATARS[agent.role] ?? "🤖"}
                          </AvatarFallback>
                        </Avatar>
                        <span className="flex-1 truncate">{agent.name}</span>
                        {selected && (
                          <div className="h-2 w-2 rounded-full bg-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateGroup(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateGroup}
              disabled={
                !groupName.trim() ||
                selectedAgentIds.length === 0 ||
                createRoomMutation.isPending
              }
            >
              {createRoomMutation.isPending && (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              )}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
