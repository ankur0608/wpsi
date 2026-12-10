import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json(
    {
      success: false,
      source: 'OJAS',
      officialPortal: 'https://ojas.gujarat.gov.in/',
      message: 'The official OJAS recruitment feed is unavailable.',
      total: 0,
      exams: [],
    },
    {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}
