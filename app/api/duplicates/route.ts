import { NextResponse } from 'next/server';
import { getDuplicates } from '@/lib/db';

export async function GET() {
  const data = getDuplicates();
  return NextResponse.json(data);
}
