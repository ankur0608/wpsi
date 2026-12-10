import { NextResponse, NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { canStartMockTest, getMockTestGrants } from '@/lib/mock-test-access';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get('q') || '';

    const whereClause: any = { isActive: true };
    if (query) {
      whereClause.title = {
        contains: query,
        mode: 'insensitive',
      };
    }

    const [mockTests, grants] = await Promise.all([
      prisma.mockTest.findMany({
        where: whereClause,
        orderBy: { createdAt: 'asc' },
        include: { _count: { select: { questions: true } } },
      }),
      getSessionFromRequest(request).then((session) => getMockTestGrants(session?.userId)),
    ]);

    return NextResponse.json(
      mockTests.map((test) => ({ ...test, canStart: canStartMockTest(test, grants) })),
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    console.error('Failed to fetch mock tests:', error);
    return NextResponse.json(
      { error: 'Failed to fetch mock tests' },
      { status: 500 }
    );
  }
}
