import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { generateId, now } from "@/lib/utils";
import type { MemoryEntry, CreateMemoryInput, SearchMemoryInput } from "@/types/memory";

export class MemoryStore {
  /**
   * Add a new memory entry
   */
  async addMemory(input: CreateMemoryInput): Promise<MemoryEntry> {
    const db = getDb();
    const id = generateId();
    const timestamp = now();

    const entry = {
      id,
      agentId: input.agentId || null,
      projectId: input.projectId,
      type: input.type,
      key: input.key,
      content: input.content,
      context: input.context || null,
      confidence: input.confidence ?? 0.5,
      usageCount: 0,
      lastUsedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    db.insert(schema.memoryEntries).values(entry).run();

    return entry;
  }

  /**
   * Search memories by query text (simple LIKE matching)
   */
  async searchMemories(input: SearchMemoryInput): Promise<MemoryEntry[]> {
    const db = getDb();
    const conditions = [eq(schema.memoryEntries.projectId, input.projectId)];

    if (input.agentId) {
      conditions.push(eq(schema.memoryEntries.agentId, input.agentId));
    }
    if (input.type) {
      conditions.push(eq(schema.memoryEntries.type, input.type));
    }

    const results = db
      .select()
      .from(schema.memoryEntries)
      .where(and(...conditions))
      .orderBy(desc(schema.memoryEntries.confidence))
      .limit(input.limit || 20)
      .all();

    // Filter by query text in key or content
    const query = input.query.toLowerCase();
    return results
      .filter(
        (m) =>
          m.key.toLowerCase().includes(query) ||
          m.content.toLowerCase().includes(query)
      )
      .map(this.mapToMemoryEntry);
  }

  /**
   * Get all memories for a project/agent
   */
  async getMemories(projectId: string, agentId?: string): Promise<MemoryEntry[]> {
    const db = getDb();
    const conditions = [eq(schema.memoryEntries.projectId, projectId)];

    if (agentId) {
      conditions.push(eq(schema.memoryEntries.agentId, agentId));
    }

    const results = db
      .select()
      .from(schema.memoryEntries)
      .where(and(...conditions))
      .orderBy(desc(schema.memoryEntries.updatedAt))
      .all();

    return results.map(this.mapToMemoryEntry);
  }

  /**
   * Get relevant memories for a task context
   */
  async getRelevantContext(
    projectId: string,
    agentId: string,
    taskDescription: string,
    maxEntries = 10
  ): Promise<string> {
    const memories = await this.searchMemories({
      projectId,
      agentId,
      query: taskDescription,
      limit: maxEntries,
    });

    // Also get project-wide memories
    const projectMemories = await this.searchMemories({
      projectId,
      query: taskDescription,
      limit: 5,
    });

    const allMemories = [...memories, ...projectMemories];
    const unique = Array.from(new Map(allMemories.map((m) => [m.id, m])).values());

    if (unique.length === 0) return "";

    // Mark memories as used
    for (const mem of unique) {
      await this.markUsed(mem.id);
    }

    // Format as context string
    const lines = unique
      .sort((a, b) => b.confidence - a.confidence)
      .map((m) => `[${m.type}] ${m.key}: ${m.content}`);

    return `## Learned Patterns & Context\n${lines.join("\n")}`;
  }

  /**
   * Update a memory entry
   */
  async updateMemory(
    id: string,
    updates: Partial<Pick<MemoryEntry, "content" | "confidence" | "key" | "context">>
  ): Promise<void> {
    const db = getDb();
    db.update(schema.memoryEntries)
      .set({ ...updates, updatedAt: now() })
      .where(eq(schema.memoryEntries.id, id))
      .run();
  }

  /**
   * Delete a memory entry
   */
  async deleteMemory(id: string): Promise<void> {
    const db = getDb();
    db.delete(schema.memoryEntries)
      .where(eq(schema.memoryEntries.id, id))
      .run();
  }

  /**
   * Mark a memory as used (increment count, update timestamp)
   */
  private async markUsed(id: string): Promise<void> {
    const db = getDb();
    const entry = db
      .select()
      .from(schema.memoryEntries)
      .where(eq(schema.memoryEntries.id, id))
      .get();

    if (entry) {
      db.update(schema.memoryEntries)
        .set({
          usageCount: (entry.usageCount || 0) + 1,
          lastUsedAt: now(),
        })
        .where(eq(schema.memoryEntries.id, id))
        .run();
    }
  }

  private mapToMemoryEntry(row: typeof schema.memoryEntries.$inferSelect): MemoryEntry {
    return {
      id: row.id,
      agentId: row.agentId,
      projectId: row.projectId,
      type: row.type as MemoryEntry["type"],
      key: row.key,
      content: row.content,
      context: row.context,
      confidence: row.confidence ?? 0.5,
      usageCount: row.usageCount ?? 0,
      lastUsedAt: row.lastUsedAt ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}

// Singleton
export const memoryStore = new MemoryStore();
