import { type ChildProcess } from 'child_process';
import { claudeCLI } from './cli';
import { eventBus, EVENTS } from '@/lib/events';
import type { SpawnClaudeOptions } from '@/types/claude';

export interface ActiveSession {
  process: ChildProcess;
  processId: number;
  agentId: string;
  taskId: string;
  startedAt: number;
}

export interface StartSessionOptions extends SpawnClaudeOptions {
  agentId: string;
  taskId: string;
  /** The session ID to use (must be unique; caller generates it). */
  sessionId: string;
}

class SessionManager {
  private sessions = new Map<string, ActiveSession>();

  /**
   * Spawn claude for the given session and register it in the active map.
   * The caller is responsible for generating a unique sessionId.
   */
  startSession(options: StartSessionOptions): ActiveSession {
    const { agentId, taskId, sessionId } = options;

    if (this.sessions.has(sessionId)) {
      throw new Error(`Session ${sessionId} is already active`);
    }

    const child = claudeCLI.spawn(sessionId, options);

    const processId = child.pid;
    if (processId == null) {
      throw new Error('Failed to get PID from spawned claude process');
    }

    const session: ActiveSession = {
      process: child,
      processId,
      agentId,
      taskId,
      startedAt: Date.now(),
    };

    this.sessions.set(sessionId, session);

    // Auto-remove from map when the process ends
    const cleanup = () => {
      this.sessions.delete(sessionId);
    };
    eventBus.on(EVENTS.claudeDone(sessionId), cleanup);

    return session;
  }

  /**
   * Kill the process for a session and remove it from the map.
   * Returns true if the session existed, false otherwise.
   */
  stopSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) return false;

    try {
      session.process.kill('SIGTERM');
    } catch {
      // Process may have already exited
    }

    this.sessions.delete(sessionId);
    eventBus.emit(EVENTS.claudeDone(sessionId), { code: null, stopped: true });
    return true;
  }

  getSession(sessionId: string): ActiveSession | undefined {
    return this.sessions.get(sessionId);
  }

  getActiveSessions(): Map<string, ActiveSession> {
    return new Map(this.sessions);
  }

  /**
   * Kill all active processes. Called on server shutdown.
   */
  cleanup(): void {
    for (const [sessionId, session] of this.sessions) {
      try {
        session.process.kill('SIGTERM');
      } catch {
        // ignore
      }
      eventBus.emit(EVENTS.claudeDone(sessionId), { code: null, stopped: true });
    }
    this.sessions.clear();
  }
}

// Singleton
export const sessionManager = new SessionManager();
