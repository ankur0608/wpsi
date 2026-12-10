import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { getISTDateKey } from '@/lib/ist';

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const todayIST = getISTDateKey();
    const existing = await prisma.dailyCommitment.findUnique({
      where: { userId_istDate: { userId: session.userId, istDate: todayIST } },
    });

    if (existing) {
      return NextResponse.json({ success: true, data: existing }, { status: 200 });
    }

    const todayCompleted = await prisma.testSubmission.findFirst({
      where: {
        userId: session.userId,
        mode: { in: ['daily', 'quiz'] },
        istDate: todayIST,
        isValidAttempt: true,
        isTechnicalFailure: false,
      },
    });

    const commitment = await prisma.dailyCommitment.create({
      data: {
        userId: session.userId,
        istDate: todayIST,
        status: todayCompleted ? 'FULFILLED' : 'COMMITTED',
        resolvedAt: todayCompleted ? new Date() : null,
      },
    });

    return NextResponse.json({ success: true, data: commitment }, { status: 201 });
  } catch (error) {
    console.error('POST /api/rewards/commitment error:', error);
    return NextResponse.json({ error: 'Failed to save daily commitment' }, { status: 500 });
  }
}
