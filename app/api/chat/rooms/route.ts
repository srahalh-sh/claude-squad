import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq, and, like } from 'drizzle-orm';
import { generateId, now, parseJsonSafe } from '@/lib/utils';
import type { CreateChatRoomInput, ChatRoom } from '@/types/chat';

function parseRoom(row: typeof schema.chatRooms.$inferSelect): ChatRoom {
  return {
    id: row.id,
    name: row.name,
    type: row.type as ChatRoom['type'],
    participantIds: parseJsonSafe<string[]>(row.participantIds, []),
    taskId: row.taskId ?? null,
    isArchived: row.isArchived === 1,
    createdAt: row.createdAt,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const participantId = searchParams.get('participantId');
    const taskId = searchParams.get('taskId');

    const db = getDb();
    const conditions = [];
    if (taskId) {
      conditions.push(eq(schema.chatRooms.taskId, taskId));
    }
    if (participantId) {
      conditions.push(like(schema.chatRooms.participantIds, `%"${participantId}"%`));
    }

    const query = db.select().from(schema.chatRooms);
    const rows = conditions.length > 0
      ? await query.where(conditions.length === 1 ? conditions[0] : and(...conditions))
      : await query;

    return NextResponse.json(rows.map(parseRoom));
  } catch (error) {
    console.error('GET /api/chat/rooms error:', error);
    return NextResponse.json({ error: 'Failed to fetch chat rooms' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body: CreateChatRoomInput = await request.json();

    if (!body.name || !body.type || !body.participantIds) {
      return NextResponse.json(
        { error: 'name, type, and participantIds are required' },
        { status: 400 }
      );
    }

    const db = getDb();
    const ts = now();
    const id = generateId();

    await db.insert(schema.chatRooms).values({
      id,
      name: body.name,
      type: body.type,
      participantIds: JSON.stringify(body.participantIds),
      taskId: body.taskId ?? null,
      isArchived: 0,
      createdAt: ts,
    });

    const rows = await db
      .select()
      .from(schema.chatRooms)
      .where(eq(schema.chatRooms.id, id));

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Failed to retrieve created room' }, { status: 500 });
    }

    return NextResponse.json(parseRoom(rows[0]), { status: 201 });
  } catch (error) {
    console.error('POST /api/chat/rooms error:', error);
    return NextResponse.json({ error: 'Failed to create chat room' }, { status: 500 });
  }
}
