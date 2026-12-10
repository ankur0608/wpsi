import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';
import { XP_LEVELS } from '@/lib/xp';
import { getISTDateKey, shiftISTDateKey } from '@/lib/ist';
import { getStudentRewardsSummary } from '@/lib/rewards-engine';

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const userId = session.userId;
    const [dbUser, summary] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
      getStudentRewardsSummary(userId),
    ]);
    const todayIST = summary.todayIST;
    const weekStartIST = shiftISTDateKey(todayIST, -6);
    const monthStartIST = shiftISTDateKey(todayIST, -29);

    const ledgerEntries = await prisma.xpLedger.findMany({
      where: { userId },
      orderBy: { occurredAt: 'desc' },
    });

    let todayXP = 0;
    let weeklyXP = 0;
    let monthlyXP = 0;

    let dailyQuizXP = 0;
    let weeklyMockXP = 0;
    let subjectCompletionXP = 0;
    let streakMilestoneXP = 0;
    let otherXP = 0;

    const dailyXPMap: Record<string, number> = {};

    for (const entry of ledgerEntries) {
      if (entry.type === 'purchase' || entry.type === 'neutral') continue;
      const netDelta =
        entry.type === 'reward'
          ? entry.earnedXp
          : entry.type === 'penalty'
          ? -entry.assessedPenaltyXp
          : entry.walletDeltaXp;

      const istDate = entry.istDate || getISTDateKey(new Date(entry.occurredAt));
      dailyXPMap[istDate] = (dailyXPMap[istDate] || 0) + netDelta;

      if (istDate === todayIST) todayXP += netDelta;
      if (istDate >= weekStartIST) weeklyXP += netDelta;
      if (istDate >= monthStartIST) monthlyXP += netDelta;

      if (entry.ruleId.startsWith('daily_quiz')) dailyQuizXP += netDelta;
      else if (entry.ruleId.startsWith('weekly_mock')) weeklyMockXP += netDelta;
      else if (entry.ruleId === 'subject_completion') subjectCompletionXP += netDelta;
      else if (entry.ruleId.startsWith('streak_')) streakMilestoneXP += netDelta;
      else otherXP += netDelta;
    }

    const highestDayXP =
      Object.values(dailyXPMap).length > 0 ? Math.max(...Object.values(dailyXPMap)) : 0;

    const formattedLevels = XP_LEVELS.map((l) => ({
      lvl: l.level,
      name: l.name,
      icon: l.icon,
      min: l.min,
      max: l.max,
    }));

    const denom = Math.max(1, summary.wallet.totalEarnedXp);
    const sources = [
      {
        name: 'Daily 20 MCQs',
        xp: dailyQuizXP,
        percentage: Math.max(0, Math.round((dailyQuizXP / denom) * 100)),
        color: 'bg-primary-500',
      },
      {
        name: 'Designated Weekly Mocks',
        xp: weeklyMockXP,
        percentage: Math.max(0, Math.round((weeklyMockXP / denom) * 100)),
        color: 'bg-indigo-500',
      },
      {
        name: 'Subject Completion',
        xp: subjectCompletionXP,
        percentage: Math.max(0, Math.round((subjectCompletionXP / denom) * 100)),
        color: 'bg-emerald-500',
      },
      {
        name: 'Streak Milestones',
        xp: streakMilestoneXP,
        percentage: Math.max(0, Math.round((streakMilestoneXP / denom) * 100)),
        color: 'bg-orange-500',
      },
      ...(otherXP !== 0
        ? [
            {
              name: 'Opening / Adjustments',
              xp: otherXP,
              percentage: Math.max(0, Math.round((otherXP / denom) * 100)),
              color: 'bg-slate-500',
            },
          ]
        : []),
    ];

    const recentHistory = ledgerEntries.slice(0, 8).map((e) => ({
      id: e.id,
      title: e.title,
      date: e.occurredAt,
      istDate: e.istDate,
      type: e.type,
      ruleId: e.ruleId,
      xp:
        e.type === 'reward'
          ? e.earnedXp
          : e.type === 'penalty'
          ? -e.assessedPenaltyXp
          : e.walletDeltaXp,
      walletDeltaXp: e.walletDeltaXp,
      assessedPenaltyXp: e.assessedPenaltyXp,
    }));

    return NextResponse.json({
      success: true,
      data: {
        user: {
          name: dbUser?.name || 'Student',
          xp: summary.wallet.netXp,
          netXp: summary.wallet.netXp,
          availableXp: summary.wallet.availableXp,
          totalEarnedXp: summary.wallet.totalEarnedXp,
          totalAssessedPenaltyXp: summary.wallet.totalAssessedPenaltyXp,
          totalWalletDeductedPenaltyXp: summary.wallet.totalWalletDeductedPenaltyXp,
          totalSpentXp: summary.wallet.totalSpentXp,
          level: summary.wallet.rankLevel,
          streak: summary.streaks.currentStreak,
          bestStreak: summary.streaks.bestStreak,
          consistencyScore: summary.streaks.consistencyScore,
          rank: summary.wallet.rank,
          rankIcon: summary.wallet.rankIcon,
          levelMin: XP_LEVELS.find((l) => l.level === summary.wallet.rankLevel)?.min ?? 0,
          levelMax: summary.wallet.nextRank?.min ?? summary.policy.champion_cap.min_net_xp,
          progressPercentage: summary.wallet.levelProgress,
          championProgress: summary.wallet.championProgress,
        },
        analytics: {
          todayXP,
          weeklyXP,
          monthlyXP,
          averageDayXP: Math.round(monthlyXP / 30) || 0,
          averageWeekXP: Math.round(monthlyXP / 4) || 0,
          highestDayXP: Math.max(todayXP, highestDayXP),
        },
        dailyChallenge: summary.dailyChallenge,
        streaks: summary.streaks,
        championCap: summary.championCap,
        recentHistory,
        sources,
        levels: formattedLevels,
      },
    });
  } catch (error) {
    console.error('Error fetching XP data:', error);
    return NextResponse.json({ error: 'Failed to fetch XP data' }, { status: 500 });
  }
}
