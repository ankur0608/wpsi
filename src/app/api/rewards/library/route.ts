import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const entitlements = await prisma.userEntitlement.findMany({
      where: { userId: session.userId },
      include: { product: true },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({
      success: true,
      data: entitlements.map((e) => ({
        entitlementId: e.id,
        source: e.source,
        costXpPaid: e.costXpPaid,
        unlockedAt: e.createdAt,
        product: e.product,
      })),
    });
  } catch (error) {
    console.error('GET /api/rewards/library error:', error);
    return NextResponse.json({ error: 'Failed to load library' }, { status: 500 });
  }
}
