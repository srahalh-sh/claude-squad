import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export interface GitHubPR {
  number: number;
  title: string;
  url: string;
  state: string;
  reviewDecision: string | null;
  headBranch: string;
  baseBranch: string;
  createdAt: string;
}

export interface CreatePRInput {
  title: string;
  body: string;
  head: string;
  base?: string;
  repoPath: string;
}

export class GitHubClient {
  /**
   * Check if gh CLI is available and authenticated
   */
  async checkAuth(): Promise<{ ok: boolean; user?: string; error?: string }> {
    try {
      const { stdout } = await execAsync("gh auth status 2>&1");
      const userMatch = stdout.match(/Logged in to .+ as (.+)/);
      return { ok: true, user: userMatch?.[1]?.trim() };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  /**
   * Create a pull request using gh CLI
   */
  async createPR(input: CreatePRInput): Promise<GitHubPR> {
    const { title, body, head, base = "main", repoPath } = input;

    // Push the branch first
    try {
      await execAsync(`git push -u origin ${head}`, { cwd: repoPath });
    } catch {
      // Branch might already be pushed
    }

    const { stdout } = await execAsync(
      `gh pr create --title "${this.escapeShell(title)}" --body "${this.escapeShell(body)}" --head "${head}" --base "${base}" --json number,title,url,state,headRefName,baseRefName,createdAt`,
      { cwd: repoPath }
    );

    const pr = JSON.parse(stdout);
    return {
      number: pr.number,
      title: pr.title,
      url: pr.url,
      state: pr.state,
      reviewDecision: null,
      headBranch: pr.headRefName,
      baseBranch: pr.baseRefName,
      createdAt: pr.createdAt,
    };
  }

  /**
   * Get PR status for a branch
   */
  async getPRForBranch(branch: string, repoPath: string): Promise<GitHubPR | null> {
    try {
      const { stdout } = await execAsync(
        `gh pr list --head "${branch}" --json number,title,url,state,reviewDecision,headRefName,baseRefName,createdAt --limit 1`,
        { cwd: repoPath }
      );

      const prs = JSON.parse(stdout);
      if (prs.length === 0) return null;

      const pr = prs[0];
      return {
        number: pr.number,
        title: pr.title,
        url: pr.url,
        state: pr.state,
        reviewDecision: pr.reviewDecision,
        headBranch: pr.headRefName,
        baseBranch: pr.baseRefName,
        createdAt: pr.createdAt,
      };
    } catch {
      return null;
    }
  }

  /**
   * Get all open PRs for a repo
   */
  async listOpenPRs(repoPath: string): Promise<GitHubPR[]> {
    try {
      const { stdout } = await execAsync(
        `gh pr list --state open --json number,title,url,state,reviewDecision,headRefName,baseRefName,createdAt`,
        { cwd: repoPath }
      );

      const prs = JSON.parse(stdout);
      return prs.map((pr: Record<string, unknown>) => ({
        number: pr.number,
        title: pr.title,
        url: pr.url,
        state: pr.state,
        reviewDecision: pr.reviewDecision,
        headBranch: pr.headRefName,
        baseBranch: pr.baseRefName,
        createdAt: pr.createdAt,
      }));
    } catch {
      return [];
    }
  }

  /**
   * Merge a PR
   */
  async mergePR(prNumber: number, repoPath: string): Promise<boolean> {
    try {
      await execAsync(`gh pr merge ${prNumber} --squash --delete-branch`, {
        cwd: repoPath,
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get the default branch name for a repo
   */
  async getDefaultBranch(repoPath: string): Promise<string> {
    try {
      const { stdout } = await execAsync(
        `gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name'`,
        { cwd: repoPath }
      );
      return stdout.trim() || "main";
    } catch {
      return "main";
    }
  }

  private escapeShell(str: string): string {
    return str.replace(/"/g, '\\"').replace(/\$/g, "\\$").replace(/`/g, "\\`");
  }
}

// Singleton
export const githubClient = new GitHubClient();
