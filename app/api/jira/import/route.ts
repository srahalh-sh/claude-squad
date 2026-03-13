import { NextResponse } from "next/server";
import { JiraClient } from "@/lib/jira/client";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { eq, inArray } from "drizzle-orm";
import { decrypt } from "@/lib/encryption";
import { generateId, now } from "@/lib/utils";
import type { TaskPriority, KanbanColumn } from "@/types/task";

async function getJiraClient(): Promise<JiraClient | null> {
  const db = getDb();
  const rows = await db.select().from(schema.settings).where(
    inArray(schema.settings.key, ["jira.baseUrl", "jira.email", "jira.apiToken"])
  );
  const map = Object.fromEntries(rows.map(r => [r.key, r.value]));
  const baseUrl = map["jira.baseUrl"];
  const email = map["jira.email"];
  const apiToken = map["jira.apiToken"];

  if (!baseUrl || !email || !apiToken) return null;

  return new JiraClient({
    baseUrl,
    email,
    apiToken: decrypt(apiToken),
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

    // Batch fetch all existing jira keys in one query
    const issueKeys = issues.map((i) => i.key);
    const existingRows = issueKeys.length > 0
      ? await db.select({ jiraKey: schema.tasks.jiraKey }).from(schema.tasks).where(inArray(schema.tasks.jiraKey, issueKeys))
      : [];
    const existingKeys = new Set(existingRows.map((r) => r.jiraKey));

    const newIssues = issues.filter((i) => !existingKeys.has(i.key));

    if (newIssues.length > 0) {
      const values = newIssues.map((issue, idx) => {
        const { status, column } = mapJiraStatus(issue.status);
        return {
          id: generateId(),
          projectId,
          title: issue.summary,
          description: issue.description,
          status,
          column,
          priority: mapJiraPriority(issue.priority),
          labels: JSON.stringify(issue.labels),
          jiraKey: issue.key,
          jiraSyncedAt: timestamp,
          orderIndex: idx,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
      });
      await db.insert(schema.tasks).values(values);
      for (const v of values) imported.push(v.jiraKey!);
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
