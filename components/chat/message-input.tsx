"use client";

import { useState, useRef, useEffect, KeyboardEvent } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Agent } from "@/types/agent";

const SLASH_COMMANDS = [
  { cmd: "/ask", description: "Ask a question" },
  { cmd: "/review", description: "Request a code review" },
  { cmd: "/assign", description: "Assign a task" },
  { cmd: "/execute", description: "Execute a command" },
];

interface MessageInputProps {
  onSend: (content: string) => void;
  disabled?: boolean;
  placeholder?: string;
  agents?: Agent[];
}

export function MessageInput({
  onSend,
  disabled = false,
  placeholder = "Message... (Enter to send, Shift+Enter for newline)",
  agents = [],
}: MessageInputProps) {
  const [value, setValue] = useState("");
  const [suggestions, setSuggestions] = useState<{ label: string; description?: string }[]>([]);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea up to 4 lines
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const lineHeight = 20;
    const maxHeight = lineHeight * 4 + 24;
    el.style.height = Math.min(el.scrollHeight, maxHeight) + "px";
  }, [value]);

  const computeSuggestions = (text: string) => {
    const lastWord = text.split(/\s/).pop() ?? "";

    if (lastWord.startsWith("/")) {
      const filtered = SLASH_COMMANDS.filter((c) =>
        c.cmd.startsWith(lastWord)
      ).map((c) => ({ label: c.cmd, description: c.description }));
      setSuggestions(filtered);
      setSuggestionIndex(0);
      return;
    }

    if (lastWord.startsWith("@")) {
      const query = lastWord.slice(1).toLowerCase();
      const filtered = agents
        .filter((a) => a.name.toLowerCase().includes(query))
        .map((a) => ({ label: `@${a.name}` }));
      setSuggestions(filtered);
      setSuggestionIndex(0);
      return;
    }

    setSuggestions([]);
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    computeSuggestions(e.target.value);
  };

  const applySuggestion = (label: string) => {
    const words = value.split(/(\s)/);
    // Replace the last token
    const lastWordMatch = value.match(/\S+$/);
    if (lastWordMatch) {
      const newValue = value.slice(0, value.length - lastWordMatch[0].length) + label + " ";
      setValue(newValue);
    }
    setSuggestions([]);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (suggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSuggestionIndex((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSuggestionIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === "Tab" || e.key === "Enter") {
        e.preventDefault();
        applySuggestion(suggestions[suggestionIndex].label);
        return;
      }
      if (e.key === "Escape") {
        setSuggestions([]);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue("");
    setSuggestions([]);
  };

  return (
    <div className="relative">
      {/* Autocomplete suggestions */}
      {suggestions.length > 0 && (
        <div className="absolute bottom-full left-0 right-0 mb-1 overflow-hidden rounded-md border border-border bg-popover shadow-md">
          {suggestions.map((s, i) => (
            <button
              key={s.label}
              className={cn(
                "flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-accent",
                i === suggestionIndex && "bg-accent"
              )}
              onMouseDown={(e) => {
                e.preventDefault();
                applySuggestion(s.label);
              }}
            >
              <span className="font-mono font-medium">{s.label}</span>
              {s.description && (
                <span className="text-xs text-muted-foreground">{s.description}</span>
              )}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <Textarea
          ref={textareaRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="min-h-[40px] resize-none text-sm leading-5"
          rows={1}
        />
        <Button
          size="icon"
          onClick={handleSend}
          disabled={!value.trim() || disabled}
          className="shrink-0 self-end"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
