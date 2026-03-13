"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle,
  Clock,
  Zap,
  Bot,
  TrendingUp,
  DollarSign,
  Cpu,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAgentStore } from "@/stores/agent-store";
import { useProjectStore } from "@/stores/project-store";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ROLE_AVATARS, ROLE_COLORS } from "@/types/agent";

interface MetricsData {
  tasks: {
    total: number;
    byColumn: Record<string, number>;
    completionRate: number;
    completedToday: number;
  };
  agents: {
    total: number;
    active: number;
    sessionsToday: number;
    totalCostUsd: number;
    totalTokensUsed: number;
  };
}

export default function MetricsPage() {
  const { agents, runtimeStates } = useAgentStore();
  const { activeProjectId } = useProjectStore();
  const [metrics, setMetrics] = useState<MetricsData | null>(null);

  useEffect(() => {
    if (!activeProjectId) return;
    fetch(`/api/metrics?projectId=${encodeURIComponent(activeProjectId)}`)
      .then((r) => r.json())
      .then((data: MetricsData) => {
        if (data && data.tasks) setMetrics(data);
      })
      .catch(() => {});
  }, [activeProjectId]);

  const tasksByColumn = metrics?.tasks.byColumn ?? {};
  const totalTasks = metrics?.tasks.total ?? 0;
  const completedTasks = tasksByColumn["done"] || 0;
  const inProgressTasks = tasksByColumn["in_progress"] || 0;
  const completionRate = metrics?.tasks.completionRate ?? 0;
  const completedToday = metrics?.tasks.completedToday ?? 0;
  const totalCostUsd = metrics?.agents.totalCostUsd ?? 0;
  const totalTokensUsed = metrics?.agents.totalTokensUsed ?? 0;
  const sessionsToday = metrics?.agents.sessionsToday ?? 0;

  return (
    <div className="h-full p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Metrics</h1>
        <p className="text-sm text-muted-foreground">
          Agent performance metrics and task analytics
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Tasks</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalTasks}</div>
            <p className="text-xs text-muted-foreground">
              Across all columns
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedTasks}</div>
            <p className="text-xs text-muted-foreground">
              {totalTasks > 0 ? `${completionRate}% completion rate` : "No tasks yet"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <Zap className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inProgressTasks}</div>
            <p className="text-xs text-muted-foreground">
              Active agent work
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Agents</CardTitle>
            <Bot className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{agents.filter((a) => a.isActive).length}</div>
            <p className="text-xs text-muted-foreground">
              {agents.length} total configured
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Cost Today</CardTitle>
            <DollarSign className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {totalCostUsd > 0 ? `$${totalCostUsd.toFixed(4)}` : "$0.00"}
            </div>
            <p className="text-xs text-muted-foreground">
              {sessionsToday} session{sessionsToday !== 1 ? "s" : ""} today
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Second row: tokens + completed today */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Tokens Used</CardTitle>
            <Cpu className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {totalTokensUsed > 0 ? totalTokensUsed.toLocaleString() : "0"}
            </div>
            <p className="text-xs text-muted-foreground">
              Across all sessions today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Done Today</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedToday}</div>
            <p className="text-xs text-muted-foreground">
              Tasks completed today
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Task distribution */}
      <div className="grid gap-4 md:grid-cols-2 mb-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Task Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { label: "To Do", key: "todo", color: "bg-muted-foreground/30" },
                { label: "In Progress", key: "in_progress", color: "bg-blue-500" },
                { label: "In Review", key: "in_review", color: "bg-amber-500" },
                { label: "Done", key: "done", color: "bg-green-500" },
              ].map((col) => {
                const count = tasksByColumn[col.key] || 0;
                const pct = totalTasks > 0 ? (count / totalTasks) * 100 : 0;
                return (
                  <div key={col.key} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className={`h-2.5 w-2.5 rounded-full ${col.color}`} />
                        <span>{col.label}</span>
                      </div>
                      <span className="font-medium">{count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${col.color} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Agent overview */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Agent Overview</CardTitle>
          </CardHeader>
          <CardContent>
            {agents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No agents configured</p>
            ) : (
              <div className="space-y-3">
                {agents.map((agent) => {
                  const status = runtimeStates.get(agent.id)?.status || 'idle';
                  return (
                    <div key={agent.id} className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback
                          style={{
                            backgroundColor:
                              agent.color || ROLE_COLORS[agent.role] || "#6B7280",
                          }}
                          className="text-xs"
                        >
                          {agent.avatar || ROLE_AVATARS[agent.role] || "🤖"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="text-sm font-medium">{agent.name}</p>
                        <p className="text-xs text-muted-foreground">{agent.model}</p>
                      </div>
                      <Badge
                        variant={status === "running" ? "default" : "outline"}
                        className="text-[10px]"
                      >
                        {status}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
