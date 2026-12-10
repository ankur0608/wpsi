import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getAdminFromRequest } from '@/lib/admin-auth';
import { getActivePolicyVersion } from '@/lib/rewards-engine';
import { DEFAULT_REWARD_POLICY, RewardPolicy } from '@/lib/xp';

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }

    const body = await request.json();
    const actor = `admin:${admin.id}:${admin.email}`;

    // Mode 1: Toggle Weekly Mock designation on a MockTest
    if (body.mockTestId) {
      const updated = await prisma.mockTest.update({
        where: { id: String(body.mockTestId) },
        data: {
          isWeeklyMock: Boolean(body.isWeeklyMock),
          weeklyMockWeek: body.weeklyMockWeek ? String(body.weeklyMockWeek) : null,
        },
      });
      await prisma.adminAuditLog.create({
        data: {
          actorId: actor,
          action: 'toggle_weekly_mock',
          ruleVersion: (await getActivePolicyVersion()).version,
          reason: body.reason?.trim() || `Updated weekly mock flag for ${updated.title}`,
          afterState: { mockTestId: updated.id, isWeeklyMock: updated.isWeeklyMock },
        },
      });
      return NextResponse.json({ success: true, data: updated });
    }

    // Mode 2: Publish prospective versioned policy changes
    if (body.policyUpdates && typeof body.policyUpdates === 'object') {
      const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
      if (!reason) {
        return NextResponse.json({ error: 'Audit reason is required for policy updates' }, { status: 400 });
      }

      const current = await getActivePolicyVersion();
      const updates = body.policyUpdates as Partial<RewardPolicy>;
      const merged: RewardPolicy = {
        ...DEFAULT_REWARD_POLICY,
        ...current.policy,
        earning: {
          ...current.policy.earning,
          ...(updates.earning || {}),
        },
        penalties: {
          ...current.policy.penalties,
          ...(updates.penalties || {}),
        },
      };

      const nextVersion = current.version + 1;

      const created = await prisma.$transaction(async (tx) => {
        await tx.rewardPolicyConfig.updateMany({
          where: { isActive: true },
          data: { isActive: false },
        });
        const row = await tx.rewardPolicyConfig.create({
          data: {
            version: nextVersion,
            isActive: true,
            config: merged as unknown as Prisma.InputJsonValue,
            updatedBy: actor,
          },
        });
        await tx.adminAuditLog.create({
          data: {
            actorId: actor,
            action: 'update_reward_policy',
            ruleVersion: nextVersion,
            reason,
            beforeState: { version: current.version },
            afterState: { version: nextVersion },
          },
        });
        return row;
      });

      return NextResponse.json({ success: true, data: created });
    }

    return NextResponse.json({ error: 'Unsupported rule action' }, { status: 400 });
  } catch (error) {
    console.error('POST /api/admin/rewards/rules error:', error);
    return NextResponse.json({ error: 'Failed to update reward rules' }, { status: 500 });
  }
}
