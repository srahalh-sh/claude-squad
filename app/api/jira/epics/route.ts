import { NextResponse } from "next/server";
import { JiraClient } from "@/lib/jira/client";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { decrypt } from "@/lib/encryption";

function getJiraClient(): JiraClient | null {
  const db = getDb();
  const baseUrl = db.select().from(schema.settings).where(eq(schema.settings.key, "jira.baseUrl")).get();
  const email = db.select().from(schema.settings).where(eq(schema.settings.key, "jira.email")).get();
  const apiToken = db.select().from(schema.settings).where(eq(schema.settings.key, "jira.apiToken")).get();

  if (!baseUrl || !email || !apiToken) return null;

  return new JiraClient({
    baseUrl: baseUrl.value,
    email: email.value,
    apiToken: decrypt(apiToken.value),
  });
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const epicKey = searchParams.get("epicKey");
    const projectKey = searchParams.get("projectKey");

    const client = getJiraClient();
    if (!client) {
      return NextResponse.json({ error: "Jira not configured" }, { status: 400 });
    }

    if (epicKey) {
      const epic = await client.getEpicWithChildren(epicKey);
      return NextResponse.json(epic);
    }

    if (projectKey) {
      const epics = await client.searchIssues(
        `project = "${projectKey}" AND issuetype = Epic ORDER BY created DESC`
      );
      return NextResponse.json(epics);
    }

    return NextResponse.json({ error: "Provide epicKey or projectKey" }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
