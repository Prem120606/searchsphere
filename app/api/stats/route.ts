import { NextResponse } from 'next/server';
import { getStats, getRecentSearches } from '@/lib/db';

export async function GET() {
  const stats = getStats();
  const recent = getRecentSearches();
  return NextResponse.json({ stats, recent });
}
