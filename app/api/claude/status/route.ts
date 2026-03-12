import { NextResponse } from 'next/server';
import { claudeCLI } from '@/lib/claude/cli';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const status = await claudeCLI.checkAuth();
    return NextResponse.json(status);
  } catch (error) {
    return NextResponse.json(
      {
        isAuthenticated: false,
        version: null,
        error: String(error),
      },
      { status: 500 },
    );
  }
}
