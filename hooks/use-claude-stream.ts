"use client";

import { useState, useCallback, useRef, useEffect } from 'react';
import type { ClaudeStreamEvent } from '@/types/claude';

export interface UseClaudeStreamReturn {
  messages: ClaudeStreamEvent[];
  isStreaming: boolean;
  error: string | null;
  connect: (sessionId: string) => void;
  disconnect: () => void;
}

export function useClaudeStream(): UseClaudeStreamReturn {
  const [messages, setMessages] = useState<ClaudeStreamEvent[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const esRef = useRef<EventSource | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  // Track reconnect attempts to implement back-off
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptsRef = useRef(0);

  const disconnect = useCallback(() => {
    if (reconnectTimerRef.current != null) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    sessionIdRef.current = null;
    setIsStreaming(false);
  }, []);

  const connect = useCallback(
    (sessionId: string) => {
      // Close any existing connection first
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }
      if (reconnectTimerRef.current != null) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      sessionIdRef.current = sessionId;
      reconnectAttemptsRef.current = 0;
      setMessages([]);
      setError(null);
      setIsStreaming(true);

      const open = () => {
        const url = `/api/claude/stream?sessionId=${encodeURIComponent(sessionId)}`;
        const es = new EventSource(url);
        esRef.current = es;

        es.onmessage = (ev) => {
          try {
            const event = JSON.parse(ev.data as string) as ClaudeStreamEvent;

            if (event.type === 'system:done') {
              setMessages((prev) => [...prev, event]);
              setIsStreaming(false);
              es.close();
              esRef.current = null;
              return;
            }

            setMessages((prev) => [...prev, event]);
          } catch {
            // Ignore malformed events
          }
        };

        es.onerror = () => {
          es.close();
          esRef.current = null;

          // If session was already ended, don't reconnect
          if (sessionIdRef.current !== sessionId) return;

          const attempts = reconnectAttemptsRef.current;
          const MAX_ATTEMPTS = 5;

          if (attempts >= MAX_ATTEMPTS) {
            setError('Lost connection to session stream after multiple retries');
            setIsStreaming(false);
            return;
          }

          // Exponential back-off: 1s, 2s, 4s, 8s, 16s
          const delay = Math.min(1000 * Math.pow(2, attempts), 16000);
          reconnectAttemptsRef.current += 1;

          reconnectTimerRef.current = setTimeout(() => {
            if (sessionIdRef.current === sessionId) {
              open();
            }
          }, delay);
        };
      };

      open();
    },
    [],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return { messages, isStreaming, error, connect, disconnect };
}
