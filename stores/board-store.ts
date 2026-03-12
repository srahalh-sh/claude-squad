"use client";

import { create } from 'zustand';
import type { Task, CreateTaskInput, UpdateTaskInput, KanbanColumn } from '@/types/task';

interface BoardStoreState {
  tasks: Task[];
  isLoading: boolean;
  error: string | null;

  fetchTasks: (projectId: string, silent?: boolean) => Promise<void>;
  createTask: (input: CreateTaskInput) => Promise<Task>;
  updateTask: (id: string, updates: UpdateTaskInput) => Promise<Task>;
  deleteTask: (id: string) => Promise<void>;
  moveTask: (id: string, column: KanbanColumn) => Promise<void>;
  assignAgent: (taskId: string, agentId: string | null) => Promise<void>;
}

export const useBoardStore = create<BoardStoreState>()((set, get) => ({
  tasks: [],
  isLoading: false,
  error: null,

  fetchTasks: async (projectId: string, silent = false) => {
    if (!silent) set({ isLoading: true, error: null });
    try {
      const res = await fetch(`/api/tasks?projectId=${encodeURIComponent(projectId)}`);
      if (!res.ok) throw new Error(`Failed to fetch tasks: ${res.status}`);
      const data = await res.json();
      set({ tasks: data.tasks, isLoading: false });
    } catch (err) {
      if (!silent) set({ error: String(err), isLoading: false });
    }
  },

  createTask: async (input: CreateTaskInput) => {
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error ?? 'Failed to create task');
    }
    const { task } = await res.json();
    set((s) => ({ tasks: [...s.tasks, task] }));
    return task;
  },

  updateTask: async (id: string, updates: UpdateTaskInput) => {
    // Optimistic update
    const prev = get().tasks;
    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? 'Failed to update task');
      }
      const { task } = await res.json();
      set((s) => ({
        tasks: s.tasks.map((t) => (t.id === id ? task : t)),
      }));
      return task;
    } catch (err) {
      set({ tasks: prev });
      throw err;
    }
  },

  deleteTask: async (id: string) => {
    // Optimistic removal
    const prev = get().tasks;
    set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        set({ tasks: prev });
        throw new Error(data.error ?? 'Failed to delete task');
      }
    } catch (err) {
      set({ tasks: prev });
      throw err;
    }
  },

  moveTask: async (id: string, column: KanbanColumn) => {
    // Get task before optimistic update so we have projectId
    const taskBefore = get().tasks.find((t) => t.id === id);

    // Optimistic update
    const prev = get().tasks;
    set((s) => ({
      tasks: s.tasks.map((t) =>
        t.id === id ? { ...t, column, updatedAt: Date.now() } : t
      ),
    }));
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ column }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? 'Failed to move task');
      }
      const { task } = await res.json();
      set((s) => ({
        tasks: s.tasks.map((t) => (t.id === id ? task : t)),
      }));

      // Auto-trigger execution when moved to in_progress
      if (column === 'in_progress' && task.assignedAgentId) {
        fetch(`/api/tasks/${id}/execute`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }).catch((err) => console.error('Auto-execute failed:', err));
      }

      // Notify when moved to in_review
      if (column === 'in_review') {
        // TODO: emit notification via eventBus when client-side notification system is available
        console.log(`[board-store] Task ${id} moved to in_review - notify reviewers`);
      }

      // Background refetch after 2s to sync any server-side state changes
      if (taskBefore?.projectId) {
        setTimeout(() => get().fetchTasks(taskBefore.projectId, true), 2000);
      }
    } catch (err) {
      set({ tasks: prev });
      throw err;
    }
  },

  assignAgent: async (taskId: string, agentId: string | null) => {
    // Optimistic update
    const prev = get().tasks;
    set((s) => ({
      tasks: s.tasks.map((t) =>
        t.id === taskId ? { ...t, assignedAgentId: agentId, updatedAt: Date.now() } : t
      ),
    }));
    try {
      const res = await fetch(`/api/tasks/${taskId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? 'Failed to assign agent');
      }
      const { task } = await res.json();
      set((s) => ({
        tasks: s.tasks.map((t) => (t.id === taskId ? task : t)),
      }));
    } catch (err) {
      set({ tasks: prev });
      throw err;
    }
  },
}));
