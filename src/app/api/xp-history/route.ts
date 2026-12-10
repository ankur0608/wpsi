import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { formatISTDateTime } from '@/lib/ist';
import { getStudentRewardsSummary } from '@/lib/rewards-engine';

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const userId = session.userId;
    const typeFilter = request.nextUrl.searchParams.get('type') || 'all';
    const search = (request.nextUrl.searchParams.get('q') || '').trim().toLowerCase();

    const summary = await getStudentRewardsSummary(userId);

    const ledgerRows = await prisma.xpLedger.findMany({
      where: {
        userId,
        ...(typeFilter !== 'all' ? { type: typeFilter } : {}),
        ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
      },
      orderBy: { occurredAt: 'desc' },
      take: 150,
    });

    const history = ledgerRows.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.occurredAt,
      dateLabel: formatISTDateTime(e.occurredAt),
      istDate: e.istDate,
      type: e.type,
      ruleId: e.ruleId,
      xp: e.walletDeltaXp,
      earnedXp: e.earnedXp,
      assessedPenaltyXp: e.assessedPenaltyXp,
      walletDeltaXp: e.walletDeltaXp,
      balanceAfter: e.balanceAfter,
      netXpAfter: e.netXpAfter,
      reason: e.reason,
      legacySample: e.legacySample,
    }));

    return NextResponse.json(
      {
        success: true,
        wallet: summary.wallet,
        data: history,
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    console.error('XP History API Error:', error);
    const message = error instanceof Error ? error.message : 'Failed to fetch history';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
