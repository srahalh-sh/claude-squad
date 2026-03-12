import { NextResponse } from 'next/server';
import { runMigrations } from '@/lib/db/migrate';
import { seedDefaultAgents } from '@/lib/db/seed';

export async function POST() {
  try {
    runMigrations();
    seedDefaultAgents();
    return NextResponse.json({ success: true, message: 'Database initialized' });
  } catch (error) {
    console.error('[API /init] Error:', error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
