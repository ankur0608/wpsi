import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { claimStreakMilestones } from '@/lib/rewards-engine';

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { family, threshold } = body as { family?: 'weekly' | 'monthly'; threshold?: number };

    const target =
      family && typeof threshold === 'number'
        ? { family, threshold }
        : undefined;

    const result = await claimStreakMilestones(session.userId, target);
    return NextResponse.json({ success: true, data: result }, { status: 200 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to claim milestone';
    if (msg === 'NO_ELIGIBLE_MILESTONES') {
      return NextResponse.json({ error: 'No eligible streak milestone to claim' }, { status: 400 });
    }
    console.error('POST /api/rewards/streaks/claim error:', error);
    return NextResponse.json({ error: 'Failed to claim streak milestone' }, { status: 500 });
  }
}
