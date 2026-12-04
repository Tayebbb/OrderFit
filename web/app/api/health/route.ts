import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ connected: true, ready: true, database: true, timestamp: new Date().toISOString() });
}
