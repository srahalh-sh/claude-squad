import { NextRequest } from 'next/server';
import { eventBus, EVENTS } from '@/lib/events';

export const dynamic = 'force-dynamic';

const ALL_GLOBAL_EVENTS = ['global:task_update', 'global:agent_status', 'global:notification'] as const;
type GlobalEvent = typeof ALL_GLOBAL_EVENTS[number];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const eventsParam = searchParams.get('events');

  // Filter to requested event types, or subscribe to all
  const requestedEvents: GlobalEvent[] = eventsParam
    ? (eventsParam.split(',').filter((e) => ALL_GLOBAL_EVENTS.includes(e as GlobalEvent)) as GlobalEvent[])
    : [...ALL_GLOBAL_EVENTS];

  const cleanups: (() => void)[] = [];

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const send = (type: string, data: unknown) => {
        try {
          const payload = JSON.stringify({ type, data });
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        } catch {
          // Controller may already be closed
        }
      };

      // 30s heartbeat
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': heartbeat\n\n'));
        } catch {
          clearInterval(heartbeat);
        }
      }, 30000);
      cleanups.push(() => clearInterval(heartbeat));

      // Subscribe to each requested global event
      for (const eventName of requestedEvents) {
        let type: string;
        if (eventName === 'global:task_update') type = 'task_update';
        else if (eventName === 'global:agent_status') type = 'agent_status';
        else type = 'notification';

        const remove = eventBus.on(eventName, (data) => send(type, data));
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
