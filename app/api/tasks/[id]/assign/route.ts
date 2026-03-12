import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { now } from '@/lib/utils';
import { rowToTask } from '@/lib/db/mappers';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body: { agentId: string | null } = await request.json();

    const db = getDb();
    const [existing] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
    if (!existing) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    await db
      .update(schema.tasks)
      .set({ assignedAgentId: body.agentId, updatedAt: now() })
      .where(eq(schema.tasks.id, id));

    const [updated] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, id));
    return NextResponse.json({ task: rowToTask(updated) });
  } catch (error) {
    console.error('[API POST /tasks/[id]/assign] Error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
