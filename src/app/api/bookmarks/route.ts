import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSessionFromRequest } from '@/lib/auth';

const VALID_ITEM_TYPES = new Set(['MCQ', 'MOCK_TEST', 'BOOK', 'PYQ', 'LESSON', 'NOTE']);

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);

    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const includeResources = request.nextUrl.searchParams.get('includeResources') === 'true';

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { examId: true }
    });

    // Legacy / practice-page mode: return only MCQ bookmarks in `{ data }`
    if (!includeResources) {
      const bookmarks = await prisma.bookmark.findMany({
        where: {
          userId: session.userId,
          mcqId: { not: null },
          ...(user?.examId ? {
            mcq: {
              topic: {
                subject: {
                  examId: user.examId
                }
              }
            }
          } : {})
        },
        include: {
          mcq: {
            include: {
              topic: {
                select: {
                  name: true,
                  subject: {
                    select: {
                      name: true,
                      part: true,
                    }
                  }
                }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      const validBookmarks = bookmarks.filter((b) => b.mcq !== null);
      const ids = validBookmarks.map((b) => b.mcq!.id);
      const translationIds = validBookmarks.map((b) => b.mcq!.translationId).filter(Boolean) as string[];

      let translations: any[] = [];
      if (ids.length > 0 || translationIds.length > 0) {
        translations = await prisma.mCQ.findMany({
          where: {
            OR: [
              ...(translationIds.length > 0 ? [{ id: { in: translationIds } }] : []),
              ...(ids.length > 0 ? [{ translationId: { in: ids } }] : []),
              ...(translationIds.length > 0 ? [{ translationId: { in: translationIds } }] : [])
            ],
            id: { notIn: ids }
          }
        });
      }

      const data = validBookmarks.map((b) => {
        const m = b.mcq!;
        const mcqTranslations = translations.filter((t) =>
          (m.translationId && t.id === m.translationId) ||
          (t.translationId === m.id) ||
          (m.translationId && t.translationId === m.translationId)
        );
        return {
          ...b,
          mcq: {
            ...m,
            translations: mcqTranslations
          }
        };
      });

      return NextResponse.json({ data }, { status: 200 });
    }

    // Full Bookmarks Library mode
    const [allBookmarks, collections] = await Promise.all([
      prisma.bookmark.findMany({
        where: {
          userId: session.userId,
          OR: [
            { itemType: { not: 'MCQ' } },
            ...(user?.examId
              ? [{
                  mcq: {
                    topic: {
                      subject: {
                        examId: user.examId
                      }
                    }
                  }
                }]
              : [{ mcqId: { not: null } }])
          ]
        },
        include: {
          collection: {
            select: { id: true, name: true, color: true }
          },
          mcq: {
            include: {
              topic: {
                select: {
                  name: true,
                  subject: {
                    select: {
                      name: true,
                      part: true,
                    }
                  }
                }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.bookmarkCollection.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: 'asc' }
      })
    ]);

    // Gather IDs for non-MCQ items
    const mockTestIds = allBookmarks.filter((b) => b.itemType === 'MOCK_TEST' && b.itemId).map((b) => b.itemId!);
    const bookIds = allBookmarks.filter((b) => b.itemType === 'BOOK' && b.itemId).map((b) => b.itemId!);
    const pyqIds = allBookmarks.filter((b) => b.itemType === 'PYQ' && b.itemId).map((b) => b.itemId!);
    const lessonIds = allBookmarks.filter((b) => b.itemType === 'LESSON' && b.itemId).map((b) => b.itemId!);
    const noteIds = allBookmarks.filter((b) => b.itemType === 'NOTE' && b.itemId).map((b) => b.itemId!);

    const mcqBookmarks = allBookmarks.filter((b) => b.itemType === 'MCQ' && b.mcq);
    const mcqIds = mcqBookmarks.map((b) => b.mcq!.id);
    const translationIds = mcqBookmarks.map((b) => b.mcq!.translationId).filter(Boolean) as string[];

    const [translations, mockTests, books, pyqs, lessons, notes] = await Promise.all([
      mcqIds.length > 0 || translationIds.length > 0
        ? prisma.mCQ.findMany({
            where: {
              OR: [
                ...(translationIds.length > 0 ? [{ id: { in: translationIds } }] : []),
                ...(mcqIds.length > 0 ? [{ translationId: { in: mcqIds } }] : []),
                ...(translationIds.length > 0 ? [{ translationId: { in: translationIds } }] : [])
              ],
              id: { notIn: mcqIds }
            }
          })
        : Promise.resolve([]),
      mockTestIds.length > 0
        ? prisma.mockTest.findMany({
            where: { id: { in: mockTestIds } },
            select: { id: true, title: true, description: true, durationMinutes: true, totalQuestions: true, testType: true, planType: true }
          })
        : Promise.resolve([]),
      bookIds.length > 0
        ? prisma.studyResource.findMany({
            where: { id: { in: bookIds } },
            select: { id: true, title: true, kind: true, description: true, price: true, details: true }
          })
        : Promise.resolve([]),
      pyqIds.length > 0
        ? prisma.previousYearPaper.findMany({
            where: { id: { in: pyqIds } },
            select: { id: true, title: true, examId: true, year: true, language: true, pdfUrl: true }
          })
        : Promise.resolve([]),
      lessonIds.length > 0
        ? prisma.htmlLesson.findMany({
            where: { id: { in: lessonIds } },
            select: { id: true, title: true, topic: true, description: true }
          })
        : Promise.resolve([]),
      noteIds.length > 0
        ? prisma.note.findMany({
            where: { id: { in: noteIds } },
            select: { id: true, title: true, subject: { select: { name: true } } }
          })
        : Promise.resolve([]),
    ]);

    const mockTestMap = new Map(mockTests.map((t) => [t.id, t]));
    const bookMap = new Map(books.map((r) => [r.id, r]));
    const pyqMap = new Map(pyqs.map((p) => [p.id, p]));
    const lessonMap = new Map(lessons.map((l) => [l.id, l]));
    const noteMap = new Map(notes.map((n) => [n.id, n]));

    const items = allBookmarks
      .map((b) => {
        if (b.itemType === 'MCQ' && b.mcq) {
          const m = b.mcq;
          const mcqTranslations = translations.filter((t) =>
            (m.translationId && t.id === m.translationId) ||
            (t.translationId === m.id) ||
            (m.translationId && t.translationId === m.translationId)
          );
          return {
            id: b.id,
            itemType: 'MCQ' as const,
            itemId: m.id,
            mcqId: m.id,
            collectionId: b.collectionId,
            collection: b.collection,
            createdAt: b.createdAt,
            title: m.question,
            subject: m.topic.subject.name,
            part: m.topic.subject.part,
            topic: m.topic.name,
            detail: `${m.topic.name} · ${m.difficulty || 'Medium'}`,
            difficulty: m.difficulty || 'Medium',
            provider: 'McqPrepZone',
            href: null,
            mcq: {
              ...m,
              translations: mcqTranslations
            }
          };
        }

        if (b.itemType === 'MOCK_TEST' && b.itemId) {
          const t = mockTestMap.get(b.itemId);
          if (!t) return null;
          return {
            id: b.id,
            itemType: 'MOCK_TEST' as const,
            itemId: t.id,
            mcqId: null,
            collectionId: b.collectionId,
            collection: b.collection,
            createdAt: b.createdAt,
            title: t.title,
            subject: t.testType || 'All subjects',
            part: null,
            topic: t.planType === 'free' ? 'Free Mock' : 'Pro Mock',
            detail: `${t.totalQuestions} questions · ${t.durationMinutes || 60} min`,
            difficulty: null,
            provider: 'McqPrepZone',
            href: '/test',
            mcq: null
          };
        }

        if (b.itemType === 'BOOK' && b.itemId) {
          const r = bookMap.get(b.itemId);
          if (!r) return null;
          const detailsObj = (r.details && typeof r.details === 'object') ? (r.details as Record<string, any>) : {};
          return {
            id: b.id,
            itemType: 'BOOK' as const,
            itemId: r.id,
            mcqId: null,
            collectionId: b.collectionId,
            collection: b.collection,
            createdAt: b.createdAt,
            title: r.title,
            subject: String(detailsObj.subject || 'Study Guide'),
            part: null,
            topic: r.kind,
            detail: r.description || `${r.kind} · ${r.price === 0 ? 'Free' : `₹${r.price}`}`,
            difficulty: null,
            provider: String(detailsObj.author || 'McqPrepZone'),
            href: '/dashboard/books',
            mcq: null
          };
        }

        if (b.itemType === 'PYQ' && b.itemId) {
          const p = pyqMap.get(b.itemId);
          if (!p) return null;
          return {
            id: b.id,
            itemType: 'PYQ' as const,
            itemId: p.id,
            mcqId: null,
            collectionId: b.collectionId,
            collection: b.collection,
            createdAt: b.createdAt,
            title: p.title,
            subject: p.examId.toUpperCase(),
            part: null,
            topic: String(p.year),
            detail: `${p.year} · ${p.language.replace('_', ' & ')}`,
            difficulty: null,
            provider: 'Official Paper',
            href: `/dashboard/pyqs?exam=${encodeURIComponent(p.examId)}`,
            externalUrl: p.pdfUrl,
            mcq: null
          };
        }

        if (b.itemType === 'LESSON' && b.itemId) {
          const l = lessonMap.get(b.itemId);
          if (!l) return null;
          return {
            id: b.id,
            itemType: 'LESSON' as const,
            itemId: l.id,
            mcqId: null,
            collectionId: b.collectionId,
            collection: b.collection,
            createdAt: b.createdAt,
            title: l.title,
            subject: l.topic,
            part: null,
            topic: l.topic,
            detail: l.description || 'Interactive HTML Lesson',
            difficulty: null,
            provider: 'McqPrepZone',
            href: `/dashboard/lessons/${l.id}`,
            mcq: null
          };
        }

        if (b.itemType === 'NOTE' && b.itemId) {
          const n = noteMap.get(b.itemId);
          if (!n) return null;
          return {
            id: b.id,
            itemType: 'NOTE' as const,
            itemId: n.id,
            mcqId: null,
            collectionId: b.collectionId,
            collection: b.collection,
            createdAt: b.createdAt,
            title: n.title,
            subject: n.subject?.name || 'Notes',
            part: null,
            topic: 'Revision Note',
            detail: 'Study Notes',
            difficulty: null,
            provider: 'McqPrepZone',
            href: `/notes/view?id=${n.id}`,
            mcq: null
          };
        }

        return null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const counts = {
      ALL: items.length,
      MCQ: items.filter((i) => i.itemType === 'MCQ').length,
      MOCK_TEST: items.filter((i) => i.itemType === 'MOCK_TEST').length,
      BOOK: items.filter((i) => i.itemType === 'BOOK').length,
      PYQ: items.filter((i) => i.itemType === 'PYQ').length,
      LESSON: items.filter((i) => i.itemType === 'LESSON').length,
      NOTE: items.filter((i) => i.itemType === 'NOTE').length,
      uncategorized: items.filter((i) => !i.collectionId).length,
    };

    const collectionsWithCounts = collections.map((c) => ({
      ...c,
      count: items.filter((i) => i.collectionId === c.id).length,
    }));

    return NextResponse.json(
      {
        data: items.filter((i) => i.itemType === 'MCQ'),
        items,
        collections: collectionsWithCounts,
        counts,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error fetching bookmarks:', error);
    return NextResponse.json(
      { error: 'Failed to fetch bookmarks' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);

    if (!session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const rawItemType = typeof body.itemType === 'string' ? body.itemType.toUpperCase() : (body.mcqId ? 'MCQ' : '');
    const mcqId = typeof body.mcqId === 'string' ? body.mcqId : (rawItemType === 'MCQ' && typeof body.itemId === 'string' ? body.itemId : null);
    const itemId = typeof body.itemId === 'string' ? body.itemId : mcqId;
    const collectionId = typeof body.collectionId === 'string' && body.collectionId.trim() ? body.collectionId.trim() : null;

    if (!rawItemType || !VALID_ITEM_TYPES.has(rawItemType) || !itemId) {
      return NextResponse.json(
        { error: 'Valid itemType and itemId (or mcqId) are required' },
        { status: 400 }
      );
    }

    if (collectionId) {
      const col = await prisma.bookmarkCollection.findFirst({
        where: { id: collectionId, userId: session.userId },
        select: { id: true }
      });
      if (!col) {
        return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
      }
    }

    if (rawItemType === 'MCQ' && mcqId) {
      const existingBookmark = await prisma.bookmark.findUnique({
        where: {
          userId_mcqId: {
            userId: session.userId,
            mcqId,
          }
        }
      });

      if (existingBookmark) {
        await prisma.bookmark.delete({ where: { id: existingBookmark.id } });
        return NextResponse.json({ bookmarked: false }, { status: 200 });
      }

      const created = await prisma.bookmark.create({
        data: {
          userId: session.userId,
          itemType: 'MCQ',
          itemId: mcqId,
          mcqId,
          collectionId,
        }
      });
      return NextResponse.json({ bookmarked: true, id: created.id }, { status: 201 });
    }

    const existingResourceBookmark = await prisma.bookmark.findUnique({
      where: {
        userId_itemType_itemId: {
          userId: session.userId,
          itemType: rawItemType,
          itemId,
        }
      }
    });

    if (existingResourceBookmark) {
      await prisma.bookmark.delete({ where: { id: existingResourceBookmark.id } });
      return NextResponse.json({ bookmarked: false }, { status: 200 });
    }

    const created = await prisma.bookmark.create({
      data: {
        userId: session.userId,
        itemType: rawItemType,
        itemId,
        mcqId: null,
        collectionId,
      }
    });
    return NextResponse.json({ bookmarked: true, id: created.id }, { status: 201 });
  } catch (error) {
    console.error('[POST /api/bookmarks] Error toggling bookmark:', error);
    return NextResponse.json(
      { error: 'Failed to toggle bookmark' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { action, bookmarkIds, collectionId } = body as {
      action?: string;
      bookmarkIds?: string[];
      collectionId?: string | null;
    };

    if (!Array.isArray(bookmarkIds) || bookmarkIds.length === 0) {
      return NextResponse.json({ error: 'bookmarkIds array is required' }, { status: 400 });
    }

    if (action === 'move') {
      const targetCollectionId = typeof collectionId === 'string' && collectionId.trim() ? collectionId.trim() : null;
      if (targetCollectionId) {
        const col = await prisma.bookmarkCollection.findFirst({
          where: { id: targetCollectionId, userId: session.userId },
          select: { id: true }
        });
        if (!col) {
          return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
        }
      }

      const result = await prisma.bookmark.updateMany({
        where: {
          id: { in: bookmarkIds },
          userId: session.userId,
        },
        data: { collectionId: targetCollectionId },
      });

      return NextResponse.json({ updated: result.count }, { status: 200 });
    }

    if (action === 'remove') {
      const result = await prisma.bookmark.deleteMany({
        where: {
          id: { in: bookmarkIds },
          userId: session.userId,
        },
      });

      return NextResponse.json({ removed: result.count }, { status: 200 });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (error) {
    console.error('[PATCH /api/bookmarks] Error updating bookmarks:', error);
    return NextResponse.json(
      { error: 'Failed to update bookmarks' },
      { status: 500 }
    );
  }
}
