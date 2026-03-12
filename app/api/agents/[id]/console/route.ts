import { NextRequest } from 'next/server';
import { eventBus, EVENTS } from '@/lib/events';
import { getDb } from '@/lib/db';
import { schema } from '@/lib/db';
import { eq, and } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;

  // Look up the agent's current running session
  const db = getDb();
  const sessions = await db
    .select()
    .from(schema.agentSessions)
    .where(
      and(
        eq(schema.agentSessions.agentId, agentId),
        eq(schema.agentSessions.status, 'running')
      )
    )
    .limit(1);

  const session = sessions[0];
  if (!session) {
    return new Response(
      JSON.stringify({ error: 'No running session found for this agent' }),
      { status: 404, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const sessionId = session.claudeSessionId ?? session.id;

  let removeStreamListener: (() => void) | undefined;
  let removeDoneListener: (() => void) | undefined;
  let heartbeatTimer: ReturnType<typeof setInterval> | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const send = (data: object) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          // Controller may already be closed
        }
      };

      // 15s heartbeat
      heartbeatTimer = setInterval(() => {
        send({ type: 'ping' });
      }, 15000);

      removeStreamListener = eventBus.on(
        EVENTS.claudeStream(sessionId),
        (data) => {
          const chunk = data as { data?: { text?: string }; text?: string };
          const content =
            chunk?.data && typeof (chunk.data as { text?: string }).text === 'string'
              ? (chunk.data as { text: string }).text
              : typeof (chunk as { text?: string }).text === 'string'
              ? (chunk as { text: string }).text
              : JSON.stringify(data);
          send({ type: 'chunk', content });
        }
      );

      removeDoneListener = eventBus.on(EVENTS.claudeDone(sessionId), () => {
        send({ type: 'done' });
        clearInterval(heartbeatTimer);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },

    cancel() {
      clearInterval(heartbeatTimer);
      removeStreamListener?.();
      removeDoneListener?.();
    },
  });

  request.signal.addEventListener('abort', () => {
    clearInterval(heartbeatTimer);
    removeStreamListener?.();
    removeDoneListener?.();
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
