"use client";

import { create } from "zustand";
import type { Agent, AgentStatus } from "@/types/agent";

interface AgentRuntimeState {
  agentId: string;
  status: AgentStatus;
  currentTaskId: string | null;
  sessionId: string | null;
}

interface AgentStoreState {
  agents: Agent[];
  runtimeStates: Map<string, AgentRuntimeState>;

  setAgents: (agents: Agent[]) => void;
  addAgent: (agent: Agent) => void;
  updateAgent: (id: string, updates: Partial<Agent>) => void;
  removeAgent: (id: string) => void;
  setRuntimeState: (agentId: string, state: Partial<AgentRuntimeState>) => void;
  getAgentStatus: (agentId: string) => AgentStatus;
}

export const useAgentStore = create<AgentStoreState>()((set, get) => ({
  agents: [],
  runtimeStates: new Map(),

  setAgents: (agents) => set({ agents }),
  addAgent: (agent) => set((s) => ({ agents: [...s.agents, agent] })),
  updateAgent: (id, updates) =>
    set((s) => ({
      agents: s.agents.map((a) => (a.id === id ? { ...a, ...updates } : a)),
    })),
  removeAgent: (id) =>
    set((s) => ({ agents: s.agents.filter((a) => a.id !== id) })),
  setRuntimeState: (agentId, state) =>
    set((s) => {
      const newMap = new Map(s.runtimeStates);
      const existing = newMap.get(agentId) || {
        agentId,
        status: "idle" as AgentStatus,
        currentTaskId: null,
        sessionId: null,
      };
      newMap.set(agentId, { ...existing, ...state });
      return { runtimeStates: newMap };
    }),
  getAgentStatus: (agentId) => {
    return get().runtimeStates.get(agentId)?.status || "idle";
  },
}));
