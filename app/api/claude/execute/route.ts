import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getDb } from '@/lib/db';
import { schema } from '@/lib/db';
import { sessionManager } from '@/lib/claude/session-manager';
import { eq } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

interface ExecuteBody {
  taskId: string;
  agentId: string;
  prompt: string;
  worktreePath?: string;
}

export async function POST(request: NextRequest) {
  let body: ExecuteBody;
  try {
    body = (await request.json()) as ExecuteBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { taskId, agentId, prompt, worktreePath } = body;

  if (!taskId || !agentId || !prompt) {
    return NextResponse.json(
      { error: 'taskId, agentId, and prompt are required' },
      { status: 400 },
    );
  }

  const db = getDb();

  // Fetch agent config
  const agent = await db
    .select()
    .from(schema.agents)
    .where(eq(schema.agents.id, agentId))
    .get();

  if (!agent) {
    return NextResponse.json({ error: `Agent ${agentId} not found` }, { status: 404 });
  }

  // Parse JSON-encoded fields stored as strings
  let allowedTools: string[] = [];
  try {
    allowedTools = JSON.parse(agent.allowedTools ?? '[]') as string[];
  } catch {
    allowedTools = [];
  }

  const sessionId = randomUUID();
  const now = Date.now();

  try {
    const activeSession = sessionManager.startSession({
      sessionId,
      agentId,
      taskId,
      prompt,
      systemPrompt: agent.systemPrompt,
      model: agent.model ?? 'sonnet',
      permissionMode: agent.permissionMode ?? 'dontAsk',
      allowedTools,
      worktreePath,
      maxBudgetUsd: agent.maxBudgetUsd ?? undefined,
    });

    // Persist session to DB
    db.insert(schema.agentSessions)
      .values({
        id: sessionId,
        agentId,
        taskId,
        claudeSessionId: null,
        processId: activeSession.processId,
        status: 'running',
        worktreePath: worktreePath ?? null,
        startedAt: now,
        endedAt: null,
        tokensUsed: 0,
        costUsd: 0,
        outputLog: null,
        errorMessage: null,
      })
      .run();

    return NextResponse.json({
      sessionId,
      processId: activeSession.processId,
    });
  } catch (error) {
    console.error('[API /claude/execute] Error:', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
