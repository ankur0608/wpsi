import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminFromRequest } from '@/lib/admin-auth';
import { applyLedgerMutation, getActivePolicyVersion, lockUserAndEnsureWallet } from '@/lib/rewards-engine';
import { getISTDateKey } from '@/lib/ist';

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const { userId, subjectId, reason } = body as {
      userId?: string;
      subjectId?: string;
      reason?: string;
    };

    if (!userId || !subjectId) {
      return NextResponse.json({ error: 'userId and subjectId are required' }, { status: 400 });
    }

    const { version, policy } = await getActivePolicyVersion();
    const todayIST = getISTDateKey();
    const actor = `admin:${admin.id}:${admin.email}`;

    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
      select: { id: true, name: true },
    });
    if (!subject) {
      return NextResponse.json({ error: 'Subject not found' }, { status: 404 });
    }

    const res = await prisma.$transaction(async (tx) => {
      await lockUserAndEnsureWallet(tx, userId);
      const existing = await tx.subjectCompletion.findUnique({
        where: { userId_subjectId: { userId, subjectId } },
      });
      if (existing) {
        throw new Error('SUBJECT_ALREADY_COMPLETED');
      }

      const xp = policy.earning.subject_completion.xp;
      const completion = await tx.subjectCompletion.create({
        data: { userId, subjectId, xpAwarded: xp, ruleVersion: version },
      });

      await tx.userActivityDay.upsert({
        where: { userId_istDate: { userId, istDate: todayIST } },
        update: { hasSubjectCompletion: true, isActiveDay: true },
        create: {
          userId,
          istDate: todayIST,
          hasSubjectCompletion: true,
          isActiveDay: true,
        },
      });

      const ledgerRes = await applyLedgerMutation(tx, userId, {
        type: 'reward',
        ruleId: 'subject_completion',
        ruleVersion: version,
        title: `Completed subject · ${subject.name}`,
        amountXp: xp,
        sourceEventId: subjectId,
        istDate: todayIST,
        actorId: actor,
        reason: reason?.trim() || 'Curriculum completion verified by admin',
        idempotencyKey: `subject_completion:${userId}:${subjectId}`,
      });

      await tx.adminAuditLog.create({
        data: {
          actorId: actor,
          action: 'subject_completion_award',
          targetUserId: userId,
          ruleVersion: version,
          reason: reason?.trim() || `Verified completion of ${subject.name}`,
          afterState: { subjectId, xp },
        },
      });

      return { completion, wallet: ledgerRes.wallet };
    });

    return NextResponse.json({ success: true, data: res });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed';
    if (msg === 'SUBJECT_ALREADY_COMPLETED') {
      return NextResponse.json({ error: 'Subject already completed by student' }, { status: 409 });
    }
    console.error('POST /api/admin/rewards/subject-complete error:', error);
    return NextResponse.json({ error: 'Failed to award subject completion' }, { status: 500 });
  }
}
