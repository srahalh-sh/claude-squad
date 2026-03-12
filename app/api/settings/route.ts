import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { now } from "@/lib/utils";
import { decrypt } from "@/lib/encryption";

export async function GET() {
  try {
    const db = getDb();
    const allSettings = db.select().from(schema.settings).all();

    const result: Record<string, string> = {};
    for (const s of allSettings) {
      // Don't expose encrypted values directly - just indicate they're set
      result[s.key] = s.isEncrypted ? "[ENCRYPTED]" : s.value;
    }

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const updates = await req.json() as Record<string, string>;
    const db = getDb();
    const timestamp = now();

    for (const [key, value] of Object.entries(updates)) {
      const existing = db
        .select()
        .from(schema.settings)
        .where(eq(schema.settings.key, key))
        .get();

      if (existing) {
        db.update(schema.settings)
          .set({ value, updatedAt: timestamp })
          .where(eq(schema.settings.key, key))
          .run();
      } else {
        db.insert(schema.settings)
          .values({ key, value, updatedAt: timestamp })
          .run();
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
