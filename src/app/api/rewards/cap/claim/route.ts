import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { submitChampionCapClaim } from '@/lib/rewards-engine';

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const claim = await submitChampionCapClaim(session.userId);
    return NextResponse.json({ success: true, data: claim }, { status: 200 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Cap claim failed';
    if (msg === 'CAP_NOT_ELIGIBLE') {
      return NextResponse.json(
        { error: 'All six Champion Cap conditions must be met before claiming.' },
        { status: 400 }
      );
    }
    if (msg === 'INVALID_CAP_TRANSITION') {
      return NextResponse.json(
        { error: 'Cap claim has already been submitted or distributed.' },
        { status: 409 }
      );
    }
    console.error('POST /api/rewards/cap/claim error:', error);
    return NextResponse.json({ error: 'Failed to submit Champion Cap claim' }, { status: 500 });
  }
}
