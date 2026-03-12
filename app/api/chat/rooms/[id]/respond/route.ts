import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { generateId, now } from '@/lib/utils';
import { eventBus, EVENTS } from '@/lib/events';

const CLAUDE_BIN = '/opt/homebrew/bin/claude';

const MODEL_MAP: Record<string, string> = {
  opus: 'claude-opus-4-5',
  sonnet: 'claude-sonnet-4-5',
  haiku: 'claude-haiku-4-5-20251001',
};

function runClaude(systemPrompt: string, model: string, prompt: string, permissionMode?: string | null): Promise<string> {
  return new Promise((resolve, reject) => {
    const resolvedModel = MODEL_MAP[model] ?? model;
    // Use 'text' output format for chat — stdout is the plain response text
    const args = [
      '--print',
      '--output-format', 'text',
      '--system-prompt', systemPrompt,
      '--model', resolvedModel,
    ];

    // Skip permission prompts for agents configured with dontAsk/bypassPermissions
    // (--print mode can't show interactive prompts anyway)
    if (!permissionMode || permissionMode === 'dontAsk' || permissionMode === 'bypassPermissions') {
      args.push('--dangerously-skip-permissions');
    }

    args.push(prompt);

    // Remove CLAUDECODE env var so Claude CLI doesn't refuse to start
    // inside an existing Claude Code session
    const env = { ...process.env };
    delete env.CLAUDECODE;
    delete env.CLAUDE_SESSION_ID;

    const child = spawn(CLAUDE_BIN, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env,
    });

    const chunks: string[] = [];
    const errChunks: string[] = [];

    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (d: string) => chunks.push(d));

    child.stderr?.setEncoding('utf8');
    child.stderr?.on('data', (d: string) => errChunks.push(d));

    child.on('error', (err) => reject(new Error(`Claude CLI error: ${err.message}`)));

    child.on('close', (code) => {
      const output = chunks.join('').trim();
      const errOutput = errChunks.join('').trim();

      if (errOutput) {
        console.error('[chat/respond] Claude CLI stderr:', errOutput);
      }

      if (output) {
        resolve(output);
      } else if (code !== 0) {
        reject(new Error(errOutput || `Claude CLI exited with code ${code}`));
      } else {
        resolve('(no response)');
      }
    });
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { agentId, projectId } = (await request.json()) as { agentId: string; projectId?: string };

    if (!agentId) {
      return NextResponse.json({ error: 'agentId is required' }, { status: 400 });
    }

    const db = getDb();

    const [agent] = await db
      .select()
      .from(schema.agents)
      .where(eq(schema.agents.id, agentId));

    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    // Fetch last 20 messages for context
    const rows = await db
      .select()
      .from(schema.chatMessages)
      .where(eq(schema.chatMessages.chatRoomId, id))
      .orderBy(desc(schema.chatMessages.createdAt))
      .limit(20);

    const history = rows.reverse();

    // Collect unique agent sender IDs to resolve their names
    const agentSenderIds = [...new Set(
      history.filter((m) => m.senderType === 'agent' && m.senderId !== agentId).map((m) => m.senderId)
    )];

    const senderNames: Record<string, string> = { [agentId]: agent.name };
    if (agentSenderIds.length > 0) {
      // Resolve each sender's name (small list in practice)
      for (const otherId of agentSenderIds) {
        const [found] = await db
          .select({ id: schema.agents.id, name: schema.agents.name })
          .from(schema.agents)
          .where(eq(schema.agents.id, otherId));
        if (found) senderNames[found.id] = found.name;
      }
    }

    // Format conversation as a prompt (simple but effective)
    const conversationText = history
      .map((m) => {
        const role = m.senderType === 'user' ? 'User' : (senderNames[m.senderId] ?? m.senderId);
        return `${role}: ${m.content}`;
      })
      .join('\n');

    const prompt =
      history.length > 0
        ? `Here is the conversation so far:\n\n${conversationText}\n\nPlease respond to the last message from the User.`
        : 'The user just opened a chat with you. Greet them briefly.';

    // Inject active project context into system prompt
    let effectiveSystemPrompt = agent.systemPrompt;
    if (projectId) {
      const [project] = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.id, projectId));
      if (project) {
        const dashboardUrl = process.env.DASHBOARD_URL ?? 'http://localhost:3000';
        effectiveSystemPrompt =
          `You are working on the project "${project.name}" located at: ${project.path}\n` +
          `DASHBOARD_URL=${dashboardUrl}\n` +
          `PROJECT_ID=${projectId}\n\n` +
          effectiveSystemPrompt;
      }
    }

    // Call Claude CLI (blocks until response)
    const content = await runClaude(
      effectiveSystemPrompt,
      agent.model ?? 'sonnet',
      prompt,
      agent.permissionMode
    );

    // Persist the agent's response
    const msgId = generateId();
    const ts = now();

    await db.insert(schema.chatMessages).values({
      id: msgId,
      chatRoomId: id,
      senderId: agentId,
      senderType: 'agent',
      content,
      messageType: 'text',
      metadata: null,
      replyToId: null,
      createdAt: ts,
    });

    const message = {
      id: msgId,
      chatRoomId: id,
      senderId: agentId,
      senderType: 'agent' as const,
      content,
      messageType: 'text' as const,
      metadata: null,
      replyToId: null,
      createdAt: ts,
    };

    // Broadcast via SSE so all connected clients update
    eventBus.emit(EVENTS.chatMessage(id), message);

    return NextResponse.json(message, { status: 201 });
  } catch (error) {
    console.error('[POST /api/chat/rooms/[id]/respond]', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
