import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const q = (request.nextUrl.searchParams.get('q') || '').trim().toLowerCase();

    const [userBookmarks, mockTests, books, pyqs, lessons] = await Promise.all([
      prisma.bookmark.findMany({
        where: { userId: session.userId, itemType: { not: 'MCQ' } },
        select: { itemType: true, itemId: true }
      }),
      prisma.mockTest.findMany({
        where: { isActive: true, uploadStatus: 'published' },
        select: { id: true, title: true, testType: true, totalQuestions: true, durationMinutes: true, planType: true },
        take: 30,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.studyResource.findMany({
        where: { isPublished: true },
        select: { id: true, title: true, kind: true, description: true, price: true, details: true },
        take: 30,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.previousYearPaper.findMany({
        where: { isPublished: true },
        select: { id: true, title: true, examId: true, year: true, language: true },
        take: 30,
        orderBy: [{ year: 'desc' }, { createdAt: 'desc' }]
      }),
      prisma.htmlLesson.findMany({
        where: { isPublished: true },
        select: { id: true, title: true, topic: true, description: true },
        take: 30,
        orderBy: { createdAt: 'desc' }
      }),
    ]);

    const savedSet = new Set(
      userBookmarks.map((b) => `${b.itemType}:${b.itemId}`)
    );

    const catalog = [
      ...mockTests.map((t) => ({
        itemType: 'MOCK_TEST' as const,
        itemId: t.id,
        title: t.title,
        subject: t.testType || 'All subjects',
        detail: `${t.totalQuestions} questions · ${t.durationMinutes || 60} min`,
        isBookmarked: savedSet.has(`MOCK_TEST:${t.id}`),
      })),
      ...books.map((r) => {
        const detailsObj = (r.details && typeof r.details === 'object') ? (r.details as Record<string, any>) : {};
        return {
          itemType: 'BOOK' as const,
          itemId: r.id,
          title: r.title,
          subject: String(detailsObj.subject || 'Study Guide'),
          detail: `${r.kind} · ${r.price === 0 ? 'Free' : `₹${r.price}`}`,
          isBookmarked: savedSet.has(`BOOK:${r.id}`),
        };
      }),
      ...pyqs.map((p) => ({
        itemType: 'PYQ' as const,
        itemId: p.id,
        title: p.title,
        subject: p.examId.toUpperCase(),
        detail: `${p.year} · ${p.language.replace('_', ' & ')}`,
        isBookmarked: savedSet.has(`PYQ:${p.id}`),
      })),
      ...lessons.map((l) => ({
        itemType: 'LESSON' as const,
        itemId: l.id,
        title: l.title,
        subject: l.topic,
        detail: l.description || 'Interactive lesson',
        isBookmarked: savedSet.has(`LESSON:${l.id}`),
      })),
    ].filter((item) =>
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.subject.toLowerCase().includes(q) ||
      item.detail.toLowerCase().includes(q)
    );

    return NextResponse.json({ items: catalog }, { status: 200 });
  } catch (error) {
    console.error('[GET /api/bookmarks/library] Error:', error);
    return NextResponse.json({ error: 'Failed to load library' }, { status: 500 });
  }
}
