import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq, and, gte } from 'drizzle-orm';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');

    if (!projectId) {
      return NextResponse.json({ error: 'projectId is required' }, { status: 400 });
    }

    const db = getDb();

    // Fetch all tasks for the project
    const tasks = await db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.projectId, projectId));

    // Aggregate tasks by column
    const byColumn: Record<string, number> = {};
    for (const task of tasks) {
      const col = task.column || 'todo';
      byColumn[col] = (byColumn[col] || 0) + 1;
    }

    // Count tasks completed today
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayStartMs = todayStart.getTime();
    const completedToday = tasks.filter(
      (t) => (t.column === 'done') && t.completedAt != null && t.completedAt >= todayStartMs
    ).length;

    const totalTasks = tasks.length;
    const doneTasks = byColumn['done'] || 0;
    const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    // Fetch agent sessions started today (across all agents — sessions link to tasks in this project)
    // We join through tasks to filter by project
    const taskIds = new Set(tasks.map((t) => t.id));

    const allSessions = await db
      .select()
      .from(schema.agentSessions)
      .where(gte(schema.agentSessions.startedAt, todayStartMs));

    const projectSessions = allSessions.filter((s) => taskIds.has(s.taskId));

    const sessionsToday = projectSessions.length;
    const totalCostUsd = projectSessions.reduce((sum, s) => sum + (s.costUsd ?? 0), 0);
    const totalTokensUsed = projectSessions.reduce((sum, s) => sum + (s.tokensUsed ?? 0), 0);

    // Count unique active agents (sessions with status 'running')
    const runningAgentIds = new Set(
      projectSessions.filter((s) => s.status === 'running').map((s) => s.agentId)
    );
    const totalAgents = new Set(projectSessions.map((s) => s.agentId)).size;

    return NextResponse.json({
      tasks: {
        total: totalTasks,
        byColumn,
        completionRate,
        completedToday,
      },
      agents: {
        total: totalAgents,
        active: runningAgentIds.size,
        sessionsToday,
        totalCostUsd: Math.round(totalCostUsd * 10000) / 10000,
        totalTokensUsed,
      },
    });
  } catch (error) {
    console.error('[API GET /metrics] Error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
