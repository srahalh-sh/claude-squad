export type ChatRoomType = 'individual' | 'group' | 'task';

export type MessageType =
  | 'text'
  | 'code'
  | 'diff'
  | 'review'
  | 'system'
  | 'tool_use'
  | 'error';

export type SenderType = 'user' | 'agent' | 'system';

export interface ChatRoom {
  id: string;
  name: string;
  type: ChatRoomType;
  participantIds: string[];
  taskId: string | null;
  isArchived: boolean;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  chatRoomId: string;
  senderId: string;
  senderType: SenderType;
  content: string;
  messageType: MessageType;
  metadata: Record<string, unknown> | null;
  replyToId: string | null;
  createdAt: number;
}

export interface SendMessageInput {
  chatRoomId: string;
  content: string;
  messageType?: MessageType;
  metadata?: Record<string, unknown>;
  replyToId?: string;
}

export interface CreateChatRoomInput {
  name: string;
  type: ChatRoomType;
  participantIds: string[];
  taskId?: string;
}
