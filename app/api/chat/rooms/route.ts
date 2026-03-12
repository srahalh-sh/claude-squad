import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq, or, like } from 'drizzle-orm';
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
    let rows = await db.select().from(schema.chatRooms);

    if (taskId) {
      rows = rows.filter((r) => r.taskId === taskId);
    }

    if (participantId) {
      rows = rows.filter((r) => {
        const ids = parseJsonSafe<string[]>(r.participantIds, []);
        return ids.includes(participantId);
      });
    }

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
