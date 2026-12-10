import { Prisma, type RewardProduct } from '@prisma/client';

export const NOTE_REWARD_PREFIX = 'xp-note:';
export const SUBJECT_REWARD_PREFIX = 'xp-subject:';
export const FULL_SUBJECT_REWARD_PREFIX = 'xp-full-subject:';

export const MOCK_TEST_REWARD_PREFIX = 'xp-mock-test:';

export const STORE_CATEGORIES = [
  { id: 'all', label: 'All rewards' },
  { id: 'notes', label: 'Notes' },
  { id: 'subjects', label: 'Subjects' },
  { id: 'mock-tests', label: 'Mock tests' },
] as const;

// Validate the linked curriculum for both catalog listings and purchases.
export function publishedNoteRewards(db: Prisma.TransactionClient, productId?: string) {
  return db.$queryRaw<(RewardProduct & { subjectId: string })[]>`
    SELECT p.*, s.id AS "subjectId"
    FROM "RewardProduct" p
    LEFT JOIN "Note" n ON p.slug = ${NOTE_REWARD_PREFIX} || n.id AND n."isActive"
    JOIN "Subject" s ON (s.id = n."subjectId" OR p.slug = ${SUBJECT_REWARD_PREFIX} || s.id)
    JOIN "Exam" e ON e.id = s."examId"
    WHERE p."isActive" AND p.category = 'notes' AND p."costXp" > 0 AND s."isActive" AND e."isActive"
      AND (n.id IS NOT NULL OR EXISTS (
        SELECT 1 FROM "Note" sn WHERE sn."subjectId" = s.id AND sn."isActive"
      ))
      ${productId ? Prisma.sql`AND p.id = ${productId}` : Prisma.empty}
    ORDER BY p."sortOrder", p.title, p.id
    ${productId ? Prisma.sql`FOR SHARE OF p, s, e` : Prisma.empty}
  `;
}

export function publishedMockTestRewards(db: Prisma.TransactionClient, productId?: string) {
  return db.$queryRaw<(RewardProduct & { subjectId: null })[]>`
    SELECT p.*, NULL::text AS "subjectId"
    FROM "RewardProduct" p
    JOIN "MockTest" m ON p.slug = ${MOCK_TEST_REWARD_PREFIX} || m.id
    JOIN "Exam" e ON e.id = m."examId"
    WHERE p."isActive" AND p.category = 'mock-tests' AND p."costXp" > 0
      AND m."isActive" AND NOT m."isComingSoon" AND e."isActive"
      AND LOWER(m."planType") IN ('pro', 'elite')
      AND EXISTS (SELECT 1 FROM "MockTestQuestion" q WHERE q."mockTestId" = m.id)
      ${productId ? Prisma.sql`AND p.id = ${productId}` : Prisma.empty}
    ORDER BY p."sortOrder", p.title, p.id
    ${productId ? Prisma.sql`FOR SHARE OF p, m, e` : Prisma.empty}
  `;
}

export function publishedFullSubjectRewards(db: Prisma.TransactionClient, productId?: string) {
  return db.$queryRaw<(RewardProduct & { subjectId: string })[]>`
    SELECT p.*, s.id AS "subjectId"
    FROM "RewardProduct" p
    JOIN "Subject" s ON p.slug = ${FULL_SUBJECT_REWARD_PREFIX} || s.id
    JOIN "Exam" e ON e.id = s."examId"
    WHERE p."isActive" AND p.category = 'subjects' AND p."costXp" > 0
      AND s."isActive" AND NOT s."isFree" AND NOT s."isComingSoon" AND e."isActive"
      AND EXISTS (
        SELECT 1 FROM "Topic" t
        JOIN "MCQ" q ON q."topicId" = t.id
        WHERE t."subjectId" = s.id AND t."isActive"
      )
      ${productId ? Prisma.sql`AND p.id = ${productId}` : Prisma.empty}
    ORDER BY p."sortOrder", p.title, p.id
    ${productId ? Prisma.sql`FOR SHARE OF p, s, e` : Prisma.empty}
  `;
}
