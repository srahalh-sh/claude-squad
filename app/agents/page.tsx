"use client";

import { useState } from "react";
import { Bot, Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ROLE_AVATARS, ROLE_COLORS, ROLE_LABELS } from "@/types/agent";
import type { Agent, CreateAgentInput, UpdateAgentInput } from "@/types/agent";
import { AgentEditor } from "@/components/agents/agent-editor";
import {
  useAgents,
  useCreateAgent,
  useUpdateAgent,
  useDeleteAgent,
} from "@/hooks/use-agents";

type DialogState =
  | { type: "closed" }
  | { type: "create" }
  | { type: "edit"; agent: Agent };

function AgentStatusDot({ isActive }: { isActive: boolean }) {
  return (
    <span
      className="inline-block h-2 w-2 rounded-full"
      style={{ backgroundColor: isActive ? "#10B981" : "#6B7280" }}
      title={isActive ? "Active" : "Inactive"}
    />
  );
}

export default function AgentsPage() {
  const { data: agents = [], isLoading } = useAgents();
  const createAgent = useCreateAgent();
  const updateAgent = useUpdateAgent();
  const deleteAgent = useDeleteAgent();

  const [dialog, setDialog] = useState<DialogState>({ type: "closed" });

  function handleCreate(data: CreateAgentInput | UpdateAgentInput) {
    createAgent.mutate(data as CreateAgentInput, {
      onSuccess: () => setDialog({ type: "closed" }),
    });
  }

  function handleUpdate(data: CreateAgentInput | UpdateAgentInput) {
    if (dialog.type !== "edit") return;
    updateAgent.mutate(
      { id: dialog.agent.id, data: data as UpdateAgentInput },
      { onSuccess: () => setDialog({ type: "closed" }) }
    );
  }

  function handleDelete() {
    if (dialog.type !== "edit") return;
    deleteAgent.mutate(dialog.agent.id, {
      onSuccess: () => setDialog({ type: "closed" }),
    });
  }

  return (
    <div className="h-full p-6">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Agents</h1>
          <p className="text-sm text-muted-foreground">
            Manage your autonomous development agents
          </p>
        </div>
        <Button
          className="gap-2"
          onClick={() => setDialog({ type: "create" })}
        >
          <Plus className="h-4 w-4" />
          New Agent
        </Button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Loader2 className="mb-4 h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading agents...</p>
        </div>
      ) : agents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Bot className="mb-4 h-12 w-12 text-muted-foreground" />
          <h2 className="text-lg font-semibold">No agents yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create your first agent to get started
          </p>
          <Button
            className="mt-4 gap-2"
            onClick={() => setDialog({ type: "create" })}
          >
            <Plus className="h-4 w-4" />
            New Agent
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {agents.map((agent) => (
            <Card
              key={agent.id}
              className="cursor-pointer transition-colors hover:border-primary/50"
              onClick={() => setDialog({ type: "edit", agent })}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback
                      style={{
                        backgroundColor:
                          agent.color || ROLE_COLORS[agent.role] || "#6B7280",
                      }}
                      className="text-lg"
                    >
                      {agent.avatar || ROLE_AVATARS[agent.role] || "🤖"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <CardTitle className="truncate text-base">
                        {agent.name}
                      </CardTitle>
                      <AgentStatusDot isActive={agent.isActive} />
                    </div>
                    <Badge variant="outline" className="mt-0.5 text-[10px]">
                      {ROLE_LABELS[agent.role] || agent.role}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {agent.description || "No description"}
                </p>
                <div className="mt-2 text-xs text-muted-foreground">
                  {agent.model === "opus"
                    ? "Claude Opus"
                    : agent.model === "sonnet"
                    ? "Claude Sonnet"
                    : "Claude Haiku"}
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {agent.capabilities.slice(0, 3).map((cap) => (
                    <Badge
                      key={cap}
                      variant="secondary"
                      className="text-[10px]"
                    >
                      {cap}
                    </Badge>
                  ))}
                  {agent.capabilities.length > 3 && (
                    <Badge variant="secondary" className="text-[10px]">
                      +{agent.capabilities.length - 3}
                    </Badge>
                  )}
                </div>
                {agent.isBuiltIn && (
                  <div className="mt-2">
                    <Badge variant="outline" className="text-[10px] text-muted-foreground">
                      built-in
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog
        open={dialog.type === "create"}
        onOpenChange={(open) => !open && setDialog({ type: "closed" })}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Agent</DialogTitle>
          </DialogHeader>
          <AgentEditor
            mode="create"
            onSave={handleCreate}
            onCancel={() => setDialog({ type: "closed" })}
            isSaving={createAgent.isPending}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={dialog.type === "edit"}
        onOpenChange={(open) => !open && setDialog({ type: "closed" })}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {dialog.type === "edit" ? dialog.agent.name : ""}
            </DialogTitle>
          </DialogHeader>
          {dialog.type === "edit" && (
            <AgentEditor
              mode="edit"
              agent={dialog.agent}
              onSave={handleUpdate}
              onDelete={handleDelete}
              onCancel={() => setDialog({ type: "closed" })}
              isSaving={updateAgent.isPending}
              isDeleting={deleteAgent.isPending}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
