import { NextResponse } from "next/server";
import { JiraClient } from "@/lib/jira/client";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { encrypt } from "@/lib/encryption";
import { now } from "@/lib/utils";

export async function POST(req: Request) {
  try {
    const { baseUrl, email, apiToken } = await req.json();

    if (!baseUrl || !email || !apiToken) {
      return NextResponse.json(
        { error: "baseUrl, email, and apiToken are required" },
        { status: 400 }
      );
    }

    // Test connection
    const client = new JiraClient({ baseUrl, email, apiToken });
    const result = await client.testConnection();

    if (!result.ok) {
      return NextResponse.json(
        { error: `Connection failed: ${result.error}` },
        { status: 400 }
      );
    }

    // Save encrypted credentials
    const db = getDb();
    const timestamp = now();
    const settings = [
      { key: "jira.baseUrl", value: baseUrl, isEncrypted: 0 },
      { key: "jira.email", value: email, isEncrypted: 0 },
      { key: "jira.apiToken", value: encrypt(apiToken), isEncrypted: 1 },
    ];

    for (const setting of settings) {
      const existing = db
        .select()
        .from(schema.settings)
        .where(eq(schema.settings.key, setting.key))
        .get();

      if (existing) {
        db.update(schema.settings)
          .set({ value: setting.value, isEncrypted: setting.isEncrypted, updatedAt: timestamp })
          .where(eq(schema.settings.key, setting.key))
          .run();
      } else {
        db.insert(schema.settings)
          .values({ ...setting, updatedAt: timestamp })
          .run();
      }
    }

    return NextResponse.json({ ok: true, user: result.user });
  } catch (error) {
    return NextResponse.json(
      { error: String(error) },
      { status: 500 }
    );
  }
}
