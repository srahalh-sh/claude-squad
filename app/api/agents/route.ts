import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { generateId, now } from '@/lib/utils';
import type { CreateAgentInput } from '@/types/agent';
import { rowToAgent } from '@/lib/db/mappers';

export async function GET() {
  try {
    const db = getDb();
    const rows = await db.select().from(schema.agents);
    const agents = rows.map(rowToAgent);
    return NextResponse.json(agents);
  } catch (error) {
    console.error('GET /api/agents error:', error);
    return NextResponse.json({ error: 'Failed to fetch agents' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body: CreateAgentInput = await request.json();

    if (!body.name || !body.role || !body.systemPrompt) {
      return NextResponse.json(
        { error: 'name, role, and systemPrompt are required' },
        { status: 400 }
      );
    }

    const db = getDb();
    const ts = now();
    const id = generateId();

    await db.insert(schema.agents).values({
      id,
      name: body.name,
      role: body.role,
      description: body.description ?? null,
      systemPrompt: body.systemPrompt,
      avatar: body.avatar ?? null,
      color: body.color ?? null,
      model: body.model ?? 'sonnet',
      capabilities: JSON.stringify(body.capabilities ?? []),
      allowedTools: JSON.stringify(body.allowedTools ?? []),
      mcpServers: JSON.stringify(body.mcpServers ?? []),
      permissionMode: body.permissionMode ?? 'dontAsk',
      maxBudgetUsd: body.maxBudgetUsd ?? null,
      isBuiltIn: 0,
      isActive: 1,
      createdAt: ts,
      updatedAt: ts,
    });

    const rows = await db
      .select()
      .from(schema.agents)
      .where(eq(schema.agents.id, id));

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Failed to retrieve created agent' }, { status: 500 });
    }

    return NextResponse.json(rowToAgent(rows[0]), { status: 201 });
  } catch (error) {
    console.error('POST /api/agents error:', error);
    return NextResponse.json({ error: 'Failed to create agent' }, { status: 500 });
  }
}
