import { NextResponse } from 'next/server';
import { initDb } from '@/lib/db';
import { seedDefaultAgents } from '@/lib/db/seed';

export async function POST() {
  try {
    await initDb();
    await seedDefaultAgents();
    return NextResponse.json({ success: true, message: 'Database initialized' });
  } catch (error) {
    console.error('[API /init] Error:', error);
    return NextResponse.json(
      { success: false, error: String(error) },
      { status: 500 }
    );
  }
}
