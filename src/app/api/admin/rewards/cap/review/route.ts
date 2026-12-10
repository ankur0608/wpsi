import { NextRequest, NextResponse } from 'next/server';
import { getAdminFromRequest } from '@/lib/admin-auth';
import { reviewOrDistributeChampionCap } from '@/lib/rewards-engine';

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const { userId, decision, reason } = body as {
      userId?: string;
      decision?: 'approved' | 'rejected';
      reason?: string;
    };

    if (!userId || (decision !== 'approved' && decision !== 'rejected')) {
      return NextResponse.json({ error: 'Invalid userId or decision' }, { status: 400 });
    }

    const updated = await reviewOrDistributeChampionCap({
      userId,
      toStatus: decision,
      actorId: `admin:${admin.id}:${admin.email}`,
      reason,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Review failed';
    if (msg === 'CAP_CLAIM_NOT_FOUND') {
      return NextResponse.json({ error: 'Cap claim not found' }, { status: 404 });
    }
    if (msg === 'REJECTION_REASON_REQUIRED') {
      return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400 });
    }
    if (msg === 'CAP_NOT_ELIGIBLE' || msg === 'INVALID_CAP_TRANSITION') {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error('POST /api/admin/rewards/cap/review error:', error);
    return NextResponse.json({ error: 'Failed to review cap claim' }, { status: 500 });
  }
}
