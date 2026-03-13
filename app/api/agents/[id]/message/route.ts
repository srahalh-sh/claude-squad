import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { schema } from '@/lib/db';
import { eq, and, desc } from 'drizzle-orm';
import { claudeCLI } from '@/lib/claude/cli';
import { eventBus, EVENTS } from '@/lib/events';

// GlobalThis map prevents concurrent Claude spawns per agent across hot-reloads
const activeAgentProcesses: Map<string, true> =
  (globalThis as unknown as { __activeAgentProcesses?: Map<string, true> }).__activeAgentProcesses ??
  (() => {
    const m = new Map<string, true>();
    (globalThis as unknown as { __activeAgentProcesses: Map<string, true> }).__activeAgentProcesses = m;
    return m;
  })();

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: agentId } = await params;
    const { content } = (await request.json()) as { content?: string };

    if (!content?.trim()) {
      return NextResponse.json({ error: 'content is required' }, { status: 400 });
    }

    const db = getDb();
    const [agent] = await db
      .select()
      .from(schema.agents)
      .where(eq(schema.agents.id, agentId));

    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    // Find active session for stream key; fall back to agentId so console SSE stays connected
    const sessions = await db
      .select()
      .from(schema.agentSessions)
      .where(and(eq(schema.agentSessions.agentId, agentId), eq(schema.agentSessions.status, 'running')))
      .orderBy(desc(schema.agentSessions.startedAt))
      .limit(1);

    // Use running session's stream key so the console SSE subscriber picks it up.
    // If no running session, use agentId — the console SSE falls back to this key.
    const streamKey = sessions[0]
      ? (sessions[0].claudeSessionId ?? sessions[0].id)
      : agentId;

    const model = agent.model ?? 'sonnet';
    const MODEL_MAP: Record<string, string> = {
      opus: 'claude-opus-4-5',
      sonnet: 'claude-sonnet-4-5',
      haiku: 'claude-haiku-4-5-20251001',
    };
    const resolvedModel = MODEL_MAP[model] ?? model;

    // Reject if a Claude process is already running for this agent
    if (activeAgentProcesses.has(agentId)) {
      return NextResponse.json(
        { error: 'Agent is already processing a message. Please wait for it to finish.' },
        { status: 409 }
      );
    }

    // Emit user message on the console stream so the UI can display it
    eventBus.emit(EVENTS.userMessage(streamKey), {
      content: content.trim(),
      timestamp: Date.now(),
    });

    // Spawn Claude CLI; output streams via eventBus on streamKey so the console SSE picks it up
    activeAgentProcesses.set(agentId, true);
    const child = claudeCLI.spawn(streamKey, {
      systemPrompt: agent.systemPrompt,
      model: resolvedModel,
      permissionMode: (agent.permissionMode as 'dontAsk' | 'bypassPermissions' | 'default') ?? 'dontAsk',
      prompt: content.trim(),
    });

    child.once('close', () => {
      activeAgentProcesses.delete(agentId);
    });

    return NextResponse.json({ ok: true, streamKey });
  } catch (error) {
    console.error('[POST /api/agents/[id]/message]', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
