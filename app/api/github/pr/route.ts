import { NextResponse } from "next/server";
import { githubClient } from "@/lib/github/client";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { now } from "@/lib/utils";

export async function POST(req: Request) {
  try {
    const { taskId, title, body, repoPath } = await req.json();

    if (!taskId || !title || !repoPath) {
      return NextResponse.json(
        { error: "taskId, title, and repoPath are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const task = db.select().from(schema.tasks).where(eq(schema.tasks.id, taskId)).get();
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    if (!task.worktreeBranch) {
      return NextResponse.json(
        { error: "Task has no worktree branch" },
        { status: 400 }
      );
    }

    const defaultBranch = await githubClient.getDefaultBranch(repoPath);

    const pr = await githubClient.createPR({
      title,
      body: body || `## Task: ${task.title}\n\n${task.description || "No description"}\n\n${task.jiraKey ? `Jira: ${task.jiraKey}` : ""}\n\n---\n*Created by Claude Squad*`,
      head: task.worktreeBranch,
      base: defaultBranch,
      repoPath,
    });

    // Update task with PR info
    db.update(schema.tasks)
      .set({
        githubPrUrl: pr.url,
        githubPrNumber: pr.number,
        status: "done",
        column: "done",
        updatedAt: now(),
        completedAt: now(),
      })
      .where(eq(schema.tasks.id, taskId))
      .run();

    return NextResponse.json(pr);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
