import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminFromRequest } from '@/lib/admin-auth';
import { getActivePolicyVersion } from '@/lib/rewards-engine';

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const { userId, istDate, type, reason } = body as {
      userId?: string;
      istDate?: string;
      type?: 'approved_leave' | 'technical_failure';
      reason?: string;
    };

    if (!userId || !istDate || !/^\d{4}-\d{2}-\d{2}$/.test(istDate)) {
      return NextResponse.json({ error: 'Valid userId and YYYY-MM-DD istDate required' }, { status: 400 });
    }
    if (type !== 'approved_leave' && type !== 'technical_failure') {
      return NextResponse.json({ error: 'Type must be approved_leave or technical_failure' }, { status: 400 });
    }
    if (!reason?.trim()) {
      return NextResponse.json({ error: 'Reason is required' }, { status: 400 });
    }

    const { version } = await getActivePolicyVersion();
    const actor = `admin:${admin.id}:${admin.email}`;

    const exemption = await prisma.$transaction(async (tx) => {
      const created = await tx.userExemption.upsert({
        where: { userId_istDate_type: { userId, istDate, type } },
        update: { reason: reason.trim(), approvedBy: actor },
        create: {
          userId,
          istDate,
          type,
          reason: reason.trim(),
          approvedBy: actor,
        },
      });

      if (type === 'technical_failure') {
        // Invalidate any failed/disrupted daily attempt on that IST date so student can retry
        await tx.testSubmission.updateMany({
          where: { userId, istDate, mode: { in: ['daily', 'quiz'] }, isValidAttempt: true },
          data: { isValidAttempt: false, isTechnicalFailure: true },
        });
      }

      await tx.adminAuditLog.create({
        data: {
          actorId: actor,
          action: `grant_${type}`,
          targetUserId: userId,
          ruleVersion: version,
          reason: reason.trim(),
          afterState: { istDate, type },
        },
      });

      return created;
    });

    return NextResponse.json({ success: true, data: exemption });
  } catch (error) {
    console.error('POST /api/admin/rewards/exemptions error:', error);
    return NextResponse.json({ error: 'Failed to grant exemption' }, { status: 500 });
  }
}
