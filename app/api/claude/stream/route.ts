import { NextRequest } from 'next/server';
import { eventBus, EVENTS } from '@/lib/events';
import type { ClaudeStreamEvent } from '@/types/claude';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('sessionId');

  if (!sessionId) {
    return new Response(JSON.stringify({ error: 'sessionId query param required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let removeStreamListener: (() => void) | undefined;
  let removeDoneListener: (() => void) | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const send = (event: ClaudeStreamEvent) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          // Controller may already be closed
        }
      };

      const done = () => {
        const doneEvent: ClaudeStreamEvent = {
          type: 'system:done',
          timestamp: Date.now(),
          data: {},
        };
        send(doneEvent);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      removeStreamListener = eventBus.on(
        EVENTS.claudeStream(sessionId),
        (data) => send(data as ClaudeStreamEvent),
      );

      removeDoneListener = eventBus.on(EVENTS.claudeDone(sessionId), done);
    },

    cancel() {
      removeStreamListener?.();
      removeDoneListener?.();
    },
  });

  // Cleanup on client disconnect
  request.signal.addEventListener('abort', () => {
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
