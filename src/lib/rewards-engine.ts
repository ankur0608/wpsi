import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { diffISTDays, getISTDateKey, getISTISOWeekKey, shiftISTDateKey } from './ist';
import {
  buildMilestone,
  calculateStreakStats,
  canTransitionCapStatus,
  CapClaimStatus,
  DEFAULT_REWARD_POLICY,
  evaluateChampionCapChecks,
  evaluateDailyQuizFromCounts,
  evaluateWeeklyMockFromCounts,
  getUserLevel,
  milestonesThrough,
  nextMilestoneAfter,
  RewardPolicy,
  XP_LEVELS,
} from './xp';
import {
  FULL_SUBJECT_REWARD_PREFIX,
  NOTE_REWARD_PREFIX,
  publishedFullSubjectRewards,
  publishedMockTestRewards,
  publishedNoteRewards,
  SUBJECT_REWARD_PREFIX,
} from './rewards-catalog';

type TxClient = Prisma.TransactionClient;

export async function getActivePolicyVersion(): Promise<{ version: number; policy: RewardPolicy }> {
  const active = await prisma.rewardPolicyConfig.findFirst({
    where: { isActive: true },
    orderBy: { version: 'desc' },
  });
  if (!active) {
    return { version: 1, policy: DEFAULT_REWARD_POLICY };
  }
  const activeConfig = (active.config as Partial<RewardPolicy>) || {};
  return {
    version: active.version,
    policy: {
      ...DEFAULT_REWARD_POLICY,
      ...activeConfig,
      ranks: XP_LEVELS,
    },
  };
}

export async function lockUserAndEnsureWallet(tx: TxClient, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;

  const user = await tx.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      xp: true,
      level: true,
      availableXp: true,
      totalEarnedXp: true,
      totalAssessedPenaltyXp: true,
      totalWalletDeductedPenaltyXp: true,
      totalSpentXp: true,
      netXp: true,
      streak: true,
      bestStreak: true,
      totalStudyDays: true,
      lastActivityDate: true,
      weeklyMocksCompleted: true,
      weeklyMocks80Plus: true,
      pendingCheatingViolations: true,
      lastInactivityPenaltyForDate: true,
    },
  });

  if (!user) {
    throw new Error('USER_NOT_FOUND');
  }

  // One-time safe migration for pre-existing users who accumulated User.xp before ledger rollout
  const isUnmigratedLegacyBalance =
    user.xp > 0 &&
    user.totalEarnedXp === 0 &&
    user.totalAssessedPenaltyXp === 0 &&
    user.totalSpentXp === 0 &&
    user.availableXp === 0;

  if (isUnmigratedLegacyBalance) {
    const existingLedgerCount = await tx.xpLedger.count({ where: { userId } });
    if (existingLedgerCount === 0) {
      const openingXp = Math.max(0, user.xp);
      const { currentLevel } = getUserLevel(openingXp);
      await tx.xpLedger.create({
        data: {
          userId,
          type: 'reward',
          ruleId: 'legacy_opening_balance',
          ruleVersion: 1,
          title: 'Opening XP balance (pre-policy)',
          earnedXp: openingXp,
          assessedPenaltyXp: 0,
          walletDeltaXp: openingXp,
          balanceAfter: openingXp,
          netXpAfter: openingXp,
          istDate: getISTDateKey(),
          reason: 'Migrated existing pre-policy XP balance',
          idempotencyKey: `legacy_opening:${userId}`,
          legacySample: true,
        },
      });

      return tx.user.update({
        where: { id: userId },
        data: {
          availableXp: openingXp,
          totalEarnedXp: openingXp,
          netXp: openingXp,
          xp: openingXp,
          level: currentLevel.level,
        },
        select: {
          id: true,
          name: true,
          email: true,
          xp: true,
          level: true,
          availableXp: true,
          totalEarnedXp: true,
          totalAssessedPenaltyXp: true,
          totalWalletDeductedPenaltyXp: true,
          totalSpentXp: true,
          netXp: true,
          streak: true,
          bestStreak: true,
          totalStudyDays: true,
          lastActivityDate: true,
          weeklyMocksCompleted: true,
          weeklyMocks80Plus: true,
          pendingCheatingViolations: true,
          lastInactivityPenaltyForDate: true,
        },
      });
    }
  }

  return user;
}

export interface LedgerWriteInput {
  type: 'reward' | 'penalty' | 'purchase' | 'neutral' | 'correction';
  ruleId: string;
  ruleVersion: number;
  title: string;
  amountXp: number; // positive magnitude for reward/penalty/purchase; signed for correction
  idempotencyKey: string;
  sourceEventId?: string;
  incidentId?: string;
  ruleFamily?: string;
  istDate?: string;
  actorId?: string;
  reason?: string;
  metadata?: Prisma.InputJsonValue;
}

export async function applyLedgerMutation(
  tx: TxClient,
  userId: string,
  input: LedgerWriteInput,
  lockedWallet?: Awaited<ReturnType<typeof lockUserAndEnsureWallet>>,
) {
  const existing = await tx.xpLedger.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });

  if (existing) {
    const current = lockedWallet ?? await lockUserAndEnsureWallet(tx, userId);
    return { duplicate: true, entry: existing, wallet: current };
  }

  const wallet = lockedWallet ?? await lockUserAndEnsureWallet(tx, userId);
  let earnedXp = 0;
  let assessedPenaltyXp = 0;
  let walletDeltaXp = 0;

  let nextAvailable = wallet.availableXp;
  let nextEarned = wallet.totalEarnedXp;
  let nextAssessed = wallet.totalAssessedPenaltyXp;
  let nextWalletDeducted = wallet.totalWalletDeductedPenaltyXp;
  let nextSpent = wallet.totalSpentXp;

  if (input.type === 'reward') {
    const amt = Math.max(0, Math.trunc(input.amountXp));
    earnedXp = amt;
    walletDeltaXp = amt;
    nextAvailable += amt;
    nextEarned += amt;
  } else if (input.type === 'penalty') {
    const amt = Math.max(0, Math.trunc(input.amountXp));
    assessedPenaltyXp = amt;
    const actualDeduct = Math.min(wallet.availableXp, amt);
    walletDeltaXp = -actualDeduct;
    nextAvailable -= actualDeduct;
    nextAssessed += amt;
    nextWalletDeducted += actualDeduct;
  } else if (input.type === 'purchase') {
    const cost = Math.max(0, Math.trunc(input.amountXp));
    if (wallet.availableXp < cost) {
      throw new Error('INSUFFICIENT_XP');
    }
    walletDeltaXp = -cost;
    nextAvailable -= cost;
    nextSpent += cost;
  } else if (input.type === 'correction') {
    const signed = Math.trunc(input.amountXp);
    const nextVal = Math.max(0, wallet.availableXp + signed);
    walletDeltaXp = nextVal - wallet.availableXp;
    nextAvailable = nextVal;
  }

  const nextNet = nextEarned - nextAssessed;
  const { currentLevel } = getUserLevel(nextNet);

  const updatedWallet = await tx.user.update({
    where: { id: userId },
    data: {
      availableXp: nextAvailable,
      totalEarnedXp: nextEarned,
      totalAssessedPenaltyXp: nextAssessed,
      totalWalletDeductedPenaltyXp: nextWalletDeducted,
      totalSpentXp: nextSpent,
      netXp: nextNet,
      xp: nextNet,
      level: currentLevel.level,
    },
    select: {
      id: true,
      name: true,
      email: true,
      xp: true,
      level: true,
      availableXp: true,
      totalEarnedXp: true,
      totalAssessedPenaltyXp: true,
      totalWalletDeductedPenaltyXp: true,
      totalSpentXp: true,
      netXp: true,
      streak: true,
      bestStreak: true,
      totalStudyDays: true,
      lastActivityDate: true,
      weeklyMocksCompleted: true,
      weeklyMocks80Plus: true,
      pendingCheatingViolations: true,
      lastInactivityPenaltyForDate: true,
    },
  });

  const entry = await tx.xpLedger.create({
    data: {
      userId,
      type: input.type,
      ruleId: input.ruleId,
      ruleVersion: input.ruleVersion,
      title: input.title,
      sourceEventId: input.sourceEventId ?? null,
      incidentId: input.incidentId ?? null,
      ruleFamily: input.ruleFamily ?? null,
      earnedXp,
      assessedPenaltyXp,
      walletDeltaXp,
      balanceAfter: nextAvailable,
      netXpAfter: nextNet,
      istDate: input.istDate ?? getISTDateKey(),
      actorId: input.actorId ?? null,
      reason: input.reason ?? null,
      idempotencyKey: input.idempotencyKey,
      metadata: input.metadata ?? undefined,
    },
  });

  return { duplicate: false, entry, wallet: updatedWallet };
}

export async function syncUserStreakAndActivity(
  tx: TxClient,
  userId: string,
  todayIST: string,
  policy: RewardPolicy
) {
  const [streakDays, activeDaysCount, user] = await Promise.all([
    tx.userActivityDay.findMany({
      where: { userId, isStreakQualifying: true },
      select: { istDate: true },
    }),
    tx.userActivityDay.count({
      where: { userId, isActiveDay: true },
    }),
    tx.user.findUnique({
      where: { id: userId },
      select: { bestStreak: true, totalStudyDays: true },
    }),
  ]);

  const stats = calculateStreakStats(
    streakDays.map((d) => d.istDate),
    todayIST,
    policy
  );

  const preservedBest = Math.max(user?.bestStreak || 0, stats.bestStreak);
  const totalStudyDays = Math.max(user?.totalStudyDays || 0, activeDaysCount);

  await tx.user.update({
    where: { id: userId },
    data: {
      streak: stats.currentStreak,
      bestStreak: preservedBest,
      totalStudyDays,
      lastActivityDate: new Date(),
    },
  });

  return { ...stats, bestStreak: preservedBest, distinctActiveDays: activeDaysCount };
}

export async function resolveCanonicalMcqIds(
  tx: TxClient,
  mcqs: Array<{ id: string; translationId: string | null }>
): Promise<Map<string, string>> {
  const translationIds = Array.from(
    new Set(mcqs.map((m) => m.translationId).filter((x): x is string => Boolean(x)))
  );
  const ids = mcqs.map((m) => m.id);

  const related =
    ids.length > 0 || translationIds.length > 0
      ? await tx.mCQ.findMany({
          where: {
            OR: [
              ...(translationIds.length > 0 ? [{ id: { in: translationIds } }] : []),
              ...(ids.length > 0 ? [{ translationId: { in: ids } }] : []),
              ...(translationIds.length > 0 ? [{ translationId: { in: translationIds } }] : []),
            ],
          },
          select: { id: true, translationId: true },
        })
      : [];

  const allNodes = new Map<string, string | null>();
  for (const m of mcqs) allNodes.set(m.id, m.translationId);
  for (const m of related) allNodes.set(m.id, m.translationId);

  const result = new Map<string, string>();
  for (const m of mcqs) {
    if (!m.translationId) {
      result.set(m.id, m.id);
      continue;
    }
    // If translationId points to another MCQ row, check if mutual or one-way
    if (allNodes.has(m.translationId)) {
      const targetTranslationId = allNodes.get(m.translationId);
      if (targetTranslationId === m.id) {
        result.set(m.id, [m.id, m.translationId].sort()[0]);
      } else if (targetTranslationId) {
        result.set(m.id, targetTranslationId);
      } else {
        result.set(m.id, m.translationId);
      }
    } else {
      result.set(m.id, m.translationId);
    }
  }
  return result;
}

export async function finalizeUserSchedulersInTx(
  tx: TxClient,
  userId: string,
  now: Date = new Date(),
  policy: RewardPolicy = DEFAULT_REWARD_POLICY,
  ruleVersion: number = 1
) {
  const todayIST = getISTDateKey(now);
  const wallet = await lockUserAndEnsureWallet(tx, userId);

  // 1. Finalize past missed daily commitments (istDate < todayIST)
  const pendingCommitments = await tx.dailyCommitment.findMany({
    where: { userId, status: 'COMMITTED', istDate: { lt: todayIST } },
    orderBy: { istDate: 'asc' },
  });

  for (const commitment of pendingCommitments) {
    const [activity, exemptions] = await Promise.all([
      tx.userActivityDay.findUnique({
        where: { userId_istDate: { userId, istDate: commitment.istDate } },
      }),
      tx.userExemption.findMany({
        where: { userId, istDate: commitment.istDate },
      }),
    ]);

    if (activity?.hasDailyQuiz) {
      await tx.dailyCommitment.update({
        where: { id: commitment.id },
        data: { status: 'FULFILLED', resolvedAt: now },
      });
    } else if (exemptions.length > 0) {
      await tx.dailyCommitment.update({
        where: { id: commitment.id },
        data: { status: 'EXEMPTED', resolvedAt: now },
      });
    } else {
      await applyLedgerMutation(tx, userId, {
        type: 'penalty',
        ruleId: 'miss_committed_daily_challenge',
        ruleVersion,
        title: `Missed committed challenge · ${commitment.istDate}`,
        amountXp: policy.penalties.miss_committed_daily_challenge,
        incidentId: `missed_commitment:${commitment.istDate}`,
        ruleFamily: 'missed_commitment',
        istDate: commitment.istDate,
        reason: 'Committed daily challenge was not completed before midnight IST',
        idempotencyKey: `incident:${userId}:missed_commitment:${commitment.istDate}:missed_commitment`,
      });
      await tx.dailyCommitment.update({
        where: { id: commitment.id },
        data: { status: 'MISSED_PENALIZED', resolvedAt: now },
      });
    }
  }

  // 2. Check 7 consecutive completed IST days of inactivity
  const latestActive = await tx.userActivityDay.findFirst({
    where: { userId, isActiveDay: true, istDate: { lt: todayIST } },
    orderBy: { istDate: 'desc' },
  });

  const lastActiveDateKey =
    latestActive?.istDate ||
    (wallet.lastActivityDate ? getISTDateKey(new Date(wallet.lastActivityDate)) : null);

  if (lastActiveDateKey && wallet.lastInactivityPenaltyForDate !== lastActiveDateKey) {
    const daysElapsed = diffISTDays(lastActiveDateKey, todayIST);
    // Need 7 completed IST days strictly between lastActiveDateKey and todayIST => daysElapsed >= 8
    if (daysElapsed >= 8) {
      const completedInactiveDates: string[] = [];
      for (let d = 1; d < daysElapsed; d++) {
        completedInactiveDates.push(shiftISTDateKey(lastActiveDateKey, d));
      }

      const exemptions = await tx.userExemption.findMany({
        where: { userId, istDate: { in: completedInactiveDates } },
        select: { istDate: true },
      });
      const exemptSet = new Set(exemptions.map((e) => e.istDate));
      const nonExemptInactiveDays = completedInactiveDates.filter((d) => !exemptSet.has(d)).length;

      if (nonExemptInactiveDays >= 7) {
        await applyLedgerMutation(tx, userId, {
          type: 'penalty',
          ruleId: 'inactive_7_consecutive_days',
          ruleVersion,
          title: `7-day inactivity penalty (since ${lastActiveDateKey})`,
          amountXp: policy.penalties.inactive_7_consecutive_days,
          incidentId: `inactivity:${lastActiveDateKey}`,
          ruleFamily: 'inactivity',
          istDate: todayIST,
          reason: '7 completed IST days elapsed with no qualifying activity or exemption',
          idempotencyKey: `incident:${userId}:inactivity:${lastActiveDateKey}:inactivity`,
        });

        await tx.user.update({
          where: { id: userId },
          data: { lastInactivityPenaltyForDate: lastActiveDateKey },
        });
      }
    }
  }
}

export async function checkAndAwardSubjectCompletionsInTx(
  tx: TxClient,
  userId: string,
  subjectIds: string[],
  todayIST: string,
  policy: RewardPolicy,
  ruleVersion: number
): Promise<Array<{ subjectId: string; subjectName: string; xp: number }>> {
  const uniqueSubjectIds = Array.from(new Set(subjectIds.filter(Boolean)));
  if (uniqueSubjectIds.length === 0) return [];

  const awarded: Array<{ subjectId: string; subjectName: string; xp: number }> = [];

  for (const subjectId of uniqueSubjectIds) {
    const already = await tx.subjectCompletion.findUnique({
      where: { userId_subjectId: { userId, subjectId } },
    });
    if (already) continue;

    const subject = await tx.subject.findUnique({
      where: { id: subjectId },
      select: {
        id: true,
        name: true,
        topics: {
          where: { isActive: true },
          select: {
            mcqs: {
              select: { id: true, translationId: true },
            },
          },
        },
      },
    });
    if (!subject) continue;

    const subjectMcqs = subject.topics.flatMap((t) => t.mcqs);
    if (subjectMcqs.length === 0) continue;

    const canonicalMap = await resolveCanonicalMcqIds(tx, subjectMcqs);
    const totalCanonicalMcqs = new Set(Array.from(canonicalMap.values()));

    const userAnswers = await tx.mCQAnswer.findMany({
      where: {
        userId,
        mcqId: { in: subjectMcqs.map((m) => m.id) },
      },
      select: { mcqId: true },
    });

    const answeredCanonical = new Set(
      userAnswers.map((a) => canonicalMap.get(a.mcqId) || a.mcqId)
    );

    if (answeredCanonical.size >= totalCanonicalMcqs.size && totalCanonicalMcqs.size > 0) {
      const xp = policy.earning.subject_completion.xp;
      await tx.subjectCompletion.create({
        data: { userId, subjectId, xpAwarded: xp, ruleVersion },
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

      await applyLedgerMutation(tx, userId, {
        type: 'reward',
        ruleId: 'subject_completion',
        ruleVersion,
        title: `Completed subject · ${subject.name}`,
        amountXp: xp,
        sourceEventId: subjectId,
        istDate: todayIST,
        reason: 'Completed all curriculum MCQs in subject',
        idempotencyKey: `subject_completion:${userId}:${subjectId}`,
      });

      awarded.push({ subjectId, subjectName: subject.name, xp });
    }
  }

  return awarded;
}

export async function getStudentRewardsSummary(userId: string) {
  const { version, policy } = await getActivePolicyVersion();
  const now = new Date();
  const todayIST = getISTDateKey(now);

  await prisma.$transaction(async (tx) => {
    await finalizeUserSchedulersInTx(tx, userId, now, policy, version);
  });

  const [
    user,
    activityDays,
    claims,
    completedSubjects,
    capClaim,
    capLogs,
    todayCommitment,
    todayDailyAttempt,
    weeklyAttempt,
    recentLedger,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        availableXp: true,
        totalEarnedXp: true,
        totalAssessedPenaltyXp: true,
        totalWalletDeductedPenaltyXp: true,
        totalSpentXp: true,
        netXp: true,
        streak: true,
        bestStreak: true,
        totalStudyDays: true,
        weeklyMocksCompleted: true,
        weeklyMocks80Plus: true,
        pendingCheatingViolations: true,
        lastActivityDate: true,
      },
    }),
    prisma.userActivityDay.findMany({
      where: { userId },
      orderBy: { istDate: 'asc' },
    }),
    prisma.streakMilestoneClaim.findMany({ where: { userId } }),
    prisma.subjectCompletion.findMany({ where: { userId } }),
    prisma.championCapClaim.findUnique({ where: { userId } }),
    prisma.championCapLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.dailyCommitment.findUnique({
      where: { userId_istDate: { userId, istDate: todayIST } },
    }),
    prisma.testSubmission.findFirst({
      where: {
        userId,
        mode: { in: ['daily', 'quiz'] },
        istDate: todayIST,
        isValidAttempt: true,
        isTechnicalFailure: false,
      },
    }),
    prisma.testSubmission.findFirst({
      where: {
        userId,
        istWeek: getISTISOWeekKey(todayIST),
        isValidAttempt: true,
        isTechnicalFailure: false,
        mockTestId: {
          in: (
            await prisma.mockTest.findMany({
              where: { isWeeklyMock: true },
              select: { id: true },
            })
          ).map((m) => m.id),
        },
      },
    }),
    prisma.xpLedger.findMany({
      where: { userId },
      orderBy: { occurredAt: 'desc' },
      take: 10,
    }),
  ]);

  if (!user) throw new Error('USER_NOT_FOUND');

  const todayDay = activityDays.find((d) => d.istDate === todayIST);
  const streakDateKeys = activityDays.filter((d) => d.isStreakQualifying).map((d) => d.istDate);
  const activeDateKeys = activityDays.filter((d) => d.isActiveDay).map((d) => d.istDate);

  const computedStreak = calculateStreakStats(streakDateKeys, todayIST, policy);
  const effectiveBest = Math.max(user.bestStreak, computedStreak.bestStreak);
  const legacyActive =
    user.lastActivityDate &&
    diffISTDays(getISTDateKey(new Date(user.lastActivityDate)), todayIST) <= 1
      ? user.streak
      : 0;
  const effectiveCurrent =
    streakDateKeys.length > 0 ? computedStreak.currentStreak : legacyActive;

  const claimedSet = new Set(claims.map((c) => `${c.family}:${c.threshold}`));
  const unlockedMilestones = milestonesThrough(effectiveBest, policy);
  const readyToClaimMilestones = unlockedMilestones.filter((m) => !claimedSet.has(m.id));
  const nextMilestone = nextMilestoneAfter(effectiveBest, policy);

  const rankInfo = getUserLevel(user.netXp, policy.champion_cap.min_net_xp);
  const capEvaluation = evaluateChampionCapChecks(
    {
      netXp: user.netXp,
      distinctActiveDays: Math.max(activeDateKeys.length, user.totalStudyDays),
      weeklyMocksCompleted: user.weeklyMocksCompleted,
      weeklyMocks80Plus: user.weeklyMocks80Plus,
      completedSubjectsCount: completedSubjects.length,
      pendingCheatingViolations: user.pendingCheatingViolations,
    },
    policy
  );

  return {
    todayIST,
    istWeek: getISTISOWeekKey(todayIST),
    ruleVersion: version,
    policy,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    wallet: {
      availableXp: user.availableXp,
      totalEarnedXp: user.totalEarnedXp,
      totalAssessedPenaltyXp: user.totalAssessedPenaltyXp,
      totalWalletDeductedPenaltyXp: user.totalWalletDeductedPenaltyXp,
      totalSpentXp: user.totalSpentXp,
      netXp: user.netXp,
      rank: rankInfo.currentLevel.name,
      rankIcon: rankInfo.currentLevel.icon,
      rankLevel: rankInfo.currentLevel.level,
      nextRank: rankInfo.nextLevel,
      levelProgress: rankInfo.progress,
      championProgress: rankInfo.championProgress,
    },
    streaks: {
      currentStreak: effectiveCurrent,
      bestStreak: effectiveBest,
      totalQualifyingDays: Math.max(computedStreak.totalQualifyingDays, streakDateKeys.length),
      distinctActiveDays: Math.max(activeDateKeys.length, user.totalStudyDays),
      consistencyScore: computedStreak.consistencyScore,
      todayComplete: computedStreak.todayComplete,
      todayMcqs: todayDay?.uniqueMcqCount ?? 0,
      targetDailyMcqs: policy.earning.daily_quiz.minimum_unique_assessed_mcqs,
      streakDates: streakDateKeys,
      activeDates: activeDateKeys,
      claimedIds: Array.from(claimedSet),
      readyToClaim: readyToClaimMilestones,
      nextMilestone,
    },
    dailyChallenge: {
      committedToday: Boolean(todayCommitment),
      commitmentStatus: todayCommitment?.status ?? null,
      completedToday: Boolean(todayDailyAttempt),
    },
    weeklyMockCompletedThisWeek: Boolean(weeklyAttempt),
    championCap: {
      status: (capClaim?.status || 'not_submitted') as CapClaimStatus,
      rejectionReason: capClaim?.rejectionReason || null,
      submittedAt: capClaim?.submittedAt || null,
      reviewedAt: capClaim?.reviewedAt || null,
      distributedAt: capClaim?.distributedAt || null,
      checks: capEvaluation.checks,
      eligible: capEvaluation.eligible,
      metCount: capEvaluation.metCount,
      canSubmit:
        capEvaluation.eligible &&
        ['not_submitted', 'rejected'].includes(capClaim?.status || 'not_submitted'),
      logs: capLogs,
    },
    recentHistory: recentLedger,
    buildMilestone: (f: 'weekly' | 'monthly', t: number) => buildMilestone(f, t, policy),
  };
}

function rewardAccessSlugs(product: { slug: string; category: string; subjectId: string | null }) {
  const slugs = [product.slug];
  if (product.category === 'notes' && product.subjectId !== null) {
    slugs.push(FULL_SUBJECT_REWARD_PREFIX + product.subjectId);
    if (product.slug.startsWith(NOTE_REWARD_PREFIX)) slugs.push(SUBJECT_REWARD_PREFIX + product.subjectId);
  }
  return slugs;
}

export async function getCatalogWithOwnership(userId: string) {
  const [notes, mockTests, subjects, entitlements, user] = await Promise.all([
    publishedNoteRewards(prisma),
    publishedMockTestRewards(prisma),
    publishedFullSubjectRewards(prisma),
    prisma.userEntitlement.findMany({
      where: { userId },
      select: { product: { select: { slug: true } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { availableXp: true } }),
  ]);
  const ownedSlugs = new Set(entitlements.map((entry) => entry.product.slug));
  const products = [...notes, ...mockTests, ...subjects].sort((a, b) =>
    a.sortOrder - b.sortOrder || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
  );
  return {
    availableXp: user?.availableXp ?? 0,
    products: products.map(({ subjectId, ...product }) => ({
      ...product,
      owned: rewardAccessSlugs({ ...product, subjectId }).some((slug) => ownedSlugs.has(slug)),
    })),
  };
}

export async function redeemRewardProduct(userId: string, productId: string, expectedCostXp: number) {
  const { version } = await getActivePolicyVersion();
  return prisma.$transaction(async (tx) => {
    const wallet = await lockUserAndEnsureWallet(tx, userId);
    const [note] = await publishedNoteRewards(tx, productId);
    const product = note
      ?? (await publishedMockTestRewards(tx, productId))[0]
      ?? (await publishedFullSubjectRewards(tx, productId))[0];
    if (!product) throw new Error('PRODUCT_NOT_FOUND');
    if (product.costXp !== expectedCostXp) throw new Error('PRICE_CHANGED');

    const coveredSlugs = rewardAccessSlugs(product);
    const alreadyOwned = await tx.userEntitlement.findFirst({
      where: { userId, product: { slug: { in: coveredSlugs } } },
      select: { id: true },
    });
    if (alreadyOwned) throw new Error('ALREADY_OWNED');
    if (wallet.availableXp < product.costXp) throw new Error('INSUFFICIENT_XP');

    const mutation = await applyLedgerMutation(tx, userId, {
      type: 'purchase',
      ruleId: 'store_redemption',
      ruleVersion: version,
      title: product.title,
      amountXp: product.costXp,
      sourceEventId: product.id,
      reason: `Redeemed ${product.title} from XP Store`,
      idempotencyKey: `redeem:${userId}:${product.id}`,
      metadata: { productSlug: product.slug },
    }, wallet);

    await tx.userEntitlement.create({
      data: { userId, productId: product.id, source: 'redemption', costXpPaid: product.costXp },
    });
    return { product, wallet: mutation.wallet, entry: mutation.entry };
  }, { timeout: 20_000 });
}

export async function claimStreakMilestones(
  userId: string,
  target?: { family: 'weekly' | 'monthly'; threshold: number }
) {
  const { version, policy } = await getActivePolicyVersion();
  const todayIST = getISTDateKey();

  return prisma.$transaction(async (tx) => {
    const wallet = await lockUserAndEnsureWallet(tx, userId);
    const [streakDays, existingClaims] = await Promise.all([
      tx.userActivityDay.findMany({
        where: { userId, isStreakQualifying: true },
        select: { istDate: true },
      }),
      tx.streakMilestoneClaim.findMany({ where: { userId } }),
    ]);

    const stats = calculateStreakStats(
      streakDays.map((d) => d.istDate),
      todayIST,
      policy
    );
    const verifiedBest = Math.max(wallet.bestStreak, stats.bestStreak);
    const claimedSet = new Set(existingClaims.map((c) => `${c.family}:${c.threshold}`));

    const eligible = milestonesThrough(verifiedBest, policy).filter(
      (m) => !claimedSet.has(m.id)
    );

    const toClaim = target
      ? eligible.filter((m) => m.family === target.family && m.threshold === target.threshold)
      : eligible;

    if (toClaim.length === 0) {
      throw new Error('NO_ELIGIBLE_MILESTONES');
    }

    let latestWallet = wallet;
    const claimedNow: Array<{ family: string; threshold: number; xp: number }> = [];

    for (const m of toClaim) {
      await tx.streakMilestoneClaim.create({
        data: {
          userId,
          family: m.family,
          threshold: m.threshold,
          xpAwarded: m.xp,
          ruleVersion: version,
        },
      });

      const res = await applyLedgerMutation(tx, userId, {
        type: 'reward',
        ruleId: m.family === 'weekly' ? 'streak_weekly_milestone' : 'streak_monthly_milestone',
        ruleVersion: version,
        title: `${m.threshold}-day streak bonus`,
        amountXp: m.xp,
        sourceEventId: `${m.family}:${m.threshold}`,
        ruleFamily: 'streak',
        istDate: todayIST,
        reason: `Claimed ${m.threshold}-day ${m.family} streak milestone`,
        idempotencyKey: `${userId}:streak:${m.family}:${m.threshold}`,
      });
      latestWallet = res.wallet;
      claimedNow.push({ family: m.family, threshold: m.threshold, xp: m.xp });
    }

    return {
      claimed: claimedNow,
      totalXpAwarded: claimedNow.reduce((acc, c) => acc + c.xp, 0),
      wallet: latestWallet,
    };
  });
}

export async function submitChampionCapClaim(userId: string) {
  const { version, policy } = await getActivePolicyVersion();
  const todayIST = getISTDateKey();

  return prisma.$transaction(async (tx) => {
    const wallet = await lockUserAndEnsureWallet(tx, userId);
    const [activeDaysCount, completedSubjectsCount, existingClaim] = await Promise.all([
      tx.userActivityDay.count({ where: { userId, isActiveDay: true } }),
      tx.subjectCompletion.count({ where: { userId } }),
      tx.championCapClaim.findUnique({ where: { userId } }),
    ]);

    const fromStatus = (existingClaim?.status || 'not_submitted') as CapClaimStatus;
    if (!canTransitionCapStatus(fromStatus, 'pending_review', policy)) {
      throw new Error('INVALID_CAP_TRANSITION');
    }

    const evalRes = evaluateChampionCapChecks(
      {
        netXp: wallet.netXp,
        distinctActiveDays: Math.max(activeDaysCount, wallet.totalStudyDays),
        weeklyMocksCompleted: wallet.weeklyMocksCompleted,
        weeklyMocks80Plus: wallet.weeklyMocks80Plus,
        completedSubjectsCount,
        pendingCheatingViolations: wallet.pendingCheatingViolations,
      },
      policy
    );

    if (!evalRes.eligible) {
      throw new Error('CAP_NOT_ELIGIBLE');
    }

    const snapshot: Prisma.InputJsonValue = {
      istDate: todayIST,
      ruleVersion: version,
      netXp: wallet.netXp,
      distinctActiveDays: Math.max(activeDaysCount, wallet.totalStudyDays),
      weeklyMocksCompleted: wallet.weeklyMocksCompleted,
      weeklyMocks80Plus: wallet.weeklyMocks80Plus,
      completedSubjectsCount,
      pendingCheatingViolations: wallet.pendingCheatingViolations,
    };

    const claim = await tx.championCapClaim.upsert({
      where: { userId },
      update: {
        status: 'pending_review',
        rejectionReason: null,
        submittedAt: new Date(),
        snapshot,
      },
      create: {
        userId,
        status: 'pending_review',
        submittedAt: new Date(),
        snapshot,
      },
    });

    await tx.championCapLog.create({
      data: {
        claimId: claim.id,
        userId,
        fromStatus,
        toStatus: 'pending_review',
        actorId: userId,
        eligibilitySnapshot: snapshot,
      },
    });

    return claim;
  });
}

export async function reviewOrDistributeChampionCap(params: {
  userId: string;
  toStatus: 'approved' | 'rejected' | 'distributed';
  actorId: string;
  reason?: string;
}) {
  const { version, policy } = await getActivePolicyVersion();
  const todayIST = getISTDateKey();

  return prisma.$transaction(async (tx) => {
    const wallet = await lockUserAndEnsureWallet(tx, params.userId);
    const [activeDaysCount, completedSubjectsCount, existingClaim] = await Promise.all([
      tx.userActivityDay.count({ where: { userId: params.userId, isActiveDay: true } }),
      tx.subjectCompletion.count({ where: { userId: params.userId } }),
      tx.championCapClaim.findUnique({ where: { userId: params.userId } }),
    ]);

    if (!existingClaim) {
      throw new Error('CAP_CLAIM_NOT_FOUND');
    }

    const fromStatus = existingClaim.status as CapClaimStatus;
    if (!canTransitionCapStatus(fromStatus, params.toStatus, policy)) {
      throw new Error('INVALID_CAP_TRANSITION');
    }

    if (params.toStatus === 'rejected' && !params.reason?.trim()) {
      throw new Error('REJECTION_REASON_REQUIRED');
    }

    const evalRes = evaluateChampionCapChecks(
      {
        netXp: wallet.netXp,
        distinctActiveDays: Math.max(activeDaysCount, wallet.totalStudyDays),
        weeklyMocksCompleted: wallet.weeklyMocksCompleted,
        weeklyMocks80Plus: wallet.weeklyMocks80Plus,
        completedSubjectsCount,
        pendingCheatingViolations: wallet.pendingCheatingViolations,
      },
      policy
    );

    if (params.toStatus !== 'rejected' && !evalRes.eligible) {
      throw new Error('CAP_NOT_ELIGIBLE');
    }

    const snapshot: Prisma.InputJsonValue = {
      istDate: todayIST,
      ruleVersion: version,
      netXp: wallet.netXp,
      distinctActiveDays: Math.max(activeDaysCount, wallet.totalStudyDays),
      weeklyMocksCompleted: wallet.weeklyMocksCompleted,
      weeklyMocks80Plus: wallet.weeklyMocks80Plus,
      completedSubjectsCount,
      pendingCheatingViolations: wallet.pendingCheatingViolations,
    };

    const now = new Date();
    const updated = await tx.championCapClaim.update({
      where: { userId: params.userId },
      data: {
        status: params.toStatus,
        ...(params.toStatus === 'rejected'
          ? { rejectionReason: params.reason!.trim(), reviewedAt: now, reviewedBy: params.actorId }
          : params.toStatus === 'approved'
          ? { rejectionReason: null, reviewedAt: now, reviewedBy: params.actorId }
          : { distributedAt: now, distributedBy: params.actorId }),
        snapshot,
      },
    });

    await tx.championCapLog.create({
      data: {
        claimId: updated.id,
        userId: params.userId,
        fromStatus,
        toStatus: params.toStatus,
        actorId: params.actorId,
        reason: params.reason?.trim() || null,
        eligibilitySnapshot: snapshot,
      },
    });

    await tx.adminAuditLog.create({
      data: {
        actorId: params.actorId,
        action: `cap_${params.toStatus}`,
        targetUserId: params.userId,
        ruleVersion: version,
        reason: params.reason?.trim() || `Champion Cap ${params.toStatus}`,
        beforeState: { status: fromStatus },
        afterState: { status: params.toStatus, snapshot },
      },
    });

    return updated;
  });
}

export async function processSubmissionWithPolicy(params: {
  userId: string;
  title: string;
  mode: string;
  responses: Array<{ mcqId: string; answer?: string | null }>;
  details?: Prisma.InputJsonValue;
  mockTestId?: string | null;
  isTechnicalFailure?: boolean;
}) {
  const now = new Date();
  const todayIST = getISTDateKey(now);
  const istWeek = getISTISOWeekKey(todayIST);
  const { version, policy } = await getActivePolicyVersion();

  return prisma.$transaction(
    async (tx) => {
      await finalizeUserSchedulersInTx(tx, params.userId, now, policy, version);
      const wallet = await lockUserAndEnsureWallet(tx, params.userId);

      // Handle invalid / technical failure attempt cleanly
      if (params.isTechnicalFailure) {
        const failedSubmission = await tx.testSubmission.create({
          data: {
            userId: params.userId,
            title: params.title,
            mode: params.mode,
            totalMarks: params.responses.length,
            earnedMarks: 0,
            percentage: 0,
            details: params.details,
            xpEarned: 0,
            assessedPenaltyXp: 0,
            mockTestId: params.mockTestId || null,
            istDate: todayIST,
            istWeek,
            isValidAttempt: false,
            isTechnicalFailure: true,
          },
        });

        await tx.userExemption.upsert({
          where: {
            userId_istDate_type: { userId: params.userId, istDate: todayIST, type: 'technical_failure' },
          },
          update: {},
          create: {
            userId: params.userId,
            istDate: todayIST,
            type: 'technical_failure',
            reason: `Technical failure recorded on attempt ${failedSubmission.id}`,
          },
        });

        return {
          submission: failedSubmission,
          wallet,
          xpEvents: [] as Array<{ reason: string; amount: number; type: string }>,
          totalXPGained: 0,
          assessedPenaltyXp: 0,
          streakUpdated: false,
          subjectCompletions: [],
        };
      }

      const rawMode = (params.mode || '').toLowerCase();
      const isDailyMode = rawMode === 'daily' || rawMode === 'quiz';
      let isDesignatedWeeklyMock = false;
      let mockTestRecord: { id: string; title: string; isWeeklyMock: boolean; weeklyMockWeek: string | null } | null =
        null;

      if (params.mockTestId) {
        mockTestRecord = await tx.mockTest.findUnique({
          where: { id: params.mockTestId },
          select: { id: true, title: true, isWeeklyMock: true, weeklyMockWeek: true },
        });
        if (mockTestRecord?.isWeeklyMock) {
          isDesignatedWeeklyMock = true;
        }
      }

      let serverTotalMarks = params.responses.length;
      let serverCorrectCount = 0;
      let uniqueAssessedCount = 0;
      const touchedSubjectIds: string[] = [];

      const mcqIds = params.responses.map((r) => r.mcqId).filter(Boolean);

      if (params.mockTestId && mockTestRecord) {
        // Strictly grade mock tests from MockTestQuestion on the server
        const mockQuestions = await tx.mockTestQuestion.findMany({
          where: { mockTestId: params.mockTestId },
          select: { id: true, correctAnswer: true, translationId: true },
        });
        const qMap = new Map(mockQuestions.map((q) => [q.id, q]));
        const seenCanonical = new Set<string>();

        for (const r of params.responses) {
          const q = qMap.get(r.mcqId);
          if (!q) continue;
          const canon = q.translationId || q.id;
          if (seenCanonical.has(canon)) continue;
          seenCanonical.add(canon);
          uniqueAssessedCount++;
          const ans = r.answer ?? '';
          if (ans && ans !== 'E' && ans === q.correctAnswer) {
            serverCorrectCount++;
          }
        }
        serverTotalMarks = uniqueAssessedCount > 0 ? uniqueAssessedCount : mockQuestions.length;
      } else {
        // Grade practice / daily quiz from MCQ table
        const mcqs = await tx.mCQ.findMany({
          where: { id: { in: mcqIds } },
          select: {
            id: true,
            correctAnswer: true,
            translationId: true,
            topic: { select: { subjectId: true } },
          },
        });
        const mcqMap = new Map(mcqs.map((m) => [m.id, m]));
        const canonicalMap = await resolveCanonicalMcqIds(tx, mcqs);
        const seenAttemptCanonical = new Set<string>();
        const subjectStats: Record<string, { total: number; correct: number }> = {};

        for (const r of params.responses) {
          const mcq = mcqMap.get(r.mcqId);
          if (!mcq) continue;
          const canonicalId = canonicalMap.get(mcq.id) || mcq.id;
          if (seenAttemptCanonical.has(canonicalId)) continue;
          seenAttemptCanonical.add(canonicalId);
          uniqueAssessedCount++;

          const ans = r.answer ?? '';
          const isCorrect = Boolean(ans && ans !== 'E' && ans === mcq.correctAnswer);
          if (isCorrect) serverCorrectCount++;

          const subjectId = mcq.topic?.subjectId;
          if (subjectId) {
            touchedSubjectIds.push(subjectId);
            if (!subjectStats[subjectId]) subjectStats[subjectId] = { total: 0, correct: 0 };
            subjectStats[subjectId].total += 1;
            if (isCorrect) subjectStats[subjectId].correct += 1;
          }

          await tx.mCQAnswer.upsert({
            where: { userId_mcqId: { userId: params.userId, mcqId: mcq.id } },
            update: { answer: ans, isCorrect },
            create: { userId: params.userId, mcqId: mcq.id, answer: ans, isCorrect },
          });

          // Track canonical daily assessed MCQs (across daily & practice, deduplicated per IST date)
          await tx.assessedMcqAttempt.upsert({
            where: {
              userId_istDate_canonicalMcqId: {
                userId: params.userId,
                istDate: todayIST,
                canonicalMcqId: canonicalId,
              },
            },
            update: {},
            create: {
              userId: params.userId,
              istDate: todayIST,
              canonicalMcqId: canonicalId,
              mcqId: mcq.id,
              mode: rawMode || 'practice',
              isCorrect,
            },
          });
        }

        serverTotalMarks = uniqueAssessedCount > 0 ? uniqueAssessedCount : params.responses.length;

        for (const [subjectId, stats] of Object.entries(subjectStats)) {
          const existingProgress = await tx.userProgress.findFirst({
            where: { userId: params.userId, subjectId },
          });
          if (existingProgress) {
            const newTotal = existingProgress.totalAttempts + stats.total;
            const newCorrect = existingProgress.correctCount + stats.correct;
            await tx.userProgress.update({
              where: { id: existingProgress.id },
              data: {
                totalAttempts: newTotal,
                correctCount: newCorrect,
                accuracy: newTotal > 0 ? (newCorrect / newTotal) * 100 : 0,
              },
            });
          } else {
            await tx.userProgress.create({
              data: {
                userId: params.userId,
                subjectId,
                totalAttempts: stats.total,
                correctCount: stats.correct,
                accuracy: stats.total > 0 ? (stats.correct / stats.total) * 100 : 0,
              },
            });
          }
        }
      }

      const serverEarnedMarks = serverCorrectCount;
      const serverPercentage =
        serverTotalMarks > 0 ? (serverCorrectCount * 100) / serverTotalMarks : 0;

      // Create submission first so we have quiz_attempt_id
      const submission = await tx.testSubmission.create({
        data: {
          userId: params.userId,
          title: params.title,
          mode: params.mode,
          totalMarks: serverTotalMarks,
          earnedMarks: serverEarnedMarks,
          percentage: serverPercentage,
          details: params.details,
          xpEarned: 0,
          assessedPenaltyXp: 0,
          mockTestId: params.mockTestId || null,
          istDate: todayIST,
          istWeek,
          isValidAttempt: true,
          isTechnicalFailure: false,
        },
      });

      const xpEvents: Array<{ reason: string; amount: number; type: string }> = [];
      let totalRewardXp = 0;
      let totalAssessedPenaltyXp = 0;
      let latestWallet = wallet;

      // ── Evaluate Daily Quiz Policy (once per student per IST date, >=20 unique assessed MCQs)
      if (isDailyMode) {
        const priorValidDaily = await tx.testSubmission.findFirst({
          where: {
            userId: params.userId,
            id: { not: submission.id },
            mode: { in: ['daily', 'quiz'] },
            istDate: todayIST,
            isValidAttempt: true,
            isTechnicalFailure: false,
          },
          select: { id: true },
        });

        if (!priorValidDaily && uniqueAssessedCount >= policy.earning.daily_quiz.minimum_unique_assessed_mcqs) {
          const evalDaily = evaluateDailyQuizFromCounts(serverCorrectCount, serverTotalMarks, policy);

          const rewardRes = await applyLedgerMutation(tx, params.userId, {
            type: 'reward',
            ruleId: 'daily_quiz_completion',
            ruleVersion: version,
            title: `Daily 20 MCQs · ${Math.round(evalDaily.accuracyPercent * 100) / 100}%`,
            amountXp: evalDaily.earnedXp,
            sourceEventId: submission.id,
            istDate: todayIST,
            reason: `Daily Quiz completed (${serverCorrectCount}/${serverTotalMarks})`,
            idempotencyKey: `daily_quiz:${params.userId}:${todayIST}:reward`,
          });
          latestWallet = rewardRes.wallet;
          totalRewardXp += evalDaily.earnedXp;
          xpEvents.push({ reason: 'Daily 20 MCQs', amount: evalDaily.earnedXp, type: 'reward' });

          if (evalDaily.assessedPenaltyXp > 0) {
            const penRes = await applyLedgerMutation(tx, params.userId, {
              type: 'penalty',
              ruleId:
                evalDaily.assessedPenaltyXp >= policy.penalties.daily_quiz_below_25
                  ? 'daily_quiz_below_25'
                  : 'daily_quiz_below_40',
              ruleVersion: version,
              title: `Low daily quiz accuracy (${Math.round(evalDaily.accuracyPercent * 100) / 100}%)`,
              amountXp: evalDaily.assessedPenaltyXp,
              sourceEventId: submission.id,
              incidentId: submission.id,
              ruleFamily: 'daily_accuracy',
              istDate: todayIST,
              reason: `Daily Quiz accuracy below threshold (${serverCorrectCount}/${serverTotalMarks})`,
              idempotencyKey: `daily_quiz:${params.userId}:${todayIST}:penalty`,
            });
            latestWallet = penRes.wallet;
            totalAssessedPenaltyXp += evalDaily.assessedPenaltyXp;
            xpEvents.push({
              reason: 'Low daily quiz accuracy',
              amount: -evalDaily.assessedPenaltyXp,
              type: 'penalty',
            });
          }

          // Mark daily quiz & fulfill any daily commitment for today IST
          await tx.userActivityDay.upsert({
            where: { userId_istDate: { userId: params.userId, istDate: todayIST } },
            update: { hasDailyQuiz: true, isActiveDay: true },
            create: {
              userId: params.userId,
              istDate: todayIST,
              hasDailyQuiz: true,
              isActiveDay: true,
            },
          });

          const commitment = await tx.dailyCommitment.findUnique({
            where: { userId_istDate: { userId: params.userId, istDate: todayIST } },
          });
          if (commitment && commitment.status === 'COMMITTED') {
            await tx.dailyCommitment.update({
              where: { id: commitment.id },
              data: { status: 'FULFILLED', resolvedAt: now },
            });
          }
        }
      }

      // ── Evaluate Designated Weekly Mock Policy (1 per IST ISO week, first valid attempt)
      if (isDesignatedWeeklyMock && params.mockTestId) {
        const [priorThisMock, priorThisWeek] = await Promise.all([
          tx.testSubmission.findFirst({
            where: {
              userId: params.userId,
              id: { not: submission.id },
              mockTestId: params.mockTestId,
              isValidAttempt: true,
              isTechnicalFailure: false,
            },
            select: { id: true },
          }),
          tx.testSubmission.findFirst({
            where: {
              userId: params.userId,
              id: { not: submission.id },
              istWeek,
              isValidAttempt: true,
              isTechnicalFailure: false,
              mockTestId: { not: null },
            },
            select: { id: true, mockTestId: true },
          }),
        ]);

        // Ensure priorThisWeek was also a designated weekly mock
        let alreadyEarnedWeeklyMockThisWeek = false;
        if (priorThisWeek?.mockTestId) {
          const priorMock = await tx.mockTest.findUnique({
            where: { id: priorThisWeek.mockTestId },
            select: { isWeeklyMock: true },
          });
          alreadyEarnedWeeklyMockThisWeek = Boolean(priorMock?.isWeeklyMock);
        }

        if (!priorThisMock && !alreadyEarnedWeeklyMockThisWeek) {
          const evalMock = evaluateWeeklyMockFromCounts(serverCorrectCount, serverTotalMarks, policy);

          const rewardRes = await applyLedgerMutation(tx, params.userId, {
            type: 'reward',
            ruleId: 'weekly_mock_completion',
            ruleVersion: version,
            title: `Weekly Mock · ${Math.round(evalMock.accuracyPercent * 100) / 100}%`,
            amountXp: evalMock.earnedXp,
            sourceEventId: submission.id,
            istDate: todayIST,
            reason: `Designated Weekly Mock (${istWeek}) completed`,
            idempotencyKey: `weekly_mock:${params.userId}:${istWeek}:reward`,
          });
          latestWallet = rewardRes.wallet;
          totalRewardXp += evalMock.earnedXp;
          xpEvents.push({ reason: 'Weekly Mock', amount: evalMock.earnedXp, type: 'reward' });

          if (evalMock.assessedPenaltyXp > 0) {
            const penRes = await applyLedgerMutation(tx, params.userId, {
              type: 'penalty',
              ruleId: 'weekly_mock_below_40',
              ruleVersion: version,
              title: `Low weekly mock accuracy (${Math.round(evalMock.accuracyPercent * 100) / 100}%)`,
              amountXp: evalMock.assessedPenaltyXp,
              sourceEventId: submission.id,
              incidentId: submission.id,
              ruleFamily: 'weekly_mock_accuracy',
              istDate: todayIST,
              reason: `Weekly Mock accuracy below 40% (${serverCorrectCount}/${serverTotalMarks})`,
              idempotencyKey: `weekly_mock:${params.userId}:${istWeek}:penalty`,
            });
            latestWallet = penRes.wallet;
            totalAssessedPenaltyXp += evalMock.assessedPenaltyXp;
            xpEvents.push({
              reason: 'Low weekly mock accuracy',
              amount: -evalMock.assessedPenaltyXp,
              type: 'penalty',
            });
          }

          latestWallet = await tx.user.update({
            where: { id: params.userId },
            data: {
              weeklyMocksCompleted: { increment: 1 },
              ...(evalMock.is80Plus ? { weeklyMocks80Plus: { increment: 1 } } : {}),
            },
            select: {
              id: true,
              name: true,
              email: true,
              xp: true,
              level: true,
              availableXp: true,
              totalEarnedXp: true,
              totalAssessedPenaltyXp: true,
              totalWalletDeductedPenaltyXp: true,
              totalSpentXp: true,
              netXp: true,
              streak: true,
              bestStreak: true,
              totalStudyDays: true,
              lastActivityDate: true,
              weeklyMocksCompleted: true,
              weeklyMocks80Plus: true,
              pendingCheatingViolations: true,
              lastInactivityPenaltyForDate: true,
            },
          });

          await tx.userActivityDay.upsert({
            where: { userId_istDate: { userId: params.userId, istDate: todayIST } },
            update: { hasWeeklyMock: true, isActiveDay: true },
            create: {
              userId: params.userId,
              istDate: todayIST,
              hasWeeklyMock: true,
              isActiveDay: true,
            },
          });
        }
      }

      // ── Evaluate Daily Streak Qualification (>= 20 distinct assessed MCQs across daily/practice in todayIST)
      let streakUpdated = false;
      if (!params.mockTestId) {
        const dailyUniqueCount = await tx.assessedMcqAttempt.count({
          where: { userId: params.userId, istDate: todayIST },
        });
        const qualifiesToday = dailyUniqueCount >= policy.earning.daily_quiz.minimum_unique_assessed_mcqs;
        const prevDayRow = await tx.userActivityDay.findUnique({
          where: { userId_istDate: { userId: params.userId, istDate: todayIST } },
        });
        await tx.userActivityDay.upsert({
          where: { userId_istDate: { userId: params.userId, istDate: todayIST } },
          update: {
            uniqueMcqCount: dailyUniqueCount,
            ...(qualifiesToday ? { isStreakQualifying: true, isActiveDay: true } : {}),
          },
          create: {
            userId: params.userId,
            istDate: todayIST,
            uniqueMcqCount: dailyUniqueCount,
            isStreakQualifying: qualifiesToday,
            isActiveDay: qualifiesToday,
          },
        });
        if (qualifiesToday && !prevDayRow?.isStreakQualifying) {
          streakUpdated = true;
        }
      }

      // ── Check Subject Completion (+50 XP)
      const subjectCompletions = await checkAndAwardSubjectCompletionsInTx(
        tx,
        params.userId,
        touchedSubjectIds,
        todayIST,
        policy,
        version
      );
      for (const sc of subjectCompletions) {
        totalRewardXp += sc.xp;
        xpEvents.push({ reason: `Subject completed: ${sc.subjectName}`, amount: sc.xp, type: 'reward' });
      }

      // ── Re-sync streak counters & latest wallet state
      const streakSync = await syncUserStreakAndActivity(tx, params.userId, todayIST, policy);
      const refreshedUser = await tx.user.findUnique({
        where: { id: params.userId },
        select: {
          xp: true,
          level: true,
          availableXp: true,
          totalEarnedXp: true,
          totalAssessedPenaltyXp: true,
          totalSpentXp: true,
          netXp: true,
          streak: true,
          bestStreak: true,
          totalStudyDays: true,
        },
      });

      const netSessionXp = totalRewardXp - totalAssessedPenaltyXp;
      const updatedSubmission = await tx.testSubmission.update({
        where: { id: submission.id },
        data: {
          xpEarned: netSessionXp,
          assessedPenaltyXp: totalAssessedPenaltyXp,
        },
      });

      // Notifications
      const notificationsToCreate: Promise<unknown>[] = [];
      const currentRank = getUserLevel(refreshedUser?.netXp ?? latestWallet.netXp);
      if (currentRank.currentLevel.level > wallet.level) {
        notificationsToCreate.push(
          tx.notification.create({
            data: {
              userId: params.userId,
              title: 'Rank Up! 🌟',
              message: `Congratulations! You've reached ${currentRank.currentLevel.name} rank.`,
              type: 'LEVEL_UP',
            },
          })
        );
      }
      if (netSessionXp > 0) {
        notificationsToCreate.push(
          tx.notification.create({
            data: {
              userId: params.userId,
              title: `Completed: ${params.title}`,
              message: `You earned +${netSessionXp} XP${totalAssessedPenaltyXp > 0 ? ` (${totalAssessedPenaltyXp} penalty assessed)` : ''}.`,
              type: 'XP_GAIN',
            },
          })
        );
      } else if (netSessionXp < 0) {
        notificationsToCreate.push(
          tx.notification.create({
            data: {
              userId: params.userId,
              title: `Completed: ${params.title}`,
              message: `Assessed penalty of ${totalAssessedPenaltyXp} XP (Net change: ${netSessionXp} XP).`,
              type: 'XP_LOSS',
            },
          })
        );
      }
      if (notificationsToCreate.length > 0) {
        await Promise.all(notificationsToCreate);
      }

      return {
        submission: updatedSubmission,
        wallet: refreshedUser,
        xpEvents,
        totalXPGained: netSessionXp,
        rewardXp: totalRewardXp,
        assessedPenaltyXp: totalAssessedPenaltyXp,
        streakUpdated,
        streakInfo: streakSync,
        subjectCompletions,
      };
    },
    { timeout: 60000 }
  );
}
