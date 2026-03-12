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
    const project = db.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get();
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const worktrees = await worktreeManager.listWorktrees(project.path);

    // Merge with DB records for status
    const dbWorktrees = db
      .select()
      .from(schema.worktrees)
      .where(eq(schema.worktrees.projectId, projectId))
      .all();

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
    const project = db.select().from(schema.projects).where(eq(schema.projects.id, projectId)).get();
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

    db.insert(schema.worktrees)
      .values({
        id,
        projectId,
        taskId,
        agentId,
        path,
        branch,
        status: "active",
        createdAt: timestamp,
      })
      .run();

    // Update task with worktree info
    if (taskId) {
      db.update(schema.tasks)
        .set({ worktreePath: path, worktreeBranch: branch, updatedAt: timestamp })
        .where(eq(schema.tasks.id, taskId))
        .run();
    }

    return NextResponse.json({ id, path, branch });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
