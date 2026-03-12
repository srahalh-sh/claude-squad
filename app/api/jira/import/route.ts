import { NextResponse } from "next/server";
import { JiraClient } from "@/lib/jira/client";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { decrypt } from "@/lib/encryption";
import { generateId, now } from "@/lib/utils";
import type { TaskPriority, KanbanColumn } from "@/types/task";

async function getJiraClient(): Promise<JiraClient | null> {
  const db = getDb();
  const [baseUrl] = await db.select().from(schema.settings).where(eq(schema.settings.key, "jira.baseUrl"));
  const [email] = await db.select().from(schema.settings).where(eq(schema.settings.key, "jira.email"));
  const [apiToken] = await db.select().from(schema.settings).where(eq(schema.settings.key, "jira.apiToken"));

  if (!baseUrl || !email || !apiToken) return null;

  return new JiraClient({
    baseUrl: baseUrl.value,
    email: email.value,
    apiToken: decrypt(apiToken.value),
  });
}

function mapJiraPriority(priority: string): TaskPriority {
  const lower = priority.toLowerCase();
  if (lower === "highest" || lower === "critical") return "critical";
  if (lower === "high") return "high";
  if (lower === "low" || lower === "lowest") return "low";
  return "medium";
}

function mapJiraStatus(status: string): { status: string; column: KanbanColumn } {
  const lower = status.toLowerCase();
  if (lower.includes("done") || lower.includes("closed") || lower.includes("resolved")) {
    return { status: "done", column: "done" };
  }
  if (lower.includes("review") || lower.includes("qa")) {
    return { status: "in_review", column: "in_review" };
  }
  if (lower.includes("progress") || lower.includes("dev") || lower.includes("coding")) {
    return { status: "coding", column: "in_progress" };
  }
  return { status: "todo", column: "todo" };
}

export async function POST(req: Request) {
  try {
    const { mode, epicKey, jql, label, projectId } = await req.json();

    if (!projectId) {
      return NextResponse.json({ error: "projectId is required" }, { status: 400 });
    }

    const client = await getJiraClient();
    if (!client) {
      return NextResponse.json({ error: "Jira not configured" }, { status: 400 });
    }

    let issues;
    if (mode === "epic" && epicKey) {
      const epic = await client.getEpicWithChildren(epicKey);
      issues = epic.childIssues;
    } else if (mode === "jql" && jql) {
      issues = await client.searchIssues(jql);
    } else if (mode === "label" && label) {
      issues = await client.getIssuesByLabel(label);
    } else if (mode === "my_issues") {
      issues = await client.getMyIssues();
    } else {
      return NextResponse.json({ error: "Invalid import mode" }, { status: 400 });
    }

    const db = getDb();
    const timestamp = now();
    const imported: string[] = [];

    for (const issue of issues) {
      // Skip if already imported
      const [existing] = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.jiraKey, issue.key));

      if (existing) continue;

      const { status, column } = mapJiraStatus(issue.status);
      const id = generateId();

      await db.insert(schema.tasks)
        .values({
          id,
          projectId,
          title: issue.summary,
          description: issue.description,
          status,
          column,
          priority: mapJiraPriority(issue.priority),
          labels: JSON.stringify(issue.labels),
          jiraKey: issue.key,
          jiraSyncedAt: timestamp,
          orderIndex: imported.length,
          createdAt: timestamp,
          updatedAt: timestamp,
        });

      imported.push(issue.key);
    }

    return NextResponse.json({
      imported: imported.length,
      skipped: issues.length - imported.length,
      keys: imported,
    });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
