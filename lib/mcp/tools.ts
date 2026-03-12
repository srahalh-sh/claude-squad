/**
 * MCP Tool definitions that Claude Squad exposes
 * These allow Claude CLI agents to interact with the board programmatically
 */

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const CLAUDE_SQUAD_TOOLS: MCPTool[] = [
  {
    name: "squad_create_task",
    description: "Create a new task on the Claude Squad board",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Task title" },
        description: { type: "string", description: "Task description" },
        priority: { type: "string", enum: ["low", "medium", "high", "critical"] },
        labels: { type: "array", items: { type: "string" } },
      },
      required: ["title"],
    },
  },
  {
    name: "squad_update_task",
    description: "Update an existing task on the board",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "Task ID" },
        status: { type: "string", description: "New status" },
        description: { type: "string", description: "Updated description" },
      },
      required: ["taskId"],
    },
  },
  {
    name: "squad_send_message",
    description: "Send a message in a chat room",
    inputSchema: {
      type: "object",
      properties: {
        roomId: { type: "string", description: "Chat room ID" },
        content: { type: "string", description: "Message content" },
        messageType: { type: "string", enum: ["text", "code", "review"] },
      },
      required: ["roomId", "content"],
    },
  },
  {
    name: "squad_get_task_context",
    description: "Get full context about a task including description, comments, and related memories",
    inputSchema: {
      type: "object",
      properties: {
        taskId: { type: "string", description: "Task ID" },
      },
      required: ["taskId"],
    },
  },
  {
    name: "squad_save_memory",
    description: "Save a learned pattern or convention to memory",
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string", description: "Short descriptive key for the memory" },
        content: { type: "string", description: "The pattern or convention content" },
        type: { type: "string", enum: ["pattern", "convention", "preference", "learned_fix"] },
      },
      required: ["key", "content", "type"],
    },
  },
];
