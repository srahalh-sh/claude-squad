"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send } from "lucide-react";

interface AgentConsoleProps {
  agentId: string;
}

type ConsoleEvent =
  | { type: "chunk"; content: string }
  | { type: "done" }
  | { type: "ping" };

const MAX_LINES = 500;

export function AgentConsole({ agentId }: AgentConsoleProps) {
  const [lines, setLines] = useState<string[]>([]);
  const [isLive, setIsLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [command, setCommand] = useState("");
  const [sendStatus, setSendStatus] = useState<"idle" | "sending" | "sent">("idle");
  const bottomRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<EventSource | null>(null);

  const connect = useCallback(() => {
    if (esRef.current) {
      esRef.current.close();
    }

    setError(null);
    const es = new EventSource(`/api/agents/${agentId}/console`);
    esRef.current = es;

    es.onopen = () => {
      setIsLive(true);
    };

    es.onmessage = (event) => {
      try {
        const parsed: ConsoleEvent = JSON.parse(event.data);
        if (parsed.type === "chunk") {
          const newLines = parsed.content.split("\n");
          setLines((prev) => {
            const combined = [...prev];
            // Append first new line to the last existing line (handle partial lines)
            if (combined.length > 0 && newLines.length > 0) {
              combined[combined.length - 1] += newLines[0];
              combined.push(...newLines.slice(1));
            } else {
              combined.push(...newLines);
            }
            return combined.slice(-MAX_LINES);
          });
        } else if (parsed.type === "done") {
          setIsLive(false);
          es.close();
        }
        // ping: do nothing
      } catch {
        // ignore parse errors
      }
    };

    es.onerror = () => {
      setIsLive(false);
      setError("No active session or connection lost.");
      es.close();
      esRef.current = null;
    };
  }, [agentId]);

  useEffect(() => {
    connect();
    return () => {
      esRef.current?.close();
      esRef.current = null;
    };
  }, [connect]);

  // Auto-scroll to bottom on new content
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  const handleClear = () => setLines([]);

  const handleSendCommand = async () => {
    const cmd = command.trim();
    if (!cmd || sendStatus === "sending") return;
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
      setSendStatus("idle");
    }
  };

  const handleCommandKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleSendCommand();
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {isLive ? (
            <Badge className="bg-green-500 text-white text-xs px-2 py-0.5">
              ● LIVE
            </Badge>
          ) : (
            <Badge variant="outline" className="text-xs px-2 py-0.5 text-muted-foreground">
              ○ IDLE
            </Badge>
          )}
          {error && (
            <span className="text-xs text-destructive">{error}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={handleClear}>
            Clear
          </Button>
          {!isLive && (
            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={connect}>
              Reconnect
            </Button>
          )}
        </div>
      </div>

      {/* Terminal output */}
      <div className="relative h-80 overflow-y-auto rounded-md bg-zinc-950 p-3 font-mono text-xs text-green-400">
        {lines.length === 0 ? (
          <span className="text-zinc-600">
            {isLive ? "Waiting for output..." : "No output yet. Start a task to see agent output here."}
          </span>
        ) : (
          <pre className="whitespace-pre-wrap break-words">
            {lines.join("\n")}
          </pre>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Command input */}
      <div className="flex items-center gap-1.5 rounded-md bg-zinc-900 border border-zinc-700 px-2 py-1">
        <Input
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={handleCommandKeyDown}
          placeholder="Send command..."
          className="h-6 border-0 bg-transparent p-0 text-xs text-zinc-200 placeholder:text-zinc-600 focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <Button
          size="sm"
          variant="ghost"
          className="h-6 w-6 p-0 text-zinc-400 hover:text-zinc-200"
          onClick={handleSendCommand}
          disabled={!command.trim() || sendStatus === "sending"}
          title="Send command"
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
