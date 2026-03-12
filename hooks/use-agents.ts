"use client";

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAgentStore } from '@/stores/agent-store';
import type { Agent, CreateAgentInput, UpdateAgentInput } from '@/types/agent';

const AGENTS_KEY = ['agents'] as const;

async function fetchAgents(): Promise<Agent[]> {
  const res = await fetch('/api/agents');
  if (!res.ok) throw new Error('Failed to fetch agents');
  return res.json();
}

async function fetchAgent(id: string): Promise<Agent> {
  const res = await fetch(`/api/agents/${id}`);
  if (!res.ok) throw new Error('Failed to fetch agent');
  return res.json();
}

async function createAgent(input: CreateAgentInput): Promise<Agent> {
  const res = await fetch('/api/agents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Failed to create agent');
  }
  return res.json();
}

async function updateAgent({ id, data }: { id: string; data: UpdateAgentInput }): Promise<Agent> {
  const res = await fetch(`/api/agents/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Failed to update agent');
  }
  return res.json();
}

async function deleteAgent(id: string): Promise<void> {
  const res = await fetch(`/api/agents/${id}`, { method: 'DELETE' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Failed to delete agent');
  }
}

export function useAgents() {
  const setAgents = useAgentStore((s) => s.setAgents);

  return useQuery({
    queryKey: AGENTS_KEY,
    queryFn: async () => {
      const agents = await fetchAgents();
      setAgents(agents);
      return agents;
    },
  });
}

export function useAgent(id: string) {
  return useQuery({
    queryKey: [...AGENTS_KEY, id],
    queryFn: () => fetchAgent(id),
    enabled: !!id,
  });
}

export function useCreateAgent() {
  const qc = useQueryClient();
  const addAgent = useAgentStore((s) => s.addAgent);

  return useMutation({
    mutationFn: createAgent,
    onSuccess: (agent) => {
      addAgent(agent);
      qc.invalidateQueries({ queryKey: AGENTS_KEY });
    },
  });
}

export function useUpdateAgent() {
  const qc = useQueryClient();
  const updateAgentStore = useAgentStore((s) => s.updateAgent);

  return useMutation({
    mutationFn: updateAgent,
    onSuccess: (agent) => {
      updateAgentStore(agent.id, agent);
      qc.invalidateQueries({ queryKey: AGENTS_KEY });
    },
  });
}

export function useDeleteAgent() {
  const qc = useQueryClient();
  const removeAgent = useAgentStore((s) => s.removeAgent);

  return useMutation({
    mutationFn: deleteAgent,
    onSuccess: (_data, id) => {
      removeAgent(id);
      qc.invalidateQueries({ queryKey: AGENTS_KEY });
    },
  });
}
