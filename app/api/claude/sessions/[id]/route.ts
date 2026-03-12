import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { schema } from '@/lib/db';
import { sessionManager } from '@/lib/claude/session-manager';
import { eq } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;

  const db = getDb();
  const dbSession = await db
    .select()
    .from(schema.agentSessions)
    .where(eq(schema.agentSessions.id, id))
    .get();

  if (!dbSession) {
    return NextResponse.json({ error: `Session ${id} not found` }, { status: 404 });
  }

  const active = sessionManager.getSession(id);

  return NextResponse.json({
    ...dbSession,
    isActive: active != null,
  });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const { id } = await context.params;

  const stopped = sessionManager.stopSession(id);

  if (!stopped) {
    // Session not running in memory, but check DB to return a useful error
    const db = getDb();
    const dbSession = await db
      .select()
      .from(schema.agentSessions)
      .where(eq(schema.agentSessions.id, id))
      .get();

    if (!dbSession) {
      return NextResponse.json({ error: `Session ${id} not found` }, { status: 404 });
    }

    // Already stopped
    return NextResponse.json({ sessionId: id, stopped: false, reason: 'not_active' });
  }

  // Update DB status
  try {
    const db = getDb();
    db.update(schema.agentSessions)
      .set({ status: 'stopped', endedAt: Date.now() })
      .where(eq(schema.agentSessions.id, id))
      .run();
  } catch (err) {
    console.error('[API /claude/sessions DELETE] DB update error:', err);
  }

  return NextResponse.json({ sessionId: id, stopped: true });
}
