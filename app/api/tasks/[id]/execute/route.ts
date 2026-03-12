import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { agentOrchestrator } from '@/lib/agents/orchestrator';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body: { force?: boolean } = await request.json().catch(() => ({}));

    const db = getDb();

    // Validate task exists
    const task = db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.id, id))
      .get();

    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    // Validate task has an assigned agent
    if (!task.assignedAgentId) {
      return NextResponse.json(
        { error: 'Task has no assigned agent. Assign an agent before executing.' },
        { status: 400 }
      );
    }

    // Validate agent exists and is active
    const agent = db
      .select()
      .from(schema.agents)
      .where(eq(schema.agents.id, task.assignedAgentId))
      .get();

    if (!agent) {
      return NextResponse.json({ error: 'Assigned agent not found' }, { status: 404 });
    }

    if (!agent.isActive) {
      return NextResponse.json({ error: 'Assigned agent is not active' }, { status: 400 });
    }

    // Trigger execution via orchestrator
    const result = await agentOrchestrator.startExecution(id, body.force ?? false);

    return NextResponse.json({
      success: true,
      taskId: id,
      agentId: task.assignedAgentId,
      ...result,
    });
  } catch (error) {
    console.error('[API POST /tasks/[id]/execute] Error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
