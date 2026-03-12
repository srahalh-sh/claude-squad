import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { parseJsonSafe } from '@/lib/utils';
import type { ChatRoom } from '@/types/chat';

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

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.chatRooms)
      .where(eq(schema.chatRooms.id, id));

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Chat room not found' }, { status: 404 });
    }

    return NextResponse.json(parseRoom(rows[0]));
  } catch (error) {
    console.error('GET /api/chat/rooms/[id] error:', error);
    return NextResponse.json({ error: 'Failed to fetch chat room' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();

    const rows = await db.select().from(schema.chatRooms).where(eq(schema.chatRooms.id, id));
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Chat room not found' }, { status: 404 });
    }

    // Delete messages first (FK constraint)
    await db.delete(schema.chatMessages).where(eq(schema.chatMessages.chatRoomId, id));
    await db.delete(schema.chatRooms).where(eq(schema.chatRooms.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/chat/rooms/[id] error:', error);
    return NextResponse.json({ error: 'Failed to delete chat room' }, { status: 500 });
  }
}
