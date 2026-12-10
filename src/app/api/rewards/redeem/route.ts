import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth';
import { redeemRewardProduct } from '@/lib/rewards-engine';

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { productId, expectedCostXp } = body ?? {};
    if (!productId || typeof productId !== 'string') {
      return NextResponse.json({ error: 'Missing productId' }, { status: 400 });
    }

    if (!Number.isSafeInteger(expectedCostXp) || expectedCostXp < 1) {
      return NextResponse.json({ error: 'Confirm the current XP price' }, { status: 400 });
    }
    const result = await redeemRewardProduct(session.userId, productId, expectedCostXp);
    return NextResponse.json({ success: true, data: result }, { status: 200 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Redemption failed';
    if (msg === 'PRODUCT_NOT_FOUND') {
      return NextResponse.json({ error: 'Reward product not found' }, { status: 404 });
    }
    if (msg === 'PRICE_CHANGED') {
      return NextResponse.json({ error: 'The XP price changed. Review the updated offer and try again.' }, { status: 409 });
    }
    if (error instanceof Error && 'code' in error && error.code === 'P2028') {
      return NextResponse.json({ error: 'Redemption timed out. Refresh My Library before trying again.' }, { status: 503 });
    }
    if (msg === 'ALREADY_OWNED') {
      return NextResponse.json({ error: 'You already own this reward' }, { status: 409 });
    }
    if (msg === 'INSUFFICIENT_XP') {
      return NextResponse.json({ error: 'Insufficient available XP' }, { status: 400 });
    }
    console.error('POST /api/rewards/redeem error:', error);
    return NextResponse.json({ error: 'Failed to redeem reward' }, { status: 500 });
  }
}
