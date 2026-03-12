import { NextResponse } from "next/server";
import { memoryStore } from "@/lib/memory/store";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId");
    const agentId = searchParams.get("agentId") || undefined;

    if (!projectId) {
      return NextResponse.json({ error: "projectId required" }, { status: 400 });
    }

    const memories = await memoryStore.getMemories(projectId, agentId);
    return NextResponse.json(memories);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const input = await req.json();

    if (!input.projectId || !input.type || !input.key || !input.content) {
      return NextResponse.json(
        { error: "projectId, type, key, and content are required" },
        { status: 400 }
      );
    }

    const entry = await memoryStore.addMemory(input);
    return NextResponse.json(entry);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
