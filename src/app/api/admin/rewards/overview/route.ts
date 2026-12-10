import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminFromRequest } from '@/lib/admin-auth';
import { getActivePolicyVersion, getStudentRewardsSummary } from '@/lib/rewards-engine';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }

    const query = (request.nextUrl.searchParams.get('q') || '').trim();
    const studentId = request.nextUrl.searchParams.get('studentId') || '';

    const [policyState, capClaims, pendingViolations, mockTests, subjects, recentAudits, matchedStudents] =
      await Promise.all([
        getActivePolicyVersion(),
        prisma.championCapClaim.findMany({
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                netXp: true,
                availableXp: true,
                weeklyMocksCompleted: true,
                weeklyMocks80Plus: true,
                pendingCheatingViolations: true,
              },
            },
          },
          orderBy: { updatedAt: 'desc' },
          take: 50,
        }),
        prisma.cheatingViolation.findMany({
          where: { status: 'PENDING' },
          include: {
            user: { select: { id: true, name: true, email: true, netXp: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        prisma.mockTest.findMany({
          where: { isActive: true },
          select: { id: true, title: true, isWeeklyMock: true, weeklyMockWeek: true },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        prisma.subject.findMany({
          select: { id: true, name: true, examId: true },
          orderBy: { name: 'asc' },
          take: 100,
        }),
        prisma.adminAuditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
        query
          ? prisma.user.findMany({
              where: {
                OR: [
                  { id: query },
                  { email: { contains: query, mode: 'insensitive' } },
                  { name: { contains: query, mode: 'insensitive' } },
                ],
              },
              select: {
                id: true,
                name: true,
                email: true,
                availableXp: true,
                netXp: true,
                streak: true,
                pendingCheatingViolations: true,
              },
              take: 10,
            })
          : prisma.user.findMany({
              orderBy: { netXp: 'desc' },
              select: {
                id: true,
                name: true,
                email: true,
                availableXp: true,
                netXp: true,
                streak: true,
                pendingCheatingViolations: true,
              },
              take: 10,
            }),
      ]);

    let selectedStudentSummary = null;
    if (studentId) {
      try {
        selectedStudentSummary = await getStudentRewardsSummary(studentId);
      } catch {
        selectedStudentSummary = null;
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        admin,
        ruleVersion: policyState.version,
        policy: policyState.policy,
        capClaims,
        pendingViolations,
        mockTests,
        subjects,
        recentAudits,
        students: matchedStudents,
        selectedStudent: selectedStudentSummary,
      },
    });
  } catch (error) {
    console.error('GET /api/admin/rewards/overview error:', error);
    return NextResponse.json({ error: 'Failed to load admin overview' }, { status: 500 });
  }
}
