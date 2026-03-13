"use client";

import { useState, useEffect, useRef } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  pointerWithin,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { KanbanColumn } from "./kanban-column";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";
import type { Task, KanbanColumn as KanbanColumnType, TaskPriority } from "@/types/task";
import { COLUMN_LABELS } from "@/types/task";
import { useBoardStore } from "@/stores/board-store";
import { useProjectStore } from "@/stores/project-store";
import { JiraImportDialog } from "./jira-import-dialog";

const COLUMNS: KanbanColumnType[] = ["todo", "in_progress", "in_review", "done"];

interface NewTaskForm {
  title: string;
  description: string;
  priority: TaskPriority;
  labels: string;
}

const DEFAULT_FORM: NewTaskForm = {
  title: "",
  description: "",
  priority: "medium",
  labels: "",
};

export function KanbanBoard() {
  const { tasks, isLoading, error, fetchTasks, createTask, moveTask } = useBoardStore();
  const activeProjectId = useProjectStore((s) => s.activeProjectId);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const isDragging = useRef(false);
  const originalColumn = useRef<KanbanColumnType | null>(null);

  // Robust collision: pointer-within first, fall back to closestCorners
  const collisionDetection: CollisionDetection = (args) => {
    const pw = pointerWithin(args);
    if (pw.length > 0) return pw;
    return closestCorners(args);
  };
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<NewTaskForm>(DEFAULT_FORM);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (activeProjectId) {
      fetchTasks(activeProjectId);
      const interval = setInterval(() => {
        if (!isDragging.current) fetchTasks(activeProjectId, true);
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [activeProjectId, fetchTasks]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const getColumnTasks = (column: KanbanColumnType) =>
    tasks.filter((t) => t.column === column).sort((a, b) => a.orderIndex - b.orderIndex);

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // If dropped on itself, ignore
    if (overId === activeId) return;

    const targetColumn = COLUMNS.includes(overId as KanbanColumnType)
      ? (overId as KanbanColumnType)
      : tasks.find((t) => t.id === overId)?.column;

    if (!targetColumn) return;

    // Optimistic store update for visual preview
    useBoardStore.setState((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === activeId && t.column !== targetColumn
          ? { ...t, column: targetColumn }
          : t
      ),
    }));
  };

  const handleDragStart = (event: DragStartEvent) => {
    const task = tasks.find((t) => t.id === event.active.id);
    if (task) {
      setActiveTask(task);
      isDragging.current = true;
      originalColumn.current = task.column;
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);
    isDragging.current = false;

    const origin = originalColumn.current;
    originalColumn.current = null;

    if (!activeProjectId || !origin) return;

    // handleDragOver already moved the task in the store — read where it ended up
    const currentColumn = useBoardStore.getState().tasks.find((t) => t.id === active.id)?.column;
    if (!currentColumn || currentColumn === origin) return;

    moveTask(active.id as string, currentColumn);
  };

  const handleDragCancel = () => {
    const origin = originalColumn.current;
    const taskId = activeTask?.id;
    // Revert store if drag cancelled mid-move
    if (taskId && origin) {
      useBoardStore.setState((state) => ({
        tasks: state.tasks.map((t) =>
          t.id === taskId ? { ...t, column: origin } : t
        ),
      }));
    }
    isDragging.current = false;
    setActiveTask(null);
    originalColumn.current = null;
  };

  const handleOpenDialog = () => {
    setForm(DEFAULT_FORM);
    setDialogOpen(true);
  };

  const handleCreateTask = async () => {
    if (!form.title.trim() || !activeProjectId) return;
    setCreating(true);
    try {
      const labels = form.labels
        .split(",")
        .map((l) => l.trim())
        .filter(Boolean);
      await createTask({
        projectId: activeProjectId,
        title: form.title.trim(),
        description: form.description.replace(/<[^>]*>/g, "").trim() ? form.description : undefined,
        priority: form.priority,
        labels,
      });
      setDialogOpen(false);
      setForm(DEFAULT_FORM);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* Board header */}
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Board</h1>
        <div className="flex items-center gap-2">
          <JiraImportDialog projectId={activeProjectId} />
          <Button size="sm" className="gap-1.5" onClick={handleOpenDialog} disabled={!activeProjectId}>
            <Plus className="h-3.5 w-3.5" />
            New Task
          </Button>
        </div>
      </div>

      {/* Loading / error states */}
      {isLoading && tasks.length === 0 && (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          Loading tasks...
        </div>
      )}
      {error && (
        <div className="mb-3 rounded border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}

      {!activeProjectId && !isLoading && (
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          Select a project to view the board
        </div>
      )}

      {/* Kanban columns */}
      {activeProjectId && (
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div className="grid flex-1 grid-cols-4 gap-4">
            {COLUMNS.map((column) => (
              <KanbanColumn
                key={column}
                id={column}
                title={COLUMN_LABELS[column]}
                tasks={getColumnTasks(column)}
                count={getColumnTasks(column).length}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTask ? (
              <div className="cursor-grabbing rounded-md border border-primary/50 bg-card p-3 shadow-xl opacity-90 rotate-1 w-64">
                <p className="text-sm font-medium truncate">{activeTask.title}</p>
                {activeTask.description && (
                  <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{activeTask.description}</p>
                )}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* New Task Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>New Task</DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <label className="text-sm font-medium">Title *</label>
              <Input
                placeholder="Task title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                onKeyDown={(e) => e.key === "Enter" && handleCreateTask()}
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium">Description</label>
              <RichTextEditor
                value={form.description}
                onChange={(v) => setForm((f) => ({ ...f, description: v }))}
                placeholder="Optional description"
                minHeight="160px"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium">Priority</label>
              <Select
                value={form.priority}
                onValueChange={(v) => setForm((f) => ({ ...f, priority: v as TaskPriority }))}
              >
                <SelectTrigger>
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

            <div className="space-y-1">
              <label className="text-sm font-medium">Labels</label>
              <Input
                placeholder="Comma separated: frontend, auth, bug"
                value={form.labels}
                onChange={(e) => setForm((f) => ({ ...f, labels: e.target.value }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button onClick={handleCreateTask} disabled={!form.title.trim() || creating}>
              {creating ? "Creating..." : "Create Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
