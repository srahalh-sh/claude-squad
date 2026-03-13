import { NextResponse } from "next/server";
import { worktreeManager } from "@/lib/worktree/manager";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { generateId, now } from "@/lib/utils";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");

    if (!projectId) {
      return NextResponse.json({ error: "projectId required" }, { status: 400 });
    }

    const db = getDb();
    const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const worktrees = await worktreeManager.listWorktrees(project.path);

    // Merge with DB records for status
    const dbWorktrees = await db
      .select()
      .from(schema.worktrees)
      .where(eq(schema.worktrees.projectId, projectId));

    const merged = worktrees.map((wt) => {
      const dbRecord = dbWorktrees.find((dw) => dw.path === wt.path);
      return { ...wt, ...dbRecord };
    });

    return NextResponse.json(merged);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { projectId, taskId, agentId, agentRole, taskSlug } = await req.json();

    const db = getDb();
    const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const { path, branch } = await worktreeManager.createWorktree(
      project.path,
      agentRole,
      taskId,
      taskSlug
    );

    const id = generateId();
    const timestamp = now();

    await db.insert(schema.worktrees)
      .values({
        id,
        projectId,
        taskId,
        agentId,
        path,
        branch,
        status: "active",
        createdAt: timestamp,
      });

    // Update task with worktree info
    if (taskId) {
      await db.update(schema.tasks)
        .set({ worktreePath: path, worktreeBranch: branch, updatedAt: timestamp })
        .where(eq(schema.tasks.id, taskId));
    }

    return NextResponse.json({ id, path, branch });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
