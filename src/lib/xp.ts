import { diffISTDays, getISTDateKey, shiftISTDateKey } from './ist';

export interface AccuracyBonusBand {
  min_percent: number;
  max_exclusive?: number;
  max_inclusive?: number;
  xp: number;
}

export interface RankTier {
  level: number;
  min: number;
  max: number | null;
  name: string;
  icon: string;
  xpRequired: number;
}

export type CapClaimStatus =
  | 'not_submitted'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'distributed';

export interface RewardPolicy {
  schema_version: string;
  timezone: string;
  earning: {
    daily_quiz: {
      minimum_unique_assessed_mcqs: number;
      completion_xp: number;
      accuracy_bonus: AccuracyBonusBand[];
      limit: string;
    };
    weekly_mock: {
      completion_xp: number;
      bonus_min_percent: number;
      bonus_xp: number;
      limit: string;
    };
    subject_completion: {
      xp: number;
      limit: string;
    };
    streak: {
      weekly_interval_days: number;
      weekly_xp: number;
      monthly_interval_days: number;
      monthly_xp: number;
      maximum_milestone: number | null;
      claim_scope: string;
      overlap: string;
      eligibility: string;
      qualifying_day: string;
      missed_day: string;
      approved_leave: string;
      credit: string;
      idempotency_key: string;
    };
  };
  penalties: {
    daily_quiz_below_40: number;
    daily_quiz_below_25: number;
    weekly_mock_below_40: number;
    miss_committed_daily_challenge: number;
    inactive_7_consecutive_days: number;
    confirmed_cheating: number;
    cheating_review_required: boolean;
    accuracy_tiers: string;
    inactivity_frequency: string;
    missed_commitment: string;
    exemptions: string[];
    no_individual_wrong_answer_penalty: boolean;
    no_duplicate_incident_penalty: boolean;
    incident_priority: string;
    floor_available_xp: number;
  };
  champion_cap: {
    all_required: boolean;
    min_net_xp: number;
    min_distinct_active_days: number;
    min_weekly_mocks: number;
    min_weekly_mocks_score_80_plus: number;
    min_completed_subjects: number;
    max_pending_cheating_violations: number;
    rank_is_not_cap_eligibility: boolean;
    transitions: Record<CapClaimStatus, CapClaimStatus[]>;
  };
  consistency_score: {
    window_days: number;
  };
  ranks: RankTier[];
}

export const XP_LEVELS: RankTier[] = [
  { level: 1, min: 0, max: 999, name: 'Beginner', icon: '🌱', xpRequired: 0 },
  { level: 2, min: 1000, max: 2499, name: 'Learner', icon: '📚', xpRequired: 1000 },
  { level: 3, min: 2500, max: 4999, name: 'Aspirant', icon: '✍️', xpRequired: 2500 },
  { level: 4, min: 5000, max: 7499, name: 'Performer', icon: '🎯', xpRequired: 5000 },
  { level: 5, min: 7500, max: 9999, name: 'Expert', icon: '🏅', xpRequired: 7500 },
  { level: 6, min: 10000, max: null, name: 'Champion', icon: '🏆', xpRequired: 10000 },
];

export const DEFAULT_REWARD_POLICY: RewardPolicy = {
  schema_version: '1.0.0',
  timezone: 'Asia/Kolkata',
  earning: {
    daily_quiz: {
      minimum_unique_assessed_mcqs: 20,
      completion_xp: 10,
      accuracy_bonus: [
        { min_percent: 80, max_exclusive: 90, xp: 10 },
        { min_percent: 90, max_exclusive: 95, xp: 20 },
        { min_percent: 95, max_inclusive: 100, xp: 30 },
      ],
      limit: 'once per student per IST date; first valid completed attempt only',
    },
    weekly_mock: {
      completion_xp: 25,
      bonus_min_percent: 90,
      bonus_xp: 30,
      limit: 'first valid attempt per designated weekly mock; one designated weekly mock per IST ISO week (proposed)',
    },
    subject_completion: {
      xp: 50,
      limit: 'once per subject per student; completion criteria set by curriculum',
    },
    streak: {
      weekly_interval_days: 7,
      weekly_xp: 25,
      monthly_interval_days: 30,
      monthly_xp: 100,
      maximum_milestone: null,
      claim_scope: 'lifetime per student and milestone family and threshold',
      overlap: 'both distinct milestones earned at a common multiple',
      eligibility: 'verified longest consecutive streak >= threshold; earned eligibility survives reset; no expiry (proposed)',
      qualifying_day: 'complete at least 20 distinct eligible assessed MCQs via daily quiz/practice; one active date per IST day',
      missed_day: 'break current streak; yesterday-ending streak remains current until today ends',
      approved_leave: 'no missed-challenge or inactivity penalty; streak still breaks if no qualifying activity (proposed)',
      credit: 'only on claim; included in net XP',
      idempotency_key: 'student_id:streak:family:threshold',
    },
  },
  penalties: {
    daily_quiz_below_40: 10,
    daily_quiz_below_25: 20,
    weekly_mock_below_40: 25,
    miss_committed_daily_challenge: 5,
    inactive_7_consecutive_days: 25,
    confirmed_cheating: 100,
    cheating_review_required: true,
    accuracy_tiers: 'exclusive; <25 => 20, else <40 => 10, else 0',
    inactivity_frequency: 'once per continuous inactivity episode when 7 completed IST days are reached; approved leave/technical failure exempt; resume activity resets episode (proposed)',
    missed_commitment: 'only explicit prior commitment, not a failed quiz; once per date',
    exemptions: ['technical_failure', 'approved_leave'],
    no_individual_wrong_answer_penalty: true,
    no_duplicate_incident_penalty: true,
    incident_priority: 'highest applicable penalty for same incident, distinct incidents may be charged separately (proposed)',
    floor_available_xp: 0,
  },
  champion_cap: {
    all_required: true,
    min_net_xp: 10000,
    min_distinct_active_days: 45,
    min_weekly_mocks: 20,
    min_weekly_mocks_score_80_plus: 10,
    min_completed_subjects: 5,
    max_pending_cheating_violations: 0,
    rank_is_not_cap_eligibility: true,
    transitions: {
      not_submitted: ['pending_review'],
      pending_review: ['approved', 'rejected'],
      approved: ['distributed'],
      rejected: ['pending_review'],
      distributed: [],
    },
  },
  consistency_score: {
    window_days: 30,
  },
  ranks: XP_LEVELS,
};

/**
 * Exact unrounded fraction comparisons:
 * (100 * correct / total) >= pct  <=>  correct * 100 >= pct * total
 */
export function isAtLeastPercent(correct: number, total: number, pct: number): boolean {
  if (total <= 0) return false;
  return correct * 100 >= pct * total;
}

export function isBelowPercent(correct: number, total: number, pct: number): boolean {
  if (total <= 0) return true;
  return correct * 100 < pct * total;
}

export function exactPercentage(correct: number, total: number): number {
  if (total <= 0) return 0;
  return (correct * 100) / total;
}

export function getUserLevel(netXp: number, championTarget: number = 10000) {
  const rankInput = Math.max(0, netXp);
  let currentLevel = XP_LEVELS[0];
  let nextLevel: RankTier | null = XP_LEVELS[1] || null;

  for (let i = 0; i < XP_LEVELS.length; i++) {
    const tier = XP_LEVELS[i];
    if (rankInput >= tier.min && (tier.max === null || rankInput <= tier.max)) {
      currentLevel = tier;
      nextLevel = XP_LEVELS[i + 1] || null;
      break;
    }
  }

  let progress = 100;
  if (nextLevel) {
    const xpIntoLevel = rankInput - currentLevel.min;
    const xpNeededForNext = nextLevel.min - currentLevel.min;
    progress = Math.min(100, Math.max(0, Math.round((xpIntoLevel / xpNeededForNext) * 100)));
  }

  return {
    currentLevel,
    nextLevel,
    progress,
    championProgress: Math.min(
      100,
      Math.max(0, Math.round((rankInput / Math.max(1, championTarget)) * 100))
    ),
  };
}

export function evaluateDailyQuizFromCounts(
  correct: number,
  totalAssessed: number,
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
): { earnedXp: number; bonusXp: number; assessedPenaltyXp: number; accuracyPercent: number } {
  const dq = policy.earning.daily_quiz;
  const p = policy.penalties;
  const accuracyPercent = exactPercentage(correct, totalAssessed);

  if (totalAssessed < dq.minimum_unique_assessed_mcqs) {
    return { earnedXp: 0, bonusXp: 0, assessedPenaltyXp: 0, accuracyPercent };
  }

  let bonusXp = 0;
  // Compare exact fractions without rounding
  const sortedBands = [...dq.accuracy_bonus].sort((a, b) => b.min_percent - a.min_percent);
  for (const band of sortedBands) {
    const meetsMin = isAtLeastPercent(correct, totalAssessed, band.min_percent);
    const meetsMax =
      band.max_exclusive !== undefined
        ? isBelowPercent(correct, totalAssessed, band.max_exclusive)
        : band.max_inclusive !== undefined
        ? isBelowPercent(correct, totalAssessed, band.max_inclusive) ||
          correct * 100 === band.max_inclusive * totalAssessed
        : true;
    if (meetsMin && meetsMax) {
      bonusXp = band.xp;
      break;
    }
  }

  let assessedPenaltyXp = 0;
  if (isBelowPercent(correct, totalAssessed, 25)) {
    assessedPenaltyXp = p.daily_quiz_below_25;
  } else if (isBelowPercent(correct, totalAssessed, 40)) {
    assessedPenaltyXp = p.daily_quiz_below_40;
  }

  return {
    earnedXp: dq.completion_xp + bonusXp,
    bonusXp,
    assessedPenaltyXp,
    accuracyPercent,
  };
}

export function evaluateDailyQuizFromScore(
  scorePercent: number,
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
): { earnedXp: number; bonusXp: number; assessedPenaltyXp: number } {
  const dq = policy.earning.daily_quiz;
  const p = policy.penalties;
  let bonusXp = 0;
  const sortedBands = [...dq.accuracy_bonus].sort((a, b) => b.min_percent - a.min_percent);
  for (const band of sortedBands) {
    const meetsMin = scorePercent >= band.min_percent;
    const meetsMax =
      band.max_exclusive !== undefined
        ? scorePercent < band.max_exclusive
        : band.max_inclusive !== undefined
        ? scorePercent <= band.max_inclusive
        : true;
    if (meetsMin && meetsMax) {
      bonusXp = band.xp;
      break;
    }
  }

  let assessedPenaltyXp = 0;
  if (scorePercent < 25) assessedPenaltyXp = p.daily_quiz_below_25;
  else if (scorePercent < 40) assessedPenaltyXp = p.daily_quiz_below_40;

  return {
    earnedXp: dq.completion_xp + bonusXp,
    bonusXp,
    assessedPenaltyXp,
  };
}

export function evaluateWeeklyMockFromCounts(
  correct: number,
  totalAssessed: number,
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
): { earnedXp: number; bonusXp: number; assessedPenaltyXp: number; accuracyPercent: number; is80Plus: boolean } {
  const wm = policy.earning.weekly_mock;
  const p = policy.penalties;
  const accuracyPercent = exactPercentage(correct, totalAssessed);

  if (totalAssessed <= 0) {
    return { earnedXp: 0, bonusXp: 0, assessedPenaltyXp: 0, accuracyPercent: 0, is80Plus: false };
  }

  const bonusXp = isAtLeastPercent(correct, totalAssessed, wm.bonus_min_percent) ? wm.bonus_xp : 0;
  const assessedPenaltyXp = isBelowPercent(correct, totalAssessed, 40) ? p.weekly_mock_below_40 : 0;
  const is80Plus = isAtLeastPercent(correct, totalAssessed, 80);

  return {
    earnedXp: wm.completion_xp + bonusXp,
    bonusXp,
    assessedPenaltyXp,
    accuracyPercent,
    is80Plus,
  };
}

export function evaluateWeeklyMockFromScore(
  scorePercent: number,
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
): { earnedXp: number; bonusXp: number; assessedPenaltyXp: number; is80Plus: boolean } {
  const wm = policy.earning.weekly_mock;
  const p = policy.penalties;
  const bonusXp = scorePercent >= wm.bonus_min_percent ? wm.bonus_xp : 0;
  const assessedPenaltyXp = scorePercent < 40 ? p.weekly_mock_below_40 : 0;
  return {
    earnedXp: wm.completion_xp + bonusXp,
    bonusXp,
    assessedPenaltyXp,
    is80Plus: scorePercent >= 80,
  };
}

export interface StreakMilestoneItem {
  family: 'weekly' | 'monthly';
  threshold: number;
  id: string;
  xp: number;
}

export function buildMilestone(
  family: 'weekly' | 'monthly',
  threshold: number,
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
): StreakMilestoneItem {
  const s = policy.earning.streak;
  return {
    family,
    threshold,
    id: `${family}:${threshold}`,
    xp: family === 'weekly' ? s.weekly_xp : s.monthly_xp,
  };
}

export function milestonesThrough(
  days: number,
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
): StreakMilestoneItem[] {
  const s = policy.earning.streak;
  const out: StreakMilestoneItem[] = [];
  for (let i = s.weekly_interval_days; i <= days; i += s.weekly_interval_days) {
    out.push(buildMilestone('weekly', i, policy));
  }
  for (let i = s.monthly_interval_days; i <= days; i += s.monthly_interval_days) {
    out.push(buildMilestone('monthly', i, policy));
  }
  return out.sort((a, b) => a.threshold - b.threshold || a.family.localeCompare(b.family));
}

export function nextMilestoneAfter(
  days: number,
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
): { threshold: number; totalXp: number; families: Array<'weekly' | 'monthly'> } {
  const s = policy.earning.streak;
  const nextW = (Math.floor(days / s.weekly_interval_days) + 1) * s.weekly_interval_days;
  const nextM = (Math.floor(days / s.monthly_interval_days) + 1) * s.monthly_interval_days;
  const threshold = Math.min(nextW, nextM);
  const families: Array<'weekly' | 'monthly'> = [];
  let totalXp = 0;
  if (threshold % s.weekly_interval_days === 0) {
    families.push('weekly');
    totalXp += s.weekly_xp;
  }
  if (threshold % s.monthly_interval_days === 0) {
    families.push('monthly');
    totalXp += s.monthly_xp;
  }
  return { threshold, totalXp, families };
}

export function calculateStreakStats(
  streakDateKeys: string[],
  todayIST: string = getISTDateKey(),
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
) {
  const sortedDates = Array.from(new Set(streakDateKeys)).filter((d) => d <= todayIST).sort();
  const dateSet = new Set(sortedDates);

  let bestStreak = 0;
  let run = 0;
  let prev: string | null = null;

  for (const d of sortedDates) {
    run = prev && diffISTDays(prev, d) === 1 ? run + 1 : 1;
    if (run > bestStreak) bestStreak = run;
    prev = d;
  }

  let currentStreak = 0;
  let cursor = dateSet.has(todayIST) ? todayIST : shiftISTDateKey(todayIST, -1);
  while (dateSet.has(cursor)) {
    currentStreak++;
    cursor = shiftISTDateKey(cursor, -1);
  }

  const windowDays = policy.consistency_score.window_days;
  const windowStart = shiftISTDateKey(todayIST, -(windowDays - 1));
  const recentQualifyingDays = sortedDates.filter((d) => d >= windowStart && d <= todayIST).length;
  const consistencyScore = Math.round((100 * recentQualifyingDays) / windowDays);

  return {
    sortedDates,
    todayComplete: dateSet.has(todayIST),
    currentStreak,
    bestStreak,
    totalQualifyingDays: sortedDates.length,
    recentQualifyingDays,
    consistencyScore,
  };
}

export interface CapCheckItem {
  key: string;
  label: string;
  current: number;
  target: number;
  met: boolean;
  isBoolean?: boolean;
}

export function evaluateChampionCapChecks(
  input: {
    netXp: number;
    distinctActiveDays: number;
    weeklyMocksCompleted: number;
    weeklyMocks80Plus: number;
    completedSubjectsCount: number;
    pendingCheatingViolations: number;
  },
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
): { checks: CapCheckItem[]; eligible: boolean; metCount: number } {
  const c = policy.champion_cap;
  const checks: CapCheckItem[] = [
    {
      key: 'net_xp',
      label: 'Net XP',
      current: input.netXp,
      target: c.min_net_xp,
      met: input.netXp >= c.min_net_xp,
    },
    {
      key: 'active_days',
      label: 'Distinct active days',
      current: input.distinctActiveDays,
      target: c.min_distinct_active_days,
      met: input.distinctActiveDays >= c.min_distinct_active_days,
    },
    {
      key: 'weekly_mocks',
      label: 'Weekly mocks completed',
      current: input.weeklyMocksCompleted,
      target: c.min_weekly_mocks,
      met: input.weeklyMocksCompleted >= c.min_weekly_mocks,
    },
    {
      key: 'weekly_mocks_80',
      label: 'Weekly mocks scoring 80%+',
      current: input.weeklyMocks80Plus,
      target: c.min_weekly_mocks_score_80_plus,
      met: input.weeklyMocks80Plus >= c.min_weekly_mocks_score_80_plus,
    },
    {
      key: 'subjects_completed',
      label: 'Subjects completed',
      current: input.completedSubjectsCount,
      target: c.min_completed_subjects,
      met: input.completedSubjectsCount >= c.min_completed_subjects,
    },
    {
      key: 'cheating_violations',
      label: 'No pending cheating violations',
      current: input.pendingCheatingViolations <= c.max_pending_cheating_violations ? 1 : 0,
      target: 1,
      met: input.pendingCheatingViolations <= c.max_pending_cheating_violations,
      isBoolean: true,
    },
  ];

  return {
    checks,
    eligible: checks.every((item) => item.met),
    metCount: checks.filter((item) => item.met).length,
  };
}

export function canTransitionCapStatus(
  from: CapClaimStatus,
  to: CapClaimStatus,
  policy: RewardPolicy = DEFAULT_REWARD_POLICY
): boolean {
  const allowed = policy.champion_cap.transitions[from] || [];
  return allowed.includes(to);
}

/**
 * Pure wallet replay matching chronological ledger rules:
 * - reward/positive correction adds XP to available and earned
 * - penalty deducts min(available, assessed) from wallet, full assessed reduces netXp
 * - purchase deducts full cost only if affordable
 */
export function replayWalletLedger(
  entries: Array<{ type: string; earnedXp: number; assessedPenaltyXp: number; walletDeltaXp: number }>
) {
  let availableXp = 0;
  let totalEarnedXp = 0;
  let totalAssessedPenaltyXp = 0;
  let totalWalletDeductedPenaltyXp = 0;
  let totalSpentXp = 0;

  for (const entry of entries) {
    if (entry.type === 'reward') {
      totalEarnedXp += entry.earnedXp;
      availableXp += entry.earnedXp;
    } else if (entry.type === 'penalty') {
      const assessed = entry.assessedPenaltyXp;
      totalAssessedPenaltyXp += assessed;
      const deducted = Math.min(availableXp, assessed);
      totalWalletDeductedPenaltyXp += deducted;
      availableXp -= deducted;
    } else if (entry.type === 'purchase') {
      const cost = Math.abs(entry.walletDeltaXp);
      if (availableXp >= cost) {
        availableXp -= cost;
        totalSpentXp += cost;
      }
    } else if (entry.type === 'correction') {
      availableXp = Math.max(0, availableXp + entry.walletDeltaXp);
    }
  }

  return {
    availableXp,
    totalEarnedXp,
    totalAssessedPenaltyXp,
    totalWalletDeductedPenaltyXp,
    totalSpentXp,
    netXp: totalEarnedXp - totalAssessedPenaltyXp,
  };
}
