import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';
import { generateId, now, parseJsonSafe } from '@/lib/utils';
import { eventBus, EVENTS } from '@/lib/events';
import type { SendMessageInput, ChatMessage } from '@/types/chat';

function parseMessage(row: typeof schema.chatMessages.$inferSelect): ChatMessage {
  return {
    id: row.id,
    chatRoomId: row.chatRoomId,
    senderId: row.senderId,
    senderType: row.senderType as ChatMessage['senderType'],
    content: row.content,
    messageType: (row.messageType ?? 'text') as ChatMessage['messageType'],
    metadata: row.metadata ? parseJsonSafe<Record<string, unknown>>(row.metadata, null as unknown as Record<string, unknown>) : null,
    replyToId: row.replyToId ?? null,
    createdAt: row.createdAt,
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') ?? '50', 10), 200);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    const db = getDb();

    // Verify room exists
    const roomRows = await db
      .select()
      .from(schema.chatRooms)
      .where(eq(schema.chatRooms.id, id));

    if (roomRows.length === 0) {
      return NextResponse.json({ error: 'Chat room not found' }, { status: 404 });
    }

    const rows = await db
      .select()
      .from(schema.chatMessages)
      .where(eq(schema.chatMessages.chatRoomId, id))
      .orderBy(desc(schema.chatMessages.createdAt))
      .limit(limit)
      .offset(offset);

    // Return in ascending order (oldest first) for display
    const messages = rows.map(parseMessage).reverse();

    return NextResponse.json({ messages, limit, offset, roomId: id });
  } catch (error) {
    console.error('GET /api/chat/rooms/[id]/messages error:', error);
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = getDb();

    const roomRows = await db.select().from(schema.chatRooms).where(eq(schema.chatRooms.id, id));
    if (roomRows.length === 0) {
      return NextResponse.json({ error: 'Chat room not found' }, { status: 404 });
    }

    await db.delete(schema.chatMessages).where(eq(schema.chatMessages.chatRoomId, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE /api/chat/rooms/[id]/messages error:', error);
    return NextResponse.json({ error: 'Failed to clear messages' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body: Omit<SendMessageInput, 'chatRoomId'> & { senderId?: string; senderType?: string } =
      await request.json();

    if (!body.content) {
      return NextResponse.json({ error: 'content is required' }, { status: 400 });
    }

    const db = getDb();

    // Verify room exists
    const roomRows = await db
      .select()
      .from(schema.chatRooms)
      .where(eq(schema.chatRooms.id, id));

    if (roomRows.length === 0) {
      return NextResponse.json({ error: 'Chat room not found' }, { status: 404 });
    }

    const ts = now();
    const msgId = generateId();
    const senderId = body.senderId ?? 'user';
    const senderType = body.senderType ?? 'user';

    await db.insert(schema.chatMessages).values({
      id: msgId,
      chatRoomId: id,
      senderId,
      senderType,
      content: body.content,
      messageType: body.messageType ?? 'text',
      metadata: body.metadata ? JSON.stringify(body.metadata) : null,
      replyToId: body.replyToId ?? null,
      createdAt: ts,
    });

    const rows = await db
      .select()
      .from(schema.chatMessages)
      .where(eq(schema.chatMessages.id, msgId));

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Failed to retrieve created message' }, { status: 500 });
    }

    const message = parseMessage(rows[0]);

    // Emit event for SSE subscribers
    eventBus.emit(EVENTS.chatMessage(id), message);

    return NextResponse.json(message, { status: 201 });
  } catch (error) {
    console.error('POST /api/chat/rooms/[id]/messages error:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
