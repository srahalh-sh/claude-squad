import { spawn, type ChildProcess } from 'child_process';
import { OutputParser } from './output-parser';
import { eventBus, EVENTS } from '@/lib/events';
import type { SpawnClaudeOptions, ClaudeAuthStatus, ClaudeStreamEvent } from '@/types/claude';

const CLAUDE_BIN = process.env.CLAUDE_BIN ?? 'claude';

export interface SpawnResult {
  process: ChildProcess;
  sessionId: string;
}

export class ClaudeCLI {
  private processes = new Map<number, ChildProcess>();

  /**
   * Spawn a `claude` child process and stream its output as events.
   * Returns immediately with the ChildProcess; events are emitted on the
   * eventBus under `EVENTS.claudeStream(sessionId)` and
   * `EVENTS.claudeDone(sessionId)`.
   */
  private scheduleKill(child: ChildProcess, maxDurationMs: number, onTimeout: () => void): NodeJS.Timeout {
    return setTimeout(() => {
      if (child.exitCode !== null || child.killed) return;
      onTimeout();
      child.kill('SIGTERM');
      const forceKill = setTimeout(() => {
        if (child.exitCode !== null || child.killed) return;
        child.kill('SIGKILL');
      }, 5000);
      // Don't block process exit waiting for this timer
      forceKill.unref();
    }, maxDurationMs);
  }

  spawn(sessionId: string, options: SpawnClaudeOptions): ChildProcess {
    const {
      systemPrompt,
      model,
      permissionMode = 'dontAsk',
      worktreePath,
      allowedTools,
      maxBudgetUsd,
      prompt,
      additionalDirs,
      appendSystemPrompt,
      maxDurationMs = 600_000,
    } = options;

    const args: string[] = [
      '--print',
      '--verbose',
      '--output-format', 'stream-json',
      '--system-prompt', systemPrompt,
      '--model', model,
      '--permission-mode', permissionMode,
    ];

    if (worktreePath) {
      args.push('--add-dir', worktreePath);
    }

    if (additionalDirs?.length) {
      for (const dir of additionalDirs) {
        args.push('--add-dir', dir);
      }
    }

    if (options.sessionId) {
      args.push('--session-id', options.sessionId);
    }

    if (allowedTools?.length) {
      args.push('--allowedTools', allowedTools.join(','));
    }

    if (maxBudgetUsd != null) {
      args.push('--max-budget-usd', String(maxBudgetUsd));
    }

    if (appendSystemPrompt) {
      args.push('--append-system-prompt', appendSystemPrompt);
    }

    args.push(prompt);

    // Remove CLAUDECODE so nested Claude CLI sessions are allowed
    const spawnEnv = { ...process.env };
    delete spawnEnv.CLAUDECODE;
    delete spawnEnv.CLAUDE_SESSION_ID;

    const child = spawn(CLAUDE_BIN, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: spawnEnv,
    });

    if (child.pid != null) {
      this.processes.set(child.pid, child);
    }

    const killTimer = this.scheduleKill(child, maxDurationMs, () => {
      console.warn(`[ClaudeCLI][${sessionId}] process timed out after ${maxDurationMs}ms`);
      eventBus.emit(EVENTS.claudeStream(sessionId), {
        type: 'system:error',
        timestamp: Date.now(),
        data: { message: `Process timed out after ${maxDurationMs}ms` },
      });
    });

    const parser = new OutputParser((event: ClaudeStreamEvent) => {
      eventBus.emit(EVENTS.claudeStream(sessionId), event);
    });

    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => {
      parser.push(chunk);
    });

    child.stderr?.setEncoding('utf8');
    child.stderr?.on('data', (chunk: string) => {
      console.error(`[ClaudeCLI][${sessionId}] stderr:`, chunk);
      eventBus.emit(EVENTS.claudeStream(sessionId), {
        type: 'system:error',
        timestamp: Date.now(),
        data: { message: chunk.trim() },
      });
    });

    child.on('close', (code) => {
      clearTimeout(killTimer);
      parser.flush();
      if (child.pid != null) {
        this.processes.delete(child.pid);
      }
      eventBus.emit(EVENTS.claudeDone(sessionId), { code });
    });

    child.on('error', (err) => {
      clearTimeout(killTimer);
      if (child.pid != null) {
        this.processes.delete(child.pid);
      }
      eventBus.emit(EVENTS.claudeStream(sessionId), {
        type: 'system:error',
        timestamp: Date.now(),
        data: { message: err.message },
      });
      eventBus.emit(EVENTS.claudeDone(sessionId), { code: 1, error: err.message });
    });

    return child;
  }

  /**
   * Run Claude once in non-streaming text mode and return the full response.
   * Used by the chat respond route to get a plain-text reply without streaming.
   */
  runOnce(options: {
    systemPrompt: string;
    model: string;
    prompt: string;
    permissionMode?: string | null;
    maxDurationMs?: number;
  }): Promise<string> {
    return new Promise((resolve, reject) => {
      const { systemPrompt, model, prompt, permissionMode, maxDurationMs = 600_000 } = options;

      const args: string[] = [
        '--print',
        '--output-format', 'text',
        '--system-prompt', systemPrompt,
        '--model', model,
        '--permission-mode', (permissionMode && permissionMode !== 'dontAsk' && permissionMode !== 'bypassPermissions')
          ? permissionMode
          : 'bypassPermissions',
      ];

      args.push(prompt);

      const spawnEnv = { ...process.env };
      delete spawnEnv.CLAUDECODE;
      delete spawnEnv.CLAUDE_SESSION_ID;

      const child = spawn(CLAUDE_BIN, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: spawnEnv,
      });

      const chunks: string[] = [];
      const errChunks: string[] = [];

      const killTimer = this.scheduleKill(child, maxDurationMs, () => {
        console.warn(`[ClaudeCLI.runOnce] process timed out after ${maxDurationMs}ms`);
      });

      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data', (d: string) => chunks.push(d));

      child.stderr?.setEncoding('utf8');
      child.stderr?.on('data', (d: string) => errChunks.push(d));

      child.on('error', (err) => {
        clearTimeout(killTimer);
        reject(new Error(`Claude CLI error: ${err.message}`));
      });

      child.on('close', (code) => {
        clearTimeout(killTimer);
        const output = chunks.join('').trim();
        const errOutput = errChunks.join('').trim();

        if (errOutput) {
          console.error('[ClaudeCLI.runOnce] stderr:', errOutput);
        }

        if (child.killed && !output) {
          reject(new Error(`Claude CLI process timed out after ${maxDurationMs}ms`));
        } else if (output) {
          resolve(output);
        } else if (code !== 0) {
          reject(new Error(errOutput || `Claude CLI exited with code ${code}`));
        } else {
          resolve('(no response)');
        }
      });
    });
  }

  /**
   * Kill a running process by its PID.
   */
  stop(processId: number): boolean {
    const child = this.processes.get(processId);
    if (!child) return false;
    child.kill('SIGTERM');
    this.processes.delete(processId);
    return true;
  }

  /**
   * Check whether the `claude` binary is installed and authenticated.
   * Runs `claude --version` and interprets the result.
   */
  async checkAuth(): Promise<ClaudeAuthStatus> {
    return new Promise((resolve) => {
      let stdout = '';
      let stderr = '';

      const child = spawn(CLAUDE_BIN, ['--version'], {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env },
      });

      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data', (d: string) => { stdout += d; });

      child.stderr?.setEncoding('utf8');
      child.stderr?.on('data', (d: string) => { stderr += d; });

      child.on('error', (err) => {
        resolve({
          isAuthenticated: false,
          version: null,
          error: `Claude CLI not found: ${err.message}`,
        });
      });

      child.on('close', (code) => {
        if (code !== 0) {
          resolve({
            isAuthenticated: false,
            version: null,
            error: stderr.trim() || `claude --version exited with code ${code}`,
          });
          return;
        }

        const versionMatch = stdout.match(/(\d+\.\d+\.\d+)/);
        const version = versionMatch ? versionMatch[1] : stdout.trim();

        // If stderr contains "not logged in" / auth error → not authenticated
        const lowerErr = stderr.toLowerCase();
        const authError =
          lowerErr.includes('not logged in') ||
          lowerErr.includes('not authenticated') ||
          lowerErr.includes('login');

        if (authError) {
          resolve({
            isAuthenticated: false,
            version,
            error: stderr.trim(),
          });
        } else {
          resolve({
            isAuthenticated: true,
            version,
            error: null,
          });
        }
      });
    });
  }
}

// Module-level singleton
export const claudeCLI = new ClaudeCLI();
