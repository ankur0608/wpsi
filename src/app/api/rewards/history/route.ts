import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { formatISTDateTime } from '@/lib/ist';
import { getStudentRewardsSummary } from '@/lib/rewards-engine';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const type = request.nextUrl.searchParams.get('type') || 'all';
    const q = (request.nextUrl.searchParams.get('q') || '').trim();

    const [summary, rows] = await Promise.all([
      getStudentRewardsSummary(session.userId),
      prisma.xpLedger.findMany({
        where: {
          userId: session.userId,
          ...(type !== 'all' ? { type } : {}),
          ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}),
        },
        orderBy: { occurredAt: 'desc' },
        take: 200,
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        wallet: summary.wallet,
        transactions: rows.map((r) => ({
          id: r.id,
          type: r.type,
          ruleId: r.ruleId,
          title: r.title,
          amountXp: r.walletDeltaXp,
          earnedXp: r.earnedXp,
          assessedPenaltyXp: r.assessedPenaltyXp,
          balanceAfter: r.balanceAfter,
          netXpAfter: r.netXpAfter,
          dateLabel: formatISTDateTime(r.occurredAt),
          istDate: r.istDate,
          reason: r.reason,
          legacySample: r.legacySample,
          occurredAt: r.occurredAt,
        })),
      },
    });
  } catch (error) {
    console.error('GET /api/rewards/history error:', error);
    return NextResponse.json({ error: 'Failed to load XP history' }, { status: 500 });
  }
}
