import { NextRequest, NextResponse } from 'next/server';
import { searchFiles } from '@/lib/db';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const type = searchParams.get('type') || '';

  try {
    const results = searchFiles(q, type || undefined);
    return NextResponse.json(results);
  } catch (err) {
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
