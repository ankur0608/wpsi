import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { processSubmissionWithPolicy } from '@/lib/rewards-engine';
import { canStartMockTest, getMockTestGrants } from '@/lib/mock-test-access';

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);

    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { title, mode, responses, details, mockTestId, isTechnicalFailure } = body;

    if (!title || !mode || !responses || !Array.isArray(responses)) {
      return NextResponse.json(
        { error: 'Missing required fields or invalid format' },
        { status: 400 }
      );
    }

    if (typeof mockTestId === 'string' && mockTestId) {
      const [test, grants] = await Promise.all([
        prisma.mockTest.findUnique({
          where: { id: mockTestId },
          select: { id: true, isActive: true, isComingSoon: true, planType: true },
        }),
        getMockTestGrants(session.userId),
      ]);
      if (!test || !canStartMockTest(test, grants)) {
        return NextResponse.json({ error: 'Mock test is unavailable to this account' }, { status: 403 });
      }
    }

    const result = await processSubmissionWithPolicy({
      userId: session.userId,
      title,
      mode,
      responses,
      details,
      mockTestId: typeof mockTestId === 'string' ? mockTestId : null,
      isTechnicalFailure: Boolean(isTechnicalFailure),
    });

    return NextResponse.json(
      {
        data: result.submission,
        user: result.wallet,
        xpEvents: result.xpEvents,
        totalXPGained: result.totalXPGained,
        rewardXp: result.rewardXp,
        assessedPenaltyXp: result.assessedPenaltyXp,
        streakUpdated: result.streakUpdated,
        subjectCompletions: result.subjectCompletions,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error saving test submission:', error);
    return NextResponse.json(
      { error: 'Failed to save test submission' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);

    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const submissions = await prisma.testSubmission.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: 'desc' },
    });

    let averagePercentage = 0;
    if (submissions.length > 0) {
      const sum = submissions.reduce((acc, sub) => acc + sub.percentage, 0);
      averagePercentage = Math.round(sum / submissions.length);
    }

    return NextResponse.json(
      {
        data: {
          submissions,
          averagePercentage,
          totalTests: submissions.length,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error fetching test submissions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch test submissions' },
      { status: 500 }
    );
  }
}
