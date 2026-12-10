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
    const { userId, amountXp, reason, isCorrection } = body as {
      userId?: string;
      amountXp?: number;
      reason?: string;
      isCorrection?: boolean;
    };

    if (!userId || !Number.isInteger(amountXp) || !amountXp || Math.abs(amountXp) > 100000) {
      return NextResponse.json({ error: 'Valid userId and nonzero integer amountXp required' }, { status: 400 });
    }
    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: 'Mandatory audit reason is required' }, { status: 400 });
    }

    const { version } = await getActivePolicyVersion();
    const todayIST = getISTDateKey();
    const trimmedReason = reason.trim();

    const result = await prisma.$transaction(async (tx) => {
      const before = await lockUserAndEnsureWallet(tx, userId);
      const idempotencyKey = `admin_adjust:${userId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;

      const ledgerType = isCorrection
        ? 'correction'
        : amountXp > 0
        ? 'reward'
        : 'penalty';

      const mutation = await applyLedgerMutation(tx, userId, {
        type: ledgerType,
        ruleId: isCorrection ? 'admin_non_merit_correction' : 'admin_manual_adjustment',
        ruleVersion: version,
        title: `Admin adjustment · ${trimmedReason}`,
        amountXp: isCorrection ? amountXp : Math.abs(amountXp),
        istDate: todayIST,
        actorId: `admin:${admin.id}:${admin.email}`,
        reason: trimmedReason,
        idempotencyKey,
      });

      await tx.adminAuditLog.create({
        data: {
          actorId: `admin:${admin.id}:${admin.email}`,
          action: isCorrection ? 'non_merit_correction' : 'manual_xp_adjust',
          targetUserId: userId,
          ruleVersion: version,
          reason: trimmedReason,
          beforeState: {
            availableXp: before.availableXp,
            netXp: before.netXp,
            totalEarnedXp: before.totalEarnedXp,
            totalAssessedPenaltyXp: before.totalAssessedPenaltyXp,
          },
          afterState: {
            availableXp: mutation.wallet.availableXp,
            netXp: mutation.wallet.netXp,
            totalEarnedXp: mutation.wallet.totalEarnedXp,
            totalAssessedPenaltyXp: mutation.wallet.totalAssessedPenaltyXp,
          },
        },
      });

      return mutation;
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error('POST /api/admin/rewards/adjust error:', error);
    return NextResponse.json({ error: 'Failed to apply adjustment' }, { status: 500 });
  }
}
