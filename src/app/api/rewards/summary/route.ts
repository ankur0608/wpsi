import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { getStudentRewardsSummary } from '@/lib/rewards-engine';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const summary = await getStudentRewardsSummary(session.userId);
    return NextResponse.json({ success: true, data: summary }, { status: 200 });
  } catch (error) {
    console.error('GET /api/rewards/summary error:', error);
    return NextResponse.json({ error: 'Failed to load rewards summary' }, { status: 500 });
  }
}
