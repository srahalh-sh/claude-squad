import { NextRequest } from 'next/server';
import { eventBus, EVENTS } from '@/lib/events';
import { getDb } from '@/lib/db';
import { schema } from '@/lib/db';
import { eq, and } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

/**
 * Console event types sent over the SSE stream.
 *
 * - "event"  : a structured ClaudeStreamEvent (assistant:text, assistant:tool_use,
 *              tool:result, system:init, system:done, system:error, system:ping)
 * - "user"   : a message the user sent via the /message endpoint
 * - "done"   : signals the current Claude run finished
 * - "ping"   : heartbeat keepalive
 */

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

  // Use the running session's stream key, or fall back to agentId.
  const sessionId = sessions[0]
    ? (sessions[0].claudeSessionId ?? sessions[0].id)
    : agentId;

  let removeStreamListener: (() => void) | undefined;
  let removeDoneListener: (() => void) | undefined;
  let removeUserMsgListener: (() => void) | undefined;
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

      // Forward structured ClaudeStreamEvents as-is
      removeStreamListener = eventBus.on(
        EVENTS.claudeStream(sessionId),
        (data) => {
          const event = data as { type?: string; timestamp?: number; data?: unknown };
          send({ type: 'event', event });
        }
      );

      // Forward user messages so the console can display them
      removeUserMsgListener = eventBus.on(
        EVENTS.userMessage(sessionId),
        (data) => {
          const msg = data as { content: string; timestamp: number };
          send({ type: 'user', content: msg.content, timestamp: msg.timestamp });
        }
      );

      removeDoneListener = eventBus.on(EVENTS.claudeDone(sessionId), () => {
        send({ type: 'done' });
      });
    },

    cancel() {
      clearInterval(heartbeatTimer);
      removeStreamListener?.();
      removeDoneListener?.();
      removeUserMsgListener?.();
    },
  });

  request.signal.addEventListener('abort', () => {
    clearInterval(heartbeatTimer);
    removeStreamListener?.();
    removeDoneListener?.();
    removeUserMsgListener?.();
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
