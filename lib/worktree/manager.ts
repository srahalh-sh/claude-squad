import { exec } from "child_process";
import { promisify } from "util";
import path from "path";
import fs from "fs";
import { slugify } from "@/lib/utils";

const execAsync = promisify(exec);

export interface WorktreeInfo {
  path: string;
  branch: string;
  head: string;
  isMain: boolean;
}

export class WorktreeManager {
  /**
   * Create a new worktree for an agent/task
   */
  async createWorktree(
    repoPath: string,
    agentRole: string,
    taskId: string,
    taskSlug: string
  ): Promise<{ path: string; branch: string }> {
    const branchName = `agent/${agentRole}/${taskId}-${slugify(taskSlug)}`;
    const worktreeDir = path.join(repoPath, ".worktrees");
    const worktreePath = path.join(worktreeDir, `${agentRole}-${taskId}`);

    // Ensure .worktrees directory exists
    if (!fs.existsSync(worktreeDir)) {
      fs.mkdirSync(worktreeDir, { recursive: true });
    }

    // Add .worktrees to .gitignore if not already there
    const gitignorePath = path.join(repoPath, ".gitignore");
    if (fs.existsSync(gitignorePath)) {
      const content = fs.readFileSync(gitignorePath, "utf-8");
      if (!content.includes(".worktrees")) {
        fs.appendFileSync(gitignorePath, "\n.worktrees/\n");
      }
    }

    // Create worktree with a new branch from current HEAD
    try {
      await execAsync(
        `git worktree add "${worktreePath}" -b "${branchName}"`,
        { cwd: repoPath }
      );
    } catch (error) {
      // Branch might already exist, try without -b
      try {
        await execAsync(
          `git worktree add "${worktreePath}" "${branchName}"`,
          { cwd: repoPath }
        );
      } catch {
        throw new Error(`Failed to create worktree: ${error}`);
      }
    }

    return { path: worktreePath, branch: branchName };
  }

  /**
   * Remove a worktree and optionally delete its branch
   */
  async removeWorktree(
    repoPath: string,
    worktreePath: string,
    deleteBranch = false
  ): Promise<void> {
    // Get the branch name before removing
    let branch: string | null = null;
    if (deleteBranch) {
      try {
        const { stdout } = await execAsync(`git branch --show-current`, {
          cwd: worktreePath,
        });
        branch = stdout.trim();
      } catch {
        // Worktree might not exist anymore
      }
    }

    try {
      await execAsync(`git worktree remove "${worktreePath}" --force`, {
        cwd: repoPath,
      });
    } catch {
      // Try prune if remove fails
      await execAsync(`git worktree prune`, { cwd: repoPath });
      if (fs.existsSync(worktreePath)) {
        fs.rmSync(worktreePath, { recursive: true, force: true });
      }
    }

    // Delete the branch if requested
    if (deleteBranch && branch) {
      try {
        await execAsync(`git branch -D "${branch}"`, { cwd: repoPath });
      } catch {
        // Branch might already be deleted
      }
    }
  }

  /**
   * List all worktrees for a repo
   */
  async listWorktrees(repoPath: string): Promise<WorktreeInfo[]> {
    try {
      const { stdout } = await execAsync(`git worktree list --porcelain`, {
        cwd: repoPath,
      });

      const worktrees: WorktreeInfo[] = [];
      let current: Partial<WorktreeInfo> = {};

      for (const line of stdout.split("\n")) {
        if (line.startsWith("worktree ")) {
          if (current.path) worktrees.push(current as WorktreeInfo);
          current = { path: line.replace("worktree ", ""), isMain: false };
        } else if (line.startsWith("HEAD ")) {
          current.head = line.replace("HEAD ", "");
        } else if (line.startsWith("branch ")) {
          current.branch = line.replace("branch refs/heads/", "");
        } else if (line === "bare" || line === "") {
          if (current.path && !worktrees.find((w) => w.path === current.path)) {
            current.isMain = worktrees.length === 0;
            if (current.path) worktrees.push(current as WorktreeInfo);
          }
          current = {};
        }
      }

      return worktrees.filter((w) => !w.isMain);
    } catch {
      return [];
    }
  }

  /**
   * Get the diff of changes in a worktree
   */
  async getWorktreeDiff(worktreePath: string): Promise<string> {
    try {
      const { stdout } = await execAsync(`git diff HEAD`, {
        cwd: worktreePath,
      });
      return stdout;
    } catch {
      return "";
    }
  }

  /**
   * Check if a worktree has uncommitted changes
   */
  async hasChanges(worktreePath: string): Promise<boolean> {
    try {
      const { stdout } = await execAsync(`git status --porcelain`, {
        cwd: worktreePath,
      });
      return stdout.trim().length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Commit all changes in a worktree
   */
  async commitChanges(
    worktreePath: string,
    message: string,
    author = "Claude Squad Agent"
  ): Promise<string | null> {
    try {
      await execAsync(`git add -A`, { cwd: worktreePath });
      const { stdout } = await execAsync(
        `git commit -m "${message.replace(/"/g, '\\"')}" --author="${author} <agent@claude-squad.local>"`,
        { cwd: worktreePath }
      );
      // Extract commit hash
      const match = stdout.match(/\[.+ ([a-f0-9]+)\]/);
      return match?.[1] || null;
    } catch {
      return null;
    }
  }

  /**
   * Push worktree branch to remote
   */
  async pushBranch(
    repoPath: string,
    branch: string
  ): Promise<boolean> {
    try {
      await execAsync(`git push -u origin "${branch}"`, { cwd: repoPath });
      return true;
    } catch {
      return false;
    }
  }
}

// Singleton
export const worktreeManager = new WorktreeManager();
