import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminFromRequest } from '@/lib/admin-auth';
import { finalizeUserSchedulersInTx, getActivePolicyVersion } from '@/lib/rewards-engine';
import { getISTDateKey } from '@/lib/ist';

export async function POST(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get('authorization');
    const isCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
    const admin = isCron ? null : await getAdminFromRequest(request);

    if (!isCron && !admin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const now = new Date();
    const todayIST = getISTDateKey(now);
    const { version, policy } = await getActivePolicyVersion();

    // Find users who have pending commitments before todayIST OR have prior activity
    const [commitUsers, activityUsers] = await Promise.all([
      prisma.dailyCommitment.findMany({
        where: { status: 'COMMITTED', istDate: { lt: todayIST } },
        select: { userId: true },
        distinct: ['userId'],
      }),
      prisma.user.findMany({
        where: { lastActivityDate: { not: null } },
        select: { id: true },
      }),
    ]);

    const userIds = Array.from(
      new Set([
        ...commitUsers.map((c) => c.userId),
        ...activityUsers.map((u) => u.id),
      ])
    );

    let processed = 0;
    for (const userId of userIds) {
      await prisma.$transaction(async (tx) => {
        await finalizeUserSchedulersInTx(tx, userId, now, policy, version);
      });
      processed++;
    }

    return NextResponse.json({
      success: true,
      todayIST,
      processedUsers: processed,
    });
  } catch (error) {
    console.error('POST /api/admin/rewards/scheduler error:', error);
    return NextResponse.json({ error: 'Scheduler run failed' }, { status: 500 });
  }
}
