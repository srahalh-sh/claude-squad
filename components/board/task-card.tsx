"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, ExternalLink, Pencil, Trash2, Check, UserPlus, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useAgentStore } from "@/stores/agent-store";
import { useBoardStore } from "@/stores/board-store";
import { AgentConsole } from "@/components/agents/agent-console";
import { ROLE_AVATARS, ROLE_COLORS } from "@/types/agent";
import type { Task, TaskPriority } from "@/types/task";

interface TaskCardProps {
  task: Task;
  isDragging?: boolean;
}

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  critical: "bg-red-500 text-white",
  high: "bg-orange-500 text-white",
  medium: "bg-yellow-500 text-black",
  low: "bg-muted text-muted-foreground",
};

export function TaskCard({ task, isDragging = false }: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({ id: task.id });

  const { agents } = useAgentStore();
  const { updateTask, deleteTask, assignAgent } = useBoardStore();
  const assignedAgent = agents.find((a) => a.id === task.assignedAgentId);

  // Edit state
  const [showEdit, setShowEdit] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editDescription, setEditDescription] = useState(task.description ?? "");
  const [editPriority, setEditPriority] = useState<TaskPriority>(task.priority);
  const [editLabels, setEditLabels] = useState(Array.isArray(task.labels) ? task.labels.join(", ") : "");
  const [isSaving, setIsSaving] = useState(false);

  // Delete state
  const [showDelete, setShowDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Console state
  const [showConsole, setShowConsole] = useState(false);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const openEdit = () => {
    setEditTitle(task.title);
    setEditDescription(task.description ?? "");
    setEditPriority(task.priority);
    setEditLabels(Array.isArray(task.labels) ? task.labels.join(", ") : "");
    setShowEdit(true);
  };

  const handleSave = async () => {
    if (!editTitle.trim()) return;
    setIsSaving(true);
    try {
      await updateTask(task.id, {
        title: editTitle.trim(),
        description: editDescription.replace(/<[^>]*>/g, "").trim() ? editDescription : undefined,
        priority: editPriority,
        labels: editLabels
          .split(",")
          .map((l) => l.trim())
          .filter(Boolean),
      });
      setShowEdit(false);
    } catch (err) {
      console.error("Failed to update task:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteTask(task.id);
      setShowDelete(false);
    } catch (err) {
      console.error("Failed to delete task:", err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAssignAgent = async (agentId: string | null) => {
    try {
      await assignAgent(task.id, agentId);
    } catch (err) {
      console.error("Failed to assign agent:", err);
    }
  };

  return (
    <>
      <div
        ref={isDragging ? undefined : setNodeRef}
        style={isDragging ? undefined : style}
        {...(isDragging ? {} : attributes)}
        {...(isDragging ? {} : listeners)}
        className={cn(
          "group rounded-md border border-border bg-card p-3 shadow-sm transition-all hover:border-primary/30 hover:shadow-md",
          isDragging ? "cursor-grabbing shadow-xl rotate-2 opacity-90" : "cursor-grab active:cursor-grabbing",
          isSortableDragging && "opacity-40",
        )}
      >
        {/* Header: grip + priority + jira key + hover actions */}
        <div className="mb-2 flex items-center gap-1.5">
          <GripVertical className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          <Badge
            className={cn(
              "h-4 px-1 text-[9px] font-bold uppercase",
              PRIORITY_COLORS[task.priority]
            )}
          >
            {task.priority}
          </Badge>
          <span className="text-[10px] font-mono text-muted-foreground/60" title={`Internal ID: ${task.id}`}>
            #{task.id.slice(0, 8)}
          </span>
          {task.jiraKey && (
            <span className="flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground">
              · {task.jiraKey}
              <ExternalLink className="h-2.5 w-2.5" />
            </span>
          )}

          {/* Edit + Delete + Console - visible on hover */}
          <div className="ml-auto flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
            {assignedAgent && (
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); setShowConsole(true); }}
                className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                title="View agent console"
              >
                <Terminal className="h-3 w-3" />
              </button>
            )}
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); openEdit(); }}
              className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              title="Edit task"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); setShowDelete(true); }}
              className="rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              title="Delete task"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Title */}
        <h3 className="text-sm font-medium leading-snug">{task.title}</h3>

        {/* Footer: labels + agent assignment */}
        <div className="mt-2.5 flex items-center justify-between">
          <div className="flex flex-wrap gap-1">
            {(Array.isArray(task.labels) ? task.labels : []).slice(0, 2).map((label) => (
              <Badge key={label} variant="outline" className="h-4 px-1.5 text-[9px]">
                {label}
              </Badge>
            ))}
          </div>

          {/* Agent assignment popover */}
          <Popover>
            <PopoverTrigger
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center focus:outline-none"
              title={assignedAgent ? `Assigned: ${assignedAgent.name}` : "Assign agent"}
            >
              {assignedAgent ? (
                <Avatar className="h-6 w-6 ring-1 ring-transparent transition-all hover:ring-primary">
                  <AvatarFallback
                    style={{
                      backgroundColor: assignedAgent.color ?? ROLE_COLORS[assignedAgent.role] ?? "#6B7280",
                      fontSize: "10px",
                    }}
                  >
                    {assignedAgent.avatar ?? ROLE_AVATARS[assignedAgent.role] ?? "🤖"}
                  </AvatarFallback>
                </Avatar>
              ) : (
                <div className="flex h-6 w-6 items-center justify-center rounded-full border border-dashed border-muted-foreground/30 transition-colors hover:border-primary/50">
                  <UserPlus className="h-3 w-3 text-muted-foreground/50" />
                </div>
              )}
            </PopoverTrigger>
            <PopoverContent className="w-52 p-1" align="end" side="top">
              <p className="px-2 py-1 text-[10px] font-semibold uppercase text-muted-foreground">
                Assign Agent
              </p>
              {assignedAgent && (
                <button
                  onClick={() => handleAssignAgent(null)}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent"
                >
                  Unassign
                </button>
              )}
              {agents.map((agent) => (
                <button
                  key={agent.id}
                  onClick={() => handleAssignAgent(agent.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent",
                    agent.id === task.assignedAgentId && "bg-accent"
                  )}
                >
                  <Avatar className="h-5 w-5 flex-shrink-0">
                    <AvatarFallback
                      style={{
                        backgroundColor: agent.color ?? ROLE_COLORS[agent.role] ?? "#6B7280",
                        fontSize: "9px",
                      }}
                    >
                      {agent.avatar ?? ROLE_AVATARS[agent.role] ?? "🤖"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex-1 truncate text-left">{agent.name}</span>
                  {agent.id === task.assignedAgentId && (
                    <Check className="h-3 w-3 flex-shrink-0 text-primary" />
                  )}
                </button>
              ))}
              {agents.length === 0 && (
                <p className="px-2 py-2 text-xs text-muted-foreground">No agents configured</p>
              )}
            </PopoverContent>
          </Popover>
        </div>

        {/* PR indicator */}
        {task.githubPrUrl && (
          <div className="mt-2 flex items-center gap-1 text-[10px] text-green-600">
            <span>PR #{task.githubPrNumber}</span>
          </div>
        )}
      </div>

      {/* Edit Dialog */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <label className="mb-1 block text-sm font-medium">Title</label>
              <Input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder="Task title"
                autoFocus
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Description</label>
              <RichTextEditor
                value={editDescription}
                onChange={setEditDescription}
                placeholder="Task description (optional)"
                minHeight="180px"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Priority</label>
              <Select value={editPriority} onValueChange={(v) => setEditPriority(v as TaskPriority)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="critical">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Labels</label>
              <Input
                value={editLabels}
                onChange={(e) => setEditLabels(e.target.value)}
                placeholder="frontend, auth, bug (comma-separated)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEdit(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={!editTitle.trim() || isSaving}>
              {isSaving ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Agent Console Dialog */}
      {assignedAgent && (
        <Dialog open={showConsole} onOpenChange={setShowConsole}>
          <DialogContent className="sm:max-w-4xl">
            <DialogHeader>
              <DialogTitle>Agent Console — {assignedAgent.name}</DialogTitle>
            </DialogHeader>
            <AgentConsole agentId={assignedAgent.id} />
          </DialogContent>
        </Dialog>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDelete} onOpenChange={setShowDelete}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Task</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete{" "}
            <span className="font-medium text-foreground">"{task.title}"</span>?
            This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDelete(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
