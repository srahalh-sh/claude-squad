type EventHandler = (data: unknown) => void;

class EventBus {
  private listeners = new Map<string, Set<EventHandler>>();

  on(event: string, handler: EventHandler): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(handler);

    return () => {
      this.listeners.get(event)?.delete(handler);
      if (this.listeners.get(event)?.size === 0) {
        this.listeners.delete(event);
      }
    };
  }

  emit(event: string, data: unknown): void {
    this.listeners.get(event)?.forEach((handler) => {
      try {
        handler(data);
      } catch (error) {
        console.error(`[EventBus] Error in handler for "${event}":`, error);
      }
    });
  }

  off(event: string, handler: EventHandler): void {
    this.listeners.get(event)?.delete(handler);
  }

  removeAll(event?: string): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }
}

// Use globalThis to ensure a single instance across all Next.js route modules
const g = globalThis as typeof globalThis & { __claudeSquadEventBus?: EventBus };
if (!g.__claudeSquadEventBus) g.__claudeSquadEventBus = new EventBus();
export const eventBus = g.__claudeSquadEventBus;

// Event name helpers
export const EVENTS = {
  claudeStream: (sessionId: string) => `claude:stream:${sessionId}`,
  claudeDone: (sessionId: string) => `claude:done:${sessionId}`,
  /** User message sent to the agent console (keyed by the same streamKey). */
  userMessage: (streamKey: string) => `user:message:${streamKey}`,
  taskUpdate: (taskId: string) => `task:update:${taskId}`,
  chatMessage: (roomId: string) => `chat:message:${roomId}`,
  agentStatus: (agentId: string) => `agent:status:${agentId}`,
} as const;
