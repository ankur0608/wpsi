import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { FULL_SUBJECT_REWARD_PREFIX } from '@/lib/rewards-catalog';
import { computeUserPlans } from '@/lib/user-plans';

const fullSubjectProduct = {
  category: 'subjects',
  slug: { startsWith: FULL_SUBJECT_REWARD_PREFIX },
} satisfies Prisma.RewardProductWhereInput;

export async function getOwnedFullSubjectIds(userId: string) {
  const entitlements = await prisma.userEntitlement.findMany({
    where: { userId, product: fullSubjectProduct },
    select: { product: { select: { slug: true } } },
  });
  return entitlements.map(({ product }) => product.slug.slice(FULL_SUBJECT_REWARD_PREFIX.length));
}

export async function getAvailablePracticeTopics(userId?: string): Promise<Prisma.TopicWhereInput> {
  const offers = await prisma.rewardProduct.findMany({
    where: {
      ...fullSubjectProduct,
      isActive: true,
      costXp: { gt: 0 },
      ...(userId ? { entitlements: { none: { userId } } } : {}),
    },
    select: { slug: true },
  });
  if (offers.length === 0) return {};

  if (userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, planType: true, examId: true },
    });
    if (user && (await computeUserPlans(user)).planType !== 'free') return {};
  }

  const subjects = await prisma.subject.findMany({
    where: {
      id: { in: offers.map(({ slug }) => slug.slice(FULL_SUBJECT_REWARD_PREFIX.length)) },
      isActive: true,
      isComingSoon: false,
      isFree: false,
      exam: { isActive: true },
    },
    select: {
      id: true,
      topics: {
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        take: 1,
        select: { id: true },
      },
    },
  });
  if (subjects.length === 0) return {};

  return {
    OR: [
      { subjectId: { notIn: subjects.map(({ id }) => id) } },
      { id: { in: subjects.flatMap(({ topics }) => topics.map(({ id }) => id)) } },
    ],
  };
}
