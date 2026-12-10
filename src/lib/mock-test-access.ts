import type { MockTest } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { computeUserPlans } from '@/lib/user-plans';
import { MOCK_TEST_REWARD_PREFIX } from '@/lib/rewards-catalog';

export async function getMockTestGrants(userId?: string) {
  if (!userId) return { planType: 'free', ownedSlugs: new Set<string>() };

  const [user, entitlements] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, planType: true, examId: true } })
      .then((user) => user ? computeUserPlans(user) : null),
    prisma.userEntitlement.findMany({
      where: {
        userId,
        product: { category: 'mock-tests', slug: { startsWith: MOCK_TEST_REWARD_PREFIX } },
      },
      select: { product: { select: { slug: true } } },
    }),
  ]);
  return {
    planType: user?.planType.toLowerCase() || 'free',
    ownedSlugs: new Set(entitlements.map(({ product }) => product.slug)),
  };
}

export function canStartMockTest(
  test: Pick<MockTest, 'id' | 'isActive' | 'isComingSoon' | 'planType'>,
  grants: Awaited<ReturnType<typeof getMockTestGrants>>,
) {
  if (!test.isActive || test.isComingSoon) return false;
  const testPlan = test.planType.toLowerCase();
  return testPlan === 'free' ||
    grants.ownedSlugs.has(MOCK_TEST_REWARD_PREFIX + test.id) ||
    grants.planType.includes('elite') ||
    (grants.planType.includes('pro') && testPlan !== 'elite');
}
