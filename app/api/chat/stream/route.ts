import { NextRequest } from 'next/server';
import { eventBus, EVENTS } from '@/lib/events';
import type { ChatMessage } from '@/types/chat';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const roomId = searchParams.get('roomId');

  if (!roomId) {
    return new Response(JSON.stringify({ error: 'roomId query param required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let removeListener: (() => void) | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const send = (message: ChatMessage) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(message)}\n\n`)
          );
        } catch {
          // Controller may already be closed
        }
      };

      // Send a heartbeat comment to keep the connection alive
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': heartbeat\n\n'));
        } catch {
          clearInterval(heartbeat);
        }
      }, 15000);

      removeListener = eventBus.on(
        EVENTS.chatMessage(roomId),
        (data) => send(data as ChatMessage)
      );

      // Clean up heartbeat when stream is cancelled
      const origCancel = removeListener;
      removeListener = () => {
        origCancel();
        clearInterval(heartbeat);
      };
    },

    cancel() {
      removeListener?.();
    },
  });

  request.signal.addEventListener('abort', () => {
    removeListener?.();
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
