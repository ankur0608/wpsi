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
    const { action, userId, violationId, incidentId, sourceType, reason } = body as {
      action?: 'flag' | 'clear' | 'confirm';
      userId?: string;
      violationId?: string;
      incidentId?: string;
      sourceType?: string;
      reason?: string;
    };

    if (!action || !['flag', 'clear', 'confirm'].includes(action)) {
      return NextResponse.json({ error: 'Invalid violation action' }, { status: 400 });
    }

    const { version, policy } = await getActivePolicyVersion();
    const todayIST = getISTDateKey();
    const actor = `admin:${admin.id}:${admin.email}`;

    if (action === 'flag') {
      if (!userId || !reason?.trim()) {
        return NextResponse.json({ error: 'userId and reason required' }, { status: 400 });
      }
      const incId = incidentId?.trim() || `manual_flag:${Date.now()}`;

      const violation = await prisma.$transaction(async (tx) => {
        await lockUserAndEnsureWallet(tx, userId);
        const created = await tx.cheatingViolation.create({
          data: {
            userId,
            incidentId: incId,
            sourceType: sourceType || 'manual',
            status: 'PENDING',
            reason: reason.trim(),
          },
        });
        const pendingCount = await tx.cheatingViolation.count({
          where: { userId, status: 'PENDING' },
        });
        await tx.user.update({
          where: { id: userId },
          data: { pendingCheatingViolations: pendingCount },
        });
        await tx.adminAuditLog.create({
          data: {
            actorId: actor,
            action: 'flag_suspicious_activity',
            targetUserId: userId,
            ruleVersion: version,
            reason: reason.trim(),
            afterState: { violationId: created.id, incidentId: incId },
          },
        });
        return created;
      });

      return NextResponse.json({ success: true, data: violation });
    }

    // Clear or Confirm an existing violation (or confirm direct cheating incident)
    const result = await prisma.$transaction(async (tx) => {
      let targetViolation = violationId
        ? await tx.cheatingViolation.findUnique({ where: { id: violationId } })
        : null;

      const targetUserId = targetViolation?.userId || userId;
      if (!targetUserId) throw new Error('USER_REQUIRED');

      await lockUserAndEnsureWallet(tx, targetUserId);

      if (!targetViolation && action === 'confirm') {
        const incId = incidentId?.trim() || `confirmed_cheat:${Date.now()}`;
        targetViolation = await tx.cheatingViolation.create({
          data: {
            userId: targetUserId,
            incidentId: incId,
            sourceType: sourceType || 'manual',
            status: 'PENDING',
            reason: reason?.trim() || 'Confirmed cheating by admin review',
          },
        });
      }

      if (!targetViolation) throw new Error('VIOLATION_NOT_FOUND');
      if (targetViolation.status !== 'PENDING') {
        throw new Error('VIOLATION_ALREADY_REVIEWED');
      }

      if (action === 'clear') {
        const updated = await tx.cheatingViolation.update({
          where: { id: targetViolation.id },
          data: {
            status: 'CLEARED',
            reviewedBy: actor,
            reviewedAt: new Date(),
          },
        });
        const pendingCount = await tx.cheatingViolation.count({
          where: { userId: targetUserId, status: 'PENDING' },
        });
        await tx.user.update({
          where: { id: targetUserId },
          data: { pendingCheatingViolations: pendingCount },
        });
        await tx.adminAuditLog.create({
          data: {
            actorId: actor,
            action: 'clear_violation_review',
            targetUserId,
            ruleVersion: version,
            reason: reason?.trim() || 'Cleared after admin review',
            beforeState: { status: 'PENDING', violationId: targetViolation.id },
            afterState: { status: 'CLEARED', pendingCheatingViolations: pendingCount },
          },
        });
        return updated;
      }

      // action === 'confirm': deduct confirmed_cheating penalty (-100 XP) once per incidentId
      const penaltyXp = policy.penalties.confirmed_cheating;
      await applyLedgerMutation(tx, targetUserId, {
        type: 'penalty',
        ruleId: 'confirmed_cheating',
        ruleVersion: version,
        title: `Confirmed cheating · ${reason?.trim() || targetViolation.reason}`,
        amountXp: penaltyXp,
        sourceEventId: targetViolation.id,
        incidentId: targetViolation.incidentId,
        ruleFamily: 'cheating',
        istDate: todayIST,
        actorId: actor,
        reason: reason?.trim() || targetViolation.reason,
        idempotencyKey: `incident:${targetUserId}:${targetViolation.incidentId}:cheating`,
      });

      const updated = await tx.cheatingViolation.update({
        where: { id: targetViolation.id },
        data: {
          status: 'CONFIRMED',
          assessedPenaltyXp: penaltyXp,
          reviewedBy: actor,
          reviewedAt: new Date(),
        },
      });
      const pendingCount = await tx.cheatingViolation.count({
        where: { userId: targetUserId, status: 'PENDING' },
      });
      await tx.user.update({
        where: { id: targetUserId },
        data: { pendingCheatingViolations: pendingCount },
      });
      await tx.adminAuditLog.create({
        data: {
          actorId: actor,
          action: 'confirm_cheating_penalty',
          targetUserId,
          ruleVersion: version,
          reason: reason?.trim() || targetViolation.reason,
          beforeState: { status: 'PENDING' },
          afterState: { status: 'CONFIRMED', assessedPenaltyXp: penaltyXp },
        },
      });
      return updated;
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Violation action failed';
    if (msg === 'VIOLATION_NOT_FOUND') {
      return NextResponse.json({ error: 'Violation not found' }, { status: 404 });
    }
    if (msg === 'VIOLATION_ALREADY_REVIEWED' || msg === 'USER_REQUIRED') {
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    console.error('POST /api/admin/rewards/violations error:', error);
    return NextResponse.json({ error: 'Failed to process violation' }, { status: 500 });
  }
}
