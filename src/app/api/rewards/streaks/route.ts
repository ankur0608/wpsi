import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { getStudentRewardsSummary } from '@/lib/rewards-engine';
import { milestonesThrough } from '@/lib/xp';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const summary = await getStudentRewardsSummary(session.userId);
    const unlocked = milestonesThrough(summary.streaks.bestStreak, summary.policy);
    const claimedSet = new Set(summary.streaks.claimedIds);

    return NextResponse.json({
      success: true,
      data: {
        todayIST: summary.todayIST,
        ...summary.streaks,
        unlockedMilestones: unlocked.map((m) => ({
          ...m,
          claimed: claimedSet.has(m.id),
        })),
        streakPolicy: summary.policy.earning.streak,
      },
    });
  } catch (error) {
    console.error('GET /api/rewards/streaks error:', error);
    return NextResponse.json({ error: 'Failed to load streaks' }, { status: 500 });
  }
}
