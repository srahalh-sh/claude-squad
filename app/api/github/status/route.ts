import { NextResponse } from "next/server";
import { githubClient } from "@/lib/github/client";

export async function GET() {
  try {
    const result = await githubClient.checkAuth();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: String(error) },
      { status: 500 }
    );
  }
}
