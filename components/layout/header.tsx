"use client";

import { MessageSquare, Moon, Sun, FolderOpen } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/stores/ui-store";
import { useProjectStore } from "@/stores/project-store";
import { Badge } from "@/components/ui/badge";
import { useAgentStore } from "@/stores/agent-store";

export function Header() {
  const { theme, setTheme } = useTheme();
  const { toggleChatPanel, chatPanelOpen } = useUIStore();
  const { activeProjectId, projects } = useProjectStore();
  const { agents } = useAgentStore();

  const activeProject = projects.find((p) => p.id === activeProjectId);
  const runningAgents = agents.filter(
    (a) => useAgentStore.getState().getAgentStatus(a.id) === "running"
  ).length;

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-background px-4">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-medium">
              {activeProject?.name || "No project selected"}
            </span>
            {activeProject?.path && (
              <span className="max-w-[280px] truncate text-[11px] text-muted-foreground">
                {activeProject.path}
              </span>
            )}
          </div>
        </div>
        {runningAgents > 0 && (
          <Badge variant="secondary" className="text-xs">
            {runningAgents} agent{runningAgents > 1 ? "s" : ""} running
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>

        <Button
          variant={chatPanelOpen ? "secondary" : "ghost"}
          size="icon"
          onClick={toggleChatPanel}
        >
          <MessageSquare className="h-4 w-4" />
          <span className="sr-only">Toggle chat</span>
        </Button>
      </div>
    </header>
  );
}
