import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FULL_SUBJECT_REWARD_PREFIX, NOTE_REWARD_PREFIX, SUBJECT_REWARD_PREFIX } from "@/lib/rewards-catalog";

export type DownloadItemType = "Notes" | "Books" | "PDFs" | "Papers" | "Lessons";

export type DownloadCatalogItem = {
  id: string;
  title: string;
  type: DownloadItemType;
  subtitle: string;
  description: string;
  pdfUrl: string | null;
  answerKeyUrl?: string | null;
  previewText?: string | null;
  href?: string | null;
  createdAt: string;
};

const NOTES_PLANS = ["elite", "notespass", "pro_notespass"];

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const [user, payments, entitlements, papers, books, notes, lessons] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        select: { planType: true, hasNotesSubscription: true },
      }),
      prisma.paymentHistory.findMany({
        where: {
          userId: session.userId,
          status: "SUCCESS",
        },
        select: { examId: true, planId: true },
      }),
      prisma.userEntitlement.findMany({
        where: { userId: session.userId },
        select: { product: { select: { slug: true } } },
      }),
      prisma.previousYearPaper.findMany({
        where: { isPublished: true },
        orderBy: [{ year: "desc" }, { title: "asc" }],
        select: {
          id: true,
          examId: true,
          title: true,
          year: true,
          language: true,
          description: true,
          pdfUrl: true,
          answerKeyUrl: true,
          createdAt: true,
        },
      }),
      prisma.studyResource.findMany({
        where: { isPublished: true, kind: "book" },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          description: true,
          price: true,
          details: true,
          createdAt: true,
        },
      }),
      prisma.note.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          title: true,
          pdfUrl: true,
          isFree: true,
          subjectId: true,
          createdAt: true,
          subject: {
            select: { name: true, examId: true },
          },
        },
      }),
      prisma.htmlLesson.findMany({
        where: { isPublished: true },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          topic: true,
          description: true,
          createdAt: true,
        },
      }),
    ]);

    const unlockedSlugs = new Set(entitlements.map((e) => e.product.slug));
    const hasGlobalNotesPlan = Boolean(
      user?.hasNotesSubscription ||
        (user?.planType && NOTES_PLANS.includes(user.planType.toLowerCase()))
    );
    const notesExamIds = new Set(
      payments
        .filter((p) => p.examId && p.planId && NOTES_PLANS.includes(p.planId.toLowerCase()))
        .map((p) => p.examId as string)
    );

    const items: DownloadCatalogItem[] = [];

    for (const paper of papers) {
      items.push({
        id: `pyq-${paper.id}`,
        title: paper.title,
        type: "Papers",
        subtitle: `${paper.year} · ${paper.language}`,
        description:
          paper.description?.trim() ||
          `Official ${paper.year} previous-year question paper (${paper.language}).`,
        pdfUrl: paper.pdfUrl,
        answerKeyUrl: paper.answerKeyUrl,
        href: `/dashboard/pyqs?exam=${encodeURIComponent(paper.examId)}`,
        createdAt: paper.createdAt.toISOString(),
      });
    }

    for (const book of books) {
      const details = (book.details && typeof book.details === "object" && !Array.isArray(book.details)
        ? book.details
        : {}) as Record<string, unknown>;
      const format = typeof details.format === "string" ? details.format : "Book";
      const subject = typeof details.subject === "string" ? details.subject : "Study Material";
      const language = typeof details.language === "string" ? details.language : "";
      const previewUrl = typeof details.previewUrl === "string" && details.previewUrl ? details.previewUrl : null;
      const previewText = typeof details.preview === "string" && details.preview ? details.preview : null;

      items.push({
        id: `book-${book.id}`,
        title: book.title,
        type: format.toUpperCase() === "PDF" ? "PDFs" : "Books",
        subtitle: [subject, language, format].filter(Boolean).join(" · "),
        description: book.description,
        pdfUrl: previewUrl,
        previewText,
        href: "/dashboard/books",
        createdAt: book.createdAt.toISOString(),
      });
    }

    for (const note of notes) {
      const canAccess =
        note.isFree ||
        hasGlobalNotesPlan ||
        notesExamIds.has(note.subject.examId) ||
        unlockedSlugs.has(SUBJECT_REWARD_PREFIX + note.subjectId) ||
        unlockedSlugs.has(FULL_SUBJECT_REWARD_PREFIX + note.subjectId) ||
        unlockedSlugs.has(NOTE_REWARD_PREFIX + note.id);

      if (!canAccess) continue;

      items.push({
        id: `note-${note.id}`,
        title: note.title,
        type: "Notes",
        subtitle: note.subject.name,
        description: `${note.subject.name} study notes PDF.`,
        pdfUrl: note.pdfUrl,
        href: `/notes?subjectId=${encodeURIComponent(note.subjectId)}`,
        createdAt: note.createdAt.toISOString(),
      });
    }

    for (const lesson of lessons) {
      items.push({
        id: `lesson-${lesson.id}`,
        title: lesson.title,
        type: "Lessons",
        subtitle: lesson.topic,
        description: lesson.description || `Interactive lesson on ${lesson.topic}.`,
        pdfUrl: null,
        previewText: `${lesson.title}\nTopic: ${lesson.topic}\n\n${lesson.description || ""}`.trim(),
        href: `/dashboard/lessons/${lesson.id}`,
        createdAt: lesson.createdAt.toISOString(),
      });
    }

    return NextResponse.json({ data: items }, { status: 200 });
  } catch (error) {
    console.error("Error fetching downloads catalog:", error);
    return NextResponse.json({ error: "Failed to fetch downloads" }, { status: 500 });
  }
}
