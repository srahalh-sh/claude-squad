"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Task, CreateTaskInput, UpdateTaskInput, KanbanColumn } from '@/types/task';

const tasksKey = (projectId: string) => ['tasks', projectId] as const;

async function fetchTasks(projectId: string): Promise<Task[]> {
  const res = await fetch(`/api/tasks?projectId=${encodeURIComponent(projectId)}`);
  if (!res.ok) throw new Error('Failed to fetch tasks');
  const data = await res.json();
  return data.tasks;
}

async function createTaskApi(input: CreateTaskInput): Promise<Task> {
  const res = await fetch('/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Failed to create task');
  }
  const data = await res.json();
  return data.task;
}

async function updateTaskApi({ id, data }: { id: string; data: UpdateTaskInput }): Promise<Task> {
  const res = await fetch(`/api/tasks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Failed to update task');
  }
  const result = await res.json();
  return result.task;
}

async function deleteTaskApi(id: string): Promise<void> {
  const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Failed to delete task');
  }
}

async function assignAgentApi({ taskId, agentId }: { taskId: string; agentId: string | null }): Promise<Task> {
  const res = await fetch(`/api/tasks/${taskId}/assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agentId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Failed to assign agent');
  }
  const data = await res.json();
  return data.task;
}

export function useTasks(projectId: string) {
  return useQuery({
    queryKey: tasksKey(projectId),
    queryFn: () => fetchTasks(projectId),
    enabled: !!projectId,
    staleTime: 30_000,
  });
}

export function useCreateTask(projectId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: createTaskApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tasksKey(projectId) });
    },
  });
}

export function useUpdateTask(projectId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: updateTaskApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tasksKey(projectId) });
    },
  });
}

export function useDeleteTask(projectId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: deleteTaskApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tasksKey(projectId) });
    },
  });
}

export function useMoveTask(projectId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, column }: { id: string; column: KanbanColumn }) =>
      updateTaskApi({ id, data: { column } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tasksKey(projectId) });
    },
  });
}

export function useAssignAgent(projectId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: assignAgentApi,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tasksKey(projectId) });
    },
  });
}
