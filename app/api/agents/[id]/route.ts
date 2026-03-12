import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { now } from '@/lib/utils';
import type { UpdateAgentInput } from '@/types/agent';
import { rowToAgent } from '@/lib/db/mappers';

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const db = getDb();
    const rows = await db.select().from(schema.agents).where(eq(schema.agents.id, id));

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    return NextResponse.json(rowToAgent(rows[0]));
  } catch (error) {
    console.error('GET /api/agents/[id] error:', error);
    return NextResponse.json({ error: 'Failed to fetch agent' }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const db = getDb();

    const rows = await db.select().from(schema.agents).where(eq(schema.agents.id, id));
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    const body: UpdateAgentInput = await request.json();
    const updates: Partial<typeof schema.agents.$inferInsert> = { updatedAt: now() };

    if (body.name !== undefined) updates.name = body.name;
    if (body.role !== undefined) updates.role = body.role;
    if (body.description !== undefined) updates.description = body.description;
    if (body.systemPrompt !== undefined) updates.systemPrompt = body.systemPrompt;
    if (body.avatar !== undefined) updates.avatar = body.avatar;
    if (body.color !== undefined) updates.color = body.color;
    if (body.model !== undefined) updates.model = body.model;
    if (body.capabilities !== undefined) updates.capabilities = JSON.stringify(body.capabilities);
    if (body.allowedTools !== undefined) updates.allowedTools = JSON.stringify(body.allowedTools);
    if (body.mcpServers !== undefined) updates.mcpServers = JSON.stringify(body.mcpServers);
    if (body.permissionMode !== undefined) updates.permissionMode = body.permissionMode;
    if (body.maxBudgetUsd !== undefined) updates.maxBudgetUsd = body.maxBudgetUsd;
    if (body.isActive !== undefined) updates.isActive = body.isActive ? 1 : 0;

    await db.update(schema.agents).set(updates).where(eq(schema.agents.id, id));

    const updated = await db.select().from(schema.agents).where(eq(schema.agents.id, id));
    return NextResponse.json(rowToAgent(updated[0]));
  } catch (error) {
    console.error('PATCH /api/agents/[id] error:', error);
    return NextResponse.json({ error: 'Failed to update agent' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const db = getDb();

    const rows = await db.select().from(schema.agents).where(eq(schema.agents.id, id));
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    if (rows[0].isBuiltIn === 1) {
      return NextResponse.json(
        { error: 'Built-in agents cannot be deleted' },
        { status: 403 }
      );
    }

    await db.delete(schema.agents).where(eq(schema.agents.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/agents/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete agent' }, { status: 500 });
  }
}
