"use client";

import { useEffect, useRef } from "react";
import { useAgentStore } from "@/stores/agent-store";
import { useProjectStore } from "@/stores/project-store";

/**
 * Hook that initializes the app on first load:
 * - Runs DB migrations and seeds
 * - Fetches agents and projects
 */
export function useInit() {
  const initialized = useRef(false);
  const { setAgents } = useAgentStore();
  const { setProjects } = useProjectStore();

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    async function init() {
      try {
        // Initialize DB (migrations + seed)
        await fetch("/api/init", { method: "POST" });

        // Fetch agents
        const agentsRes = await fetch("/api/agents");
        if (agentsRes.ok) {
          const agents = await agentsRes.json();
          setAgents(agents);
        }

        // Fetch projects
        const projectsRes = await fetch("/api/projects");
        if (projectsRes.ok) {
          const projects = await projectsRes.json();
          setProjects(projects);
        }
      } catch (error) {
        console.error("[Init] Failed to initialize:", error);
      }
    }

    init();
  }, [setAgents, setProjects]);
}
