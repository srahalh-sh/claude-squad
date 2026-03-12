import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { generateId, now } from '@/lib/utils';
import type { CreateTaskInput } from '@/types/task';
import { STATUS_TO_COLUMN } from '@/types/task';
import { rowToTask } from '@/lib/db/mappers';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const column = searchParams.get('column');
    const status = searchParams.get('status');
    const agentId = searchParams.get('agentId');

    if (!projectId) {
      return NextResponse.json({ error: 'projectId is required' }, { status: 400 });
    }

    const db = getDb();
    const conditions = [eq(schema.tasks.projectId, projectId)];

    if (column) conditions.push(eq(schema.tasks.column, column));
    if (status) conditions.push(eq(schema.tasks.status, status));
    if (agentId) conditions.push(eq(schema.tasks.assignedAgentId, agentId));

    const rows = await db
      .select()
      .from(schema.tasks)
      .where(and(...conditions))
      .orderBy(desc(schema.tasks.orderIndex));

    const tasks = rows.map(rowToTask);
    return NextResponse.json({ tasks });
  } catch (error) {
    console.error('[API GET /tasks] Error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: CreateTaskInput = await request.json();

    if (!body.projectId || !body.title) {
      return NextResponse.json({ error: 'projectId and title are required' }, { status: 400 });
    }

    const db = getDb();
    const id = generateId();
    const ts = now();
    const labels = Array.isArray(body.labels) ? body.labels : [];
    const status = 'todo';
    const column = STATUS_TO_COLUMN[status];

    await db.insert(schema.tasks).values({
      id,
      projectId: body.projectId,
      title: body.title,
      description: body.description ?? null,
      status,
      column,
      priority: body.priority ?? 'medium',
      assignedAgentId: body.assignedAgentId ?? null,
      jiraKey: body.jiraKey ?? null,
      labels: JSON.stringify(labels),
      orderIndex: 0,
      createdAt: ts,
      updatedAt: ts,
    });

    const [row] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
    const task = rowToTask(row);
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error('[API POST /tasks] Error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
