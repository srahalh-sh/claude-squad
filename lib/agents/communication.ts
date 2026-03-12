import { getDb } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { generateId, now, parseJsonSafe } from '@/lib/utils';
import { eventBus, EVENTS } from '@/lib/events';
import type { ChatMessage, SenderType, MessageType } from '@/types/chat';

const SYSTEM_SENDER_ID = 'system';

export class AgentCommunication {
  /**
   * Send a direct message from one agent to another.
   * Finds or creates the direct chat room between the two participants,
   * then persists the message and emits a real-time event.
   */
  async sendAgentMessage(
    fromAgentId: string,
    toAgentId: string,
    message: string,
    taskId?: string
  ): Promise<ChatMessage> {
    const roomId = await this.getOrCreateDirectRoom(fromAgentId, toAgentId, taskId);
    return this.persistMessage(roomId, fromAgentId, 'agent', 'text', message, taskId);
  }

  /**
   * Broadcast a message from one agent to all other agents in the project.
   * Creates (or reuses) a group room named "team" for the project derived
   * from the taskId, then sends the message.
   */
  async broadcastToTeam(
    fromAgentId: string,
    message: string,
    taskId?: string
  ): Promise<ChatMessage> {
    const roomId = await this.getOrCreateTeamRoom(fromAgentId, taskId);
    return this.persistMessage(roomId, fromAgentId, 'agent', 'text', message, taskId);
  }

  /**
   * Send a system notification to the user (visible in the chat UI).
   */
  async notifyUser(
    agentId: string,
    message: string,
    taskId?: string
  ): Promise<ChatMessage> {
    const roomId = await this.getOrCreateUserRoom(agentId, taskId);
    return this.persistMessage(roomId, agentId, 'agent', 'system', message, taskId);
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  private async persistMessage(
    chatRoomId: string,
    senderId: string,
    senderType: SenderType,
    messageType: MessageType,
    content: string,
    taskId?: string
  ): Promise<ChatMessage> {
    const db = getDb();
    const id = generateId();
    const createdAt = now();

    const row = {
      id,
      chatRoomId,
      senderId,
      senderType,
      content,
      messageType,
      metadata: taskId ? JSON.stringify({ taskId }) : null,
      replyToId: null,
      createdAt,
    };

    db.insert(schema.chatMessages).values(row).run();

    const chatMessage: ChatMessage = {
      id,
      chatRoomId,
      senderId,
      senderType,
      content,
      messageType,
      metadata: taskId ? { taskId } : null,
      replyToId: null,
      createdAt,
    };

    // Emit real-time event for SSE consumers
    eventBus.emit(EVENTS.chatMessage(chatRoomId), chatMessage);

    return chatMessage;
  }

  /**
   * Find or create a direct (individual) chat room between two agents.
   */
  private async getOrCreateDirectRoom(
    agentAId: string,
    agentBId: string,
    taskId?: string
  ): Promise<string> {
    const db = getDb();

    // Look for an existing individual room that has both participants
    const existing = db
      .select()
      .from(schema.chatRooms)
      .where(eq(schema.chatRooms.type, 'individual'))
      .all()
      .find((r) => {
        const participants: string[] = parseJsonSafe<string[]>(r.participantIds, []);
        return (
          participants.includes(agentAId) &&
          participants.includes(agentBId) &&
          participants.length === 2
        );
      });

    if (existing) return existing.id;

    // Create new room
    const id = generateId();
    db.insert(schema.chatRooms)
      .values({
        id,
        name: `${agentAId}:${agentBId}`,
        type: 'individual',
        participantIds: JSON.stringify([agentAId, agentBId]),
        taskId: taskId ?? null,
        isArchived: 0,
        createdAt: now(),
      })
      .run();

    return id;
  }

  /**
   * Find or create the team broadcast room.
   * Uses a task-scoped room if taskId is provided, otherwise a global one.
   */
  private async getOrCreateTeamRoom(
    fromAgentId: string,
    taskId?: string
  ): Promise<string> {
    const db = getDb();

    const roomName = taskId ? `team:task:${taskId}` : 'team:broadcast';

    const existing = db
      .select()
      .from(schema.chatRooms)
      .where(eq(schema.chatRooms.name, roomName))
      .get();

    if (existing) {
      // Ensure sender is in the participant list
      const participants: string[] = parseJsonSafe<string[]>(existing.participantIds, []);
      if (!participants.includes(fromAgentId)) {
        participants.push(fromAgentId);
        db.update(schema.chatRooms)
          .set({ participantIds: JSON.stringify(participants) })
          .where(eq(schema.chatRooms.id, existing.id))
          .run();
      }
      return existing.id;
    }

    // Collect all active agent IDs to populate the room
    const allAgents = db
      .select({ id: schema.agents.id })
      .from(schema.agents)
      .where(eq(schema.agents.isActive, 1))
      .all();

    const participantIds = Array.from(
      new Set([fromAgentId, ...allAgents.map((a) => a.id)])
    );

    const id = generateId();
    db.insert(schema.chatRooms)
      .values({
        id,
        name: roomName,
        type: 'group',
        participantIds: JSON.stringify(participantIds),
        taskId: taskId ?? null,
        isArchived: 0,
        createdAt: now(),
      })
      .run();

    return id;
  }

  /**
   * Find or create a room for agent → user notifications.
   */
  private async getOrCreateUserRoom(
    agentId: string,
    taskId?: string
  ): Promise<string> {
    const db = getDb();

    const roomName = taskId ? `user:notifications:${taskId}` : `user:notifications:${agentId}`;

    const existing = db
      .select()
      .from(schema.chatRooms)
      .where(eq(schema.chatRooms.name, roomName))
      .get();

    if (existing) return existing.id;

    const id = generateId();
    db.insert(schema.chatRooms)
      .values({
        id,
        name: roomName,
        type: 'individual',
        participantIds: JSON.stringify([agentId, SYSTEM_SENDER_ID]),
        taskId: taskId ?? null,
        isArchived: 0,
        createdAt: now(),
      })
      .run();

    return id;
  }
}

// Singleton
export const agentCommunication = new AgentCommunication();
