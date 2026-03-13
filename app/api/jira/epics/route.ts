import { NextResponse } from "next/server";
import { JiraClient } from "@/lib/jira/client";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { inArray } from "drizzle-orm";
import { decrypt } from "@/lib/encryption";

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

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const epicKey = searchParams.get("epicKey");
    const projectKey = searchParams.get("projectKey");

    const client = await getJiraClient();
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
