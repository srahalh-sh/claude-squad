import { NextResponse } from "next/server";
import { memoryStore } from "@/lib/memory/store";

export async function POST(req: Request) {
  try {
    const input = await req.json();

    if (!input.projectId || !input.query) {
      return NextResponse.json(
        { error: "projectId and query are required" },
        { status: 400 }
      );
    }

    const results = await memoryStore.searchMemories(input);
    return NextResponse.json(results);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
