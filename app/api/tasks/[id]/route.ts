import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { now } from '@/lib/utils';
import type { UpdateTaskInput } from '@/types/task';
import { STATUS_TO_COLUMN } from '@/types/task';
import { rowToTask } from '@/lib/db/mappers';
import { eventBus, EVENTS } from '@/lib/events';
import { agentOrchestrator } from '@/lib/agents/orchestrator';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const [row] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));

    if (!row) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json({ task: rowToTask(row) });
  } catch (error) {
    console.error('[API GET /tasks/[id]] Error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body: UpdateTaskInput = await request.json();
    const db = getDb();

    const [existing] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
    if (!existing) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    const ts = now();
    const updates: Partial<typeof schema.tasks.$inferInsert> = { updatedAt: ts };

    if (body.title !== undefined) updates.title = body.title;
    if (body.description !== undefined) updates.description = body.description;
    if (body.priority !== undefined) updates.priority = body.priority;
    if (body.assignedAgentId !== undefined) updates.assignedAgentId = body.assignedAgentId;
    if (body.labels !== undefined) updates.labels = JSON.stringify(Array.isArray(body.labels) ? body.labels : []);
    if (body.orderIndex !== undefined) updates.orderIndex = body.orderIndex;
    if (body.jiraKey !== undefined) updates.jiraKey = body.jiraKey;
    if (body.githubPrUrl !== undefined) updates.githubPrUrl = body.githubPrUrl;
    if (body.githubPrNumber !== undefined) updates.githubPrNumber = body.githubPrNumber;
    if (body.worktreePath !== undefined) updates.worktreePath = body.worktreePath;
    if (body.worktreeBranch !== undefined) updates.worktreeBranch = body.worktreeBranch;
    if (body.claudeSessionId !== undefined) updates.claudeSessionId = body.claudeSessionId;

    if (body.status !== undefined) {
      // Normalize legacy status values
      const STATUS_MAP: Record<string, string> = { review: 'in_review', backlog: 'todo' };
      const normalizedStatus = (STATUS_MAP[body.status] ?? body.status) as typeof body.status;
      updates.status = normalizedStatus;
      // Auto-update column when status changes
      updates.column = STATUS_TO_COLUMN[normalizedStatus] ?? STATUS_TO_COLUMN['todo'];
      if (body.status === 'done' || body.status === 'canceled' || body.status === 'failed') {
        updates.completedAt = ts;
      }
    }

    if (body.column !== undefined && body.status === undefined) {
      // Normalize legacy column values to valid KanbanColumn
      const COLUMN_MAP: Record<string, string> = { review: 'in_review', backlog: 'todo' };
      updates.column = (COLUMN_MAP[body.column] ?? body.column) as typeof body.column;
    }

    await db.update(schema.tasks).set(updates).where(eq(schema.tasks.id, id));

    const [updated] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
    const task = rowToTask(updated);

    // Emit per-task event and global board event
    eventBus.emit(EVENTS.taskUpdate(id), { taskId: id, column: task.column, status: task.status });
    eventBus.emit('global:task_update', { taskId: id, column: task.column, status: task.status });

    // Trigger orchestrator pipeline if column changed - fire and forget
    if (body.column !== undefined || body.status !== undefined) {
      agentOrchestrator.onTaskMoved(id, task.column).catch(err =>
        console.error('Orchestrator onTaskMoved failed:', err)
      );
    }

    return NextResponse.json({ task });
  } catch (error) {
    console.error('[API PATCH /tasks/[id]] Error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();

    const [existing] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
    if (!existing) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    await db.delete(schema.tasks).where(eq(schema.tasks.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API DELETE /tasks/[id]] Error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
