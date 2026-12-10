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
    const { userId, reason } = body as { userId?: string; reason?: string };

    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }

    const updated = await reviewOrDistributeChampionCap({
      userId,
      toStatus: 'distributed',
      actorId: `admin:${admin.id}:${admin.email}`,
      reason,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Distribution failed';
    if (msg === 'CAP_CLAIM_NOT_FOUND') {
      return NextResponse.json({ error: 'Cap claim not found' }, { status: 404 });
    }
    if (msg === 'CAP_NOT_ELIGIBLE' || msg === 'INVALID_CAP_TRANSITION') {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error('POST /api/admin/rewards/cap/distribute error:', error);
    return NextResponse.json({ error: 'Failed to mark cap distributed' }, { status: 500 });
  }
}
