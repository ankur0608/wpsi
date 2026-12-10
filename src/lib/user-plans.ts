import { prisma } from '@/lib/prisma';

export async function computeUserPlans<T extends { id: string; planType: string; examId: string | null }>(user: T) {
  const payments = await prisma.paymentHistory.findMany({
    where: { userId: user.id, status: 'SUCCESS' },
    select: { examId: true, planId: true }
  });

  const planHierarchy: Record<string, number> = { 'elite': 3, 'pro_notespass': 2, 'pro': 1, 'notespass': 0, 'free': -1 };
  const examPlans: Record<string, string> = {};

  // Legacy or globally assigned plan
  const legacyPlan = user.planType && user.planType !== 'free' ? user.planType.toLowerCase() : 'free';
  const legacyPlanRank = planHierarchy[legacyPlan] ?? -1;

  for (const payment of payments) {
    if (!payment.examId) continue;
    const pid = payment.planId.toLowerCase();
    const currentBest = examPlans[payment.examId] || 'free';
    if ((planHierarchy[pid] ?? -1) > (planHierarchy[currentBest] ?? -1)) {
      examPlans[payment.examId] = pid;
    }
  }

  let activePlanType = legacyPlan;

  if (user.examId) {
    const examSpecificPlan = examPlans[user.examId] || 'free';
    const examSpecificRank = planHierarchy[examSpecificPlan] ?? -1;
    // The active plan is the best of their legacy global plan or exam-specific plan
    activePlanType = examSpecificRank > legacyPlanRank ? examSpecificPlan : legacyPlan;
  }

  return {
    ...user,
    planType: activePlanType,
    examPlans: examPlans
  };
}
