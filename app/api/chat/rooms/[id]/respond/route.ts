import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq, desc, inArray } from 'drizzle-orm';
import { generateId, now } from '@/lib/utils';
import { eventBus, EVENTS } from '@/lib/events';
import { claudeCLI } from '@/lib/claude/cli';

const MODEL_MAP: Record<string, string> = {
  opus: 'claude-opus-4-5',
  sonnet: 'claude-sonnet-4-5',
  haiku: 'claude-haiku-4-5-20251001',
};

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

    // Collect unique agent sender IDs (excluding the responding agent) to resolve their names
    const agentSenderIds = [...new Set(
      history.filter((m) => m.senderType === 'agent' && m.senderId !== agentId).map((m) => m.senderId)
    )];

    const senderNames: Record<string, string> = { [agentId]: agent.name };
    if (agentSenderIds.length > 0) {
      // Single query for all other agent names (avoids N+1)
      const otherAgents = await db
        .select({ id: schema.agents.id, name: schema.agents.name })
        .from(schema.agents)
        .where(inArray(schema.agents.id, agentSenderIds));
      for (const a of otherAgents) {
        senderNames[a.id] = a.name;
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

    const resolvedModel = MODEL_MAP[agent.model ?? 'sonnet'] ?? agent.model ?? 'claude-sonnet-4-5';

    // Run Claude in background — return 202 immediately so the UI is not blocked.
    // The response will arrive via SSE (chatMessage event) when Claude finishes.
    claudeCLI.runOnce({
      systemPrompt: effectiveSystemPrompt,
      model: resolvedModel,
      prompt,
      permissionMode: agent.permissionMode,
    })
      .then(async (content) => {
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

        eventBus.emit(EVENTS.chatMessage(id), message);
      })
      .catch(async (err) => {
        console.error('[chat/respond] background Claude error:', err);
        try {
          const errMsgId = generateId();
          const errTs = now();
          const errorMessage = {
            id: errMsgId,
            chatRoomId: id,
            senderId: agentId,
            senderType: 'system' as const,
            content: `Error: Agent failed to respond. ${(err as Error).message ?? 'Unknown error'}`,
            messageType: 'error' as const,
            metadata: null,
            replyToId: null,
            createdAt: errTs,
          };
          await db.insert(schema.chatMessages).values(errorMessage);
          eventBus.emit(EVENTS.chatMessage(id), errorMessage);
        } catch (insertErr) {
          console.error('[chat/respond] failed to insert error message:', insertErr);
        }
      });

    return NextResponse.json({ ok: true }, { status: 202 });
  } catch (error) {
    console.error('[POST /api/chat/rooms/[id]/respond]', error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
