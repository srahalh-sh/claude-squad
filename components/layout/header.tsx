"use client";

import { MessageSquare, Moon, Sun, FolderOpen, Bell } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/stores/ui-store";
import { useProjectStore } from "@/stores/project-store";
import { Badge } from "@/components/ui/badge";
import { useAgentStore } from "@/stores/agent-store";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useNotifications } from "@/hooks/use-notifications";
import { useRouter } from "next/navigation";

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function Header() {
  const { theme, setTheme } = useTheme();
  const { toggleChatPanel, chatPanelOpen } = useUIStore();
  const { activeProjectId, projects } = useProjectStore();
  const { agents } = useAgentStore();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const router = useRouter();

  const activeProject = projects.find((p) => p.id === activeProjectId);
  const runningAgents = agents.filter(
    (a) => useAgentStore.getState().getAgentStatus(a.id) === "running"
  ).length;

  const recent = notifications.slice(0, 10);

  const handleNotifClick = (id: string, roomId?: string) => {
    markRead(id);
    if (roomId) {
      router.push(`/chat?roomId=${roomId}`);
    }
  };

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
        {/* Notification Bell */}
        <Popover>
          <PopoverTrigger className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
            <span className="sr-only">Notifications</span>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-0" align="end">
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <span className="text-sm font-semibold">Notifications</span>
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {recent.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                  No notifications yet
                </p>
              ) : (
                recent.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => handleNotifClick(n.id, n.roomId)}
                    className={`flex w-full flex-col gap-0.5 border-b border-border px-3 py-2.5 text-left hover:bg-accent/50 last:border-0 ${
                      !n.read ? "bg-accent/20" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium leading-tight">
                        {n.title}
                      </span>
                      {!n.read && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      )}
                    </div>
                    <span className="line-clamp-2 text-[11px] text-muted-foreground">
                      {n.body}
                    </span>
                    <span className="text-[10px] text-muted-foreground/60">
                      {timeAgo(n.createdAt)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </PopoverContent>
        </Popover>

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
