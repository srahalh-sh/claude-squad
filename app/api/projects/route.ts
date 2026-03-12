import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { generateId, now } from "@/lib/utils";

export async function GET() {
  try {
    const db = getDb();
    const projects = db.select().from(schema.projects).all();
    return NextResponse.json(projects);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { name, path, jiraProjectKey, githubOwner, githubRepo } = await req.json();

    if (!name || !path) {
      return NextResponse.json({ error: "name and path are required" }, { status: 400 });
    }

    const db = getDb();
    const id = generateId();
    const timestamp = now();

    db.insert(schema.projects)
      .values({
        id,
        name,
        path,
        jiraProjectKey: jiraProjectKey || null,
        jiraBaseUrl: null,
        githubOwner: githubOwner || null,
        githubRepo: githubRepo || null,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();

    const project = db.select().from(schema.projects).where(eq(schema.projects.id, id)).get();
    return NextResponse.json(project);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
