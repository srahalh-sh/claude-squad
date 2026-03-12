import type { ClaudeStreamEvent, ClaudeStreamEventType } from '@/types/claude';

// Raw JSON shapes from `--output-format stream-json`
interface RawStreamMessage {
  type: string;
  [key: string]: unknown;
}

interface RawAssistantMessage extends RawStreamMessage {
  type: 'assistant';
  message: {
    content: Array<{
      type: 'text' | 'tool_use';
      text?: string;
      name?: string;
      id?: string;
      input?: Record<string, unknown>;
    }>;
  };
}

interface RawToolResultMessage extends RawStreamMessage {
  type: 'tool_result';
  tool_use_id?: string;
  name?: string;
  content?: string | Array<{ type: string; text?: string }>;
  is_error?: boolean;
}

interface RawSystemMessage extends RawStreamMessage {
  type: 'system';
  subtype?: string;
  message?: string;
  session_id?: string;
}

interface RawResultMessage extends RawStreamMessage {
  type: 'result';
  result?: string;
  is_error?: boolean;
}

function extractText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((c: { type?: string; text?: string }) => (c.type === 'text' ? (c.text ?? '') : ''))
      .join('');
  }
  return '';
}

function parseRawMessage(raw: RawStreamMessage): ClaudeStreamEvent | null {
  const now = Date.now();

  switch (raw.type) {
    case 'assistant': {
      const msg = raw as RawAssistantMessage;
      const content = msg.message?.content ?? [];
      const events: ClaudeStreamEvent[] = [];

      for (const block of content) {
        if (block.type === 'text' && block.text) {
          events.push({
            type: 'assistant:text' as ClaudeStreamEventType,
            timestamp: now,
            data: { text: block.text },
          });
        } else if (block.type === 'tool_use' && block.name) {
          events.push({
            type: 'assistant:tool_use' as ClaudeStreamEventType,
            timestamp: now,
            data: {
              tool: block.name,
              input: block.input ?? {},
            },
          });
        }
      }

      // Return first event; caller should handle multiple via parseAll
      return events[0] ?? null;
    }

    case 'tool_result': {
      const msg = raw as RawToolResultMessage;
      return {
        type: 'tool:result' as ClaudeStreamEventType,
        timestamp: now,
        data: {
          tool: msg.name ?? msg.tool_use_id ?? 'unknown',
          output: extractText(msg.content),
          isError: msg.is_error ?? false,
        },
      };
    }

    case 'system': {
      const msg = raw as RawSystemMessage;
      if (msg.subtype === 'init') {
        return {
          type: 'system:init' as ClaudeStreamEventType,
          timestamp: now,
          data: { sessionId: msg.session_id, message: msg.message },
        };
      }
      return {
        type: 'system:init' as ClaudeStreamEventType,
        timestamp: now,
        data: { message: msg.message },
      };
    }

    case 'result': {
      const msg = raw as RawResultMessage;
      if (msg.is_error) {
        return {
          type: 'system:error' as ClaudeStreamEventType,
          timestamp: now,
          data: { message: msg.result ?? 'Unknown error' },
        };
      }
      return {
        type: 'system:done' as ClaudeStreamEventType,
        timestamp: now,
        data: { result: msg.result },
      };
    }

    default:
      return null;
  }
}

/**
 * Parse all ClaudeStreamEvents from a single raw JSON line.
 * An assistant message may contain multiple content blocks, each becoming
 * a separate event.
 */
export function parseAllFromLine(raw: RawStreamMessage): ClaudeStreamEvent[] {
  const now = Date.now();

  if (raw.type === 'assistant') {
    const msg = raw as RawAssistantMessage;
    const content = msg.message?.content ?? [];
    const events: ClaudeStreamEvent[] = [];

    for (const block of content) {
      if (block.type === 'text' && block.text) {
        events.push({
          type: 'assistant:text' as ClaudeStreamEventType,
          timestamp: now,
          data: { text: block.text },
        });
      } else if (block.type === 'tool_use' && block.name) {
        events.push({
          type: 'assistant:tool_use' as ClaudeStreamEventType,
          timestamp: now,
          data: {
            tool: block.name,
            input: block.input ?? {},
          },
        });
      }
    }
    return events;
  }

  const single = parseRawMessage(raw);
  return single ? [single] : [];
}

/**
 * OutputParser handles buffering of partial lines from a stream and emits
 * complete ClaudeStreamEvents via the provided callback.
 */
export class OutputParser {
  private buffer = '';

  onEvent: (event: ClaudeStreamEvent) => void;

  constructor(onEvent: (event: ClaudeStreamEvent) => void) {
    this.onEvent = onEvent;
  }

  push(chunk: string): void {
    this.buffer += chunk;
    const lines = this.buffer.split('\n');
    // Keep the last (possibly incomplete) fragment
    this.buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      this.parseLine(trimmed);
    }
  }

  flush(): void {
    if (this.buffer.trim()) {
      this.parseLine(this.buffer.trim());
      this.buffer = '';
    }
  }

  private parseLine(line: string): void {
    try {
      const raw = JSON.parse(line) as RawStreamMessage;
      const events = parseAllFromLine(raw);
      for (const event of events) {
        this.onEvent(event);
      }
    } catch {
      // Non-JSON lines are silently ignored (e.g. debug output)
    }
  }
}
