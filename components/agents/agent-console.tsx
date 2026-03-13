"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Send,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  ArrowDown,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ConsoleMessage =
  | { type: "user"; content: string; timestamp: number }
  | { type: "assistant"; content: string; timestamp: number }
  | { type: "tool_use"; tool: string; input: string; timestamp: number }
  | {
      type: "tool_result";
      tool: string;
      output: string;
      isError?: boolean;
      timestamp: number;
    }
  | {
      type: "system";
      content: string;
      level: "info" | "error" | "warning";
      timestamp: number;
    }
  | { type: "thinking"; timestamp: number };

/** Shape of an SSE message from the console endpoint. */
type ConsoleSSE =
  | {
      type: "event";
      event: {
        type: string;
        timestamp?: number;
        data?: Record<string, unknown>;
      };
    }
  | { type: "user"; content: string; timestamp: number }
  | { type: "done" }
  | { type: "ping" };

interface AgentConsoleProps {
  agentId: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_MESSAGES = 1000;
const MAX_RECONNECT_ATTEMPTS = 5;
const TOOL_RESULT_PREVIEW_LINES = 5;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a short human-readable summary from a tool_use event. */
function toolSummary(tool: string, input: Record<string, unknown>): string {
  switch (tool) {
    case "Read":
      return `Read ${(input.file_path as string) ?? ""}`;
    case "Write":
      return `Write ${(input.file_path as string) ?? ""}`;
    case "Edit":
      return `Edit ${(input.file_path as string) ?? ""}`;
    case "Bash":
      return `Bash: ${truncate(String(input.command ?? ""), 80)}`;
    case "Glob":
      return `Glob ${(input.pattern as string) ?? ""}`;
    case "Grep":
      return `Grep ${truncate(String(input.pattern ?? ""), 60)}`;
    case "TodoWrite":
      return "TodoWrite";
    default:
      return tool;
  }
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max) + "..." : s;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function ToolResultBlock({
  output,
  isError,
}: {
  output: string;
  isError?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const lines = output.split("\n");
  const needsTruncation = lines.length > TOOL_RESULT_PREVIEW_LINES;
  const displayLines =
    expanded || !needsTruncation
      ? lines
      : lines.slice(0, TOOL_RESULT_PREVIEW_LINES);

  return (
    <div className="ml-5 mt-0.5">
      <pre
        className={`whitespace-pre-wrap break-words text-[11px] leading-relaxed ${
          isError ? "text-red-400" : "text-zinc-500"
        }`}
      >
        {displayLines.join("\n")}
      </pre>
      {needsTruncation && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-0.5 flex items-center gap-0.5 text-[10px] text-zinc-600 hover:text-zinc-400 transition-colors"
        >
          {expanded ? (
            <>
              <ChevronDown className="h-3 w-3" /> Show less
            </>
          ) : (
            <>
              <ChevronRight className="h-3 w-3" /> Show more ({lines.length}{" "}
              lines)
            </>
          )}
        </button>
      )}
    </div>
  );
}

function ThinkingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-1">
      <span className="text-amber-400 text-xs animate-pulse">...</span>
      <span className="text-zinc-600 text-[11px] italic">thinking</span>
    </div>
  );
}

function ConsoleMessageRow({ msg }: { msg: ConsoleMessage }) {
  switch (msg.type) {
    case "user":
      return (
        <div className="group flex items-start gap-2 py-1" title={formatTime(msg.timestamp)}>
          <span className="text-emerald-400 font-bold select-none shrink-0">
            {"\u276F"}
          </span>
          <span className="text-zinc-100 font-medium whitespace-pre-wrap break-words">
            {msg.content}
          </span>
        </div>
      );

    case "assistant":
      return (
        <div className="group py-0.5" title={formatTime(msg.timestamp)}>
          <span className="text-zinc-200 whitespace-pre-wrap break-words">
            {msg.content}
          </span>
        </div>
      );

    case "tool_use":
      return (
        <div
          className="group flex items-center gap-1.5 py-0.5"
          title={formatTime(msg.timestamp)}
        >
          <span className="text-blue-400 text-xs select-none shrink-0">
            {"\u26A1"}
          </span>
          <span className="text-blue-400 text-xs">{msg.input}</span>
        </div>
      );

    case "tool_result":
      if (!msg.output.trim()) return null;
      return (
        <div className="py-0.5" title={formatTime(msg.timestamp)}>
          <ToolResultBlock output={msg.output} isError={msg.isError} />
        </div>
      );

    case "system":
      if (msg.level === "error") {
        return (
          <div
            className="group flex items-center gap-1.5 py-0.5"
            title={formatTime(msg.timestamp)}
          >
            <AlertCircle className="h-3 w-3 text-red-400 shrink-0" />
            <span className="text-red-400 text-xs">{msg.content}</span>
          </div>
        );
      }
      if (msg.level === "warning") {
        return (
          <div className="py-0.5" title={formatTime(msg.timestamp)}>
            <span className="text-amber-500 text-xs italic">{msg.content}</span>
          </div>
        );
      }
      return (
        <div className="py-0.5" title={formatTime(msg.timestamp)}>
          <span className="text-zinc-600 text-xs italic">{msg.content}</span>
        </div>
      );

    case "thinking":
      return <ThinkingIndicator />;
  }
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function AgentConsole({ agentId }: AgentConsoleProps) {
  const [messages, setMessages] = useState<ConsoleMessage[]>([]);
  const [isLive, setIsLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [command, setCommand] = useState("");
  const [sendStatus, setSendStatus] = useState<
    "idle" | "sending" | "sent"
  >("idle");
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const userScrolledUpRef = useRef(false);

  // RAF-based batching
  const bufferRef = useRef<ConsoleMessage[]>([]);
  const rafRef = useRef<number | null>(null);

  // Track whether we currently have a "thinking" placeholder so we can remove it
  const thinkingRef = useRef(false);
  // Track whether we've already shown a "Session initialized" message
  const initShownRef = useRef(false);

  // ------ Batching ------

  const flushBuffer = useCallback(() => {
    rafRef.current = null;
    const batch = bufferRef.current;
    bufferRef.current = [];
    if (batch.length === 0) return;

    setMessages((prev) => {
      let combined = [...prev];

      // If we had a thinking indicator and the batch contains non-thinking messages,
      // remove the thinking placeholder.
      const hasNonThinking = batch.some((m) => m.type !== "thinking");
      if (thinkingRef.current && hasNonThinking) {
        // Remove trailing thinking message
        if (combined.length > 0 && combined[combined.length - 1].type === "thinking") {
          combined = combined.slice(0, -1);
        }
        thinkingRef.current = false;
      }

      // Merge consecutive assistant text messages into one to avoid line-per-token fragmentation.
      for (const msg of batch) {
        if (msg.type === "thinking") {
          if (!thinkingRef.current) {
            combined.push(msg);
            thinkingRef.current = true;
          }
          continue;
        }
        if (
          msg.type === "assistant" &&
          combined.length > 0 &&
          combined[combined.length - 1].type === "assistant"
        ) {
          // Merge into previous assistant message
          const prev = combined[combined.length - 1] as Extract<
            ConsoleMessage,
            { type: "assistant" }
          >;
          combined[combined.length - 1] = {
            ...prev,
            content: prev.content + msg.content,
          };
        } else {
          combined.push(msg);
        }
      }

      // Trim to max
      if (combined.length > MAX_MESSAGES) {
        combined = combined.slice(-MAX_MESSAGES);
      }
      return combined;
    });
  }, []);

  const scheduleFlush = useCallback(() => {
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(flushBuffer);
    }
  }, [flushBuffer]);

  const enqueue = useCallback(
    (msg: ConsoleMessage) => {
      bufferRef.current.push(msg);
      scheduleFlush();
    },
    [scheduleFlush]
  );

  // ------ SSE event -> ConsoleMessage mapping ------

  const handleSSE = useCallback(
    (sse: ConsoleSSE) => {
      if (sse.type === "ping") return;

      if (sse.type === "done") {
        // Remove thinking indicator if present
        if (thinkingRef.current) {
          setMessages((prev) => {
            if (prev.length > 0 && prev[prev.length - 1].type === "thinking") {
              return prev.slice(0, -1);
            }
            return prev;
          });
          thinkingRef.current = false;
        }
        initShownRef.current = false;
        setIsLive(false);
        return;
      }

      if (sse.type === "user") {
        enqueue({
          type: "user",
          content: sse.content,
          timestamp: sse.timestamp ?? Date.now(),
        });
        // After a user message, show thinking indicator
        enqueue({ type: "thinking", timestamp: Date.now() });
        setIsLive(true);
        return;
      }

      // sse.type === "event"
      if (sse.type === "event") {
        const ev = sse.event;
        const ts = ev.timestamp ?? Date.now();
        const data = (ev.data ?? {}) as Record<string, unknown>;

        switch (ev.type) {
          case "assistant:text":
            enqueue({
              type: "assistant",
              content: (data.text as string) ?? "",
              timestamp: ts,
            });
            break;

          case "assistant:tool_use":
            enqueue({
              type: "tool_use",
              tool: (data.tool as string) ?? "unknown",
              input: toolSummary(
                (data.tool as string) ?? "unknown",
                (data.input as Record<string, unknown>) ?? {}
              ),
              timestamp: ts,
            });
            break;

          case "tool:result":
            enqueue({
              type: "tool_result",
              tool: (data.tool as string) ?? "unknown",
              output: (data.output as string) ?? "",
              isError: (data.isError as boolean) ?? false,
              timestamp: ts,
            });
            break;

          case "system:init":
            if (!initShownRef.current) {
              initShownRef.current = true;
              enqueue({
                type: "system",
                content: (data.message as string) ?? "Session initialized",
                level: "info",
                timestamp: ts,
              });
            }
            setIsLive(true);
            break;

          case "system:done":
            enqueue({
              type: "system",
              content: "Task completed",
              level: "info",
              timestamp: ts,
            });
            break;

          case "system:error":
            enqueue({
              type: "system",
              content: (data.message as string) ?? "Unknown error",
              level: "error",
              timestamp: ts,
            });
            break;

          default:
            // Ignore unknown event types (system:ping etc.)
            break;
        }
      }
    },
    [enqueue]
  );

  // ------ SSE connection ------

  const openConnection = useCallback(
    (id: string) => {
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }

      const es = new EventSource(`/api/agents/${id}/console`);
      esRef.current = es;

      es.onopen = () => {
        reconnectAttemptsRef.current = 0;
        setIsLive(true);
        setError(null);
      };

      es.onmessage = (event) => {
        try {
          const parsed: ConsoleSSE = JSON.parse(event.data);
          handleSSE(parsed);
        } catch {
          // ignore parse errors
        }
      };

      es.onerror = () => {
        es.close();
        esRef.current = null;
        setIsLive(false);

        const attempts = reconnectAttemptsRef.current;
        if (attempts >= MAX_RECONNECT_ATTEMPTS) {
          setError("Connection lost. Max retries reached.");
          return;
        }

        const delay = Math.min(1000 * Math.pow(2, attempts), 16000);
        reconnectAttemptsRef.current += 1;

        reconnectTimerRef.current = setTimeout(() => {
          openConnection(id);
        }, delay);
      };
    },
    [handleSSE]
  );

  const connect = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    reconnectAttemptsRef.current = 0;
    setError(null);
    openConnection(agentId);
  }, [agentId, openConnection]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current !== null) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      esRef.current?.close();
      esRef.current = null;
    };
  }, [connect]);

  // ------ Scroll management ------

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    userScrolledUpRef.current = false;
    setShowScrollBtn(false);
  }, []);

  // Auto-scroll only when user hasn't scrolled up
  useEffect(() => {
    if (!userScrolledUpRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isAtBottom = distFromBottom < 60;
    userScrolledUpRef.current = !isAtBottom;
    setShowScrollBtn(!isAtBottom);
  }, []);

  // ------ Actions ------

  const handleClear = () => {
    setMessages([]);
    thinkingRef.current = false;
    initShownRef.current = false;
  };

  const handleSendCommand = async () => {
    const cmd = command.trim();
    if (!cmd || sendStatus === "sending") return;

    // The user message will arrive via SSE (from the server's userMessage event),
    // so we don't add it locally to avoid duplication.
    userScrolledUpRef.current = false;

    setSendStatus("sending");
    try {
      await fetch(`/api/agents/${agentId}/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: cmd }),
      });
      setCommand("");
      setSendStatus("sent");
      setTimeout(() => setSendStatus("idle"), 1500);
    } catch {
      enqueue({
        type: "system",
        content: "Failed to send message",
        level: "error",
        timestamp: Date.now(),
      });
      setSendStatus("idle");
    }
  };

  const handleCommandKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleSendCommand();
  };

  // ------ Render ------

  return (
    <div className="flex h-full flex-col gap-2">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isLive ? (
            <Badge className="bg-green-500 text-white text-xs px-2 py-0.5">
              {"\u25CF"} LIVE
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-xs px-2 py-0.5 text-muted-foreground"
            >
              {"\u25CB"} IDLE
            </Badge>
          )}
          {error && (
            <span className="text-xs text-destructive">{error}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={handleClear}
          >
            Clear
          </Button>
          {!isLive && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={connect}
            >
              Reconnect
            </Button>
          )}
        </div>
      </div>

      {/* Terminal output */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="relative flex-1 overflow-y-auto rounded-md bg-zinc-950 p-3 font-mono text-xs"
      >
        {messages.length === 0 ? (
          <span className="text-zinc-600">
            {isLive
              ? "Waiting for output..."
              : "No output yet. Send a message to see agent output here."}
          </span>
        ) : (
          <div className="space-y-0">
            {messages.map((msg, i) => (
              <ConsoleMessageRow key={i} msg={msg} />
            ))}
          </div>
        )}
        <div ref={bottomRef} />

        {/* Scroll-to-bottom button */}
        {showScrollBtn && (
          <button
            onClick={scrollToBottom}
            className="sticky bottom-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 rounded-full bg-zinc-800 border border-zinc-700 px-3 py-1 text-[10px] text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700 transition-colors shadow-lg"
          >
            <ArrowDown className="h-3 w-3" />
            Scroll to bottom
          </button>
        )}
      </div>

      {/* Command input */}
      <div className="flex items-center gap-1.5 rounded-md bg-zinc-900 border border-zinc-700 px-2 py-1">
        <span className="text-emerald-400 font-mono text-xs font-bold select-none">
          {"\u276F"}
        </span>
        <Input
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={handleCommandKeyDown}
          placeholder="Send a message to the agent..."
          className="h-6 border-0 bg-transparent p-0 text-xs text-zinc-200 placeholder:text-zinc-600 focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0 text-zinc-400 hover:text-zinc-200"
          onClick={handleSendCommand}
          disabled={!command.trim() || sendStatus === "sending"}
          title="Send message"
        >
          {sendStatus === "sent" ? (
            <span className="text-[10px] text-green-400">Sent</span>
          ) : (
            <Send className="h-3 w-3" />
          )}
        </Button>
      </div>
    </div>
  );
}
