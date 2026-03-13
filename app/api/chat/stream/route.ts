import { NextRequest } from 'next/server';
import { eventBus, EVENTS } from '@/lib/events';
import type { ChatMessage } from '@/types/chat';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const roomIdParam = searchParams.get('roomId');
  const roomIdsParam = searchParams.get('roomIds');

  // Support single roomId or comma-separated roomIds
  const roomIds = roomIdsParam
    ? roomIdsParam.split(',').filter(Boolean)
    : roomIdParam
    ? [roomIdParam]
    : [];

  if (roomIds.length === 0) {
    return new Response(JSON.stringify({ error: 'roomId or roomIds query param required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const cleanups: (() => void)[] = [];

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
      cleanups.push(() => clearInterval(heartbeat));

      // Subscribe to all requested rooms
      for (const roomId of roomIds) {
        const remove = eventBus.on(EVENTS.chatMessage(roomId), (data) => send(data as ChatMessage));
        cleanups.push(remove);
      }
    },

    cancel() {
      cleanups.forEach((fn) => fn());
    },
  });

  request.signal.addEventListener('abort', () => {
    cleanups.forEach((fn) => fn());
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
