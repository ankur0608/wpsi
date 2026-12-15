import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type SearchCatalogItem = {
  id: string;
  category:
    | "Exams"
    | "Subjects"
    | "Topics"
    | "Notes"
    | "Books"
    | "PYQs"
    | "Mock Tests"
    | "Lessons";
  title: string;
  description: string;
  tier: "Free" | "Premium";
  icon: "graduation-cap" | "target" | "shield" | "book" | "file" | "calendar";
  href: string;
};

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const [exams, subjects, topics, notes, books, papers, mockTests, lessons] =
      await Promise.all([
        prisma.exam.findMany({
          where: { isActive: true },
          orderBy: { name: "asc" },
          select: { id: true, name: true, description: true, isComingSoon: true },
        }),
        prisma.subject.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: {
            id: true,
            name: true,
            part: true,
            isFree: true,
            exam: { select: { name: true } },
          },
        }),
        prisma.topic.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: {
            id: true,
            name: true,
            subtopics: true,
            subjectId: true,
            subject: { select: { name: true, isFree: true } },
          },
        }),
        prisma.note.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
          select: {
            id: true,
            title: true,
            isFree: true,
            subjectId: true,
            subject: { select: { name: true } },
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
          },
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
          },
        }),
        prisma.mockTest.findMany({
          where: { isActive: true, totalQuestions: { gt: 0 } },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            description: true,
            totalQuestions: true,
            durationMinutes: true,
            planType: true,
            testType: true,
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
          },
        }),
      ]);

    const items: SearchCatalogItem[] = [];

    for (const exam of exams) {
      items.push({
        id: `exam-${exam.id}`,
        category: "Exams",
        title: exam.name,
        description:
          exam.description?.trim() ||
          (exam.isComingSoon ? "Coming soon exam track" : "Exam preparation track"),
        tier: "Free",
        icon: "graduation-cap",
        href: "/exam",
      });
    }

    for (const subject of subjects) {
      items.push({
        id: `subject-${subject.id}`,
        category: "Subjects",
        title: subject.name,
        description: `${subject.exam.name} · Part ${subject.part}`,
        tier: subject.isFree ? "Free" : "Premium",
        icon: "book",
        href: "/subjects",
      });
    }

    for (const topic of topics) {
      items.push({
        id: `topic-${topic.id}`,
        category: "Topics",
        title: topic.name,
        description: `${topic.subject.name}${topic.subtopics ? ` · ${topic.subtopics}` : ""}`,
        tier: topic.subject.isFree ? "Free" : "Premium",
        icon: "file",
        href: `/topics?subjectId=${encodeURIComponent(topic.subjectId)}`,
      });
    }

    for (const note of notes) {
      items.push({
        id: `note-${note.id}`,
        category: "Notes",
        title: note.title,
        description: `${note.subject.name} · Revision notes PDF`,
        tier: note.isFree ? "Free" : "Premium",
        icon: "file",
        href: `/notes?subjectId=${encodeURIComponent(note.subjectId)}`,
      });
    }

    for (const book of books) {
      const details = (
        book.details && typeof book.details === "object" && !Array.isArray(book.details)
          ? book.details
          : {}
      ) as Record<string, unknown>;
      const subject = typeof details.subject === "string" ? details.subject : "Study Guide";
      const language = typeof details.language === "string" ? details.language : "";
      const format = typeof details.format === "string" ? details.format : "";

      items.push({
        id: `book-${book.id}`,
        category: "Books",
        title: book.title,
        description:
          [subject, language, format].filter(Boolean).join(" · ") || book.description,
        tier: book.price === 0 ? "Free" : "Premium",
        icon: "book",
        href: "/dashboard/books",
      });
    }

    for (const paper of papers) {
      items.push({
        id: `pyq-${paper.id}`,
        category: "PYQs",
        title: paper.title,
        description:
          paper.description?.trim() ||
          `${paper.year} · ${paper.language} previous-year paper`,
        tier: "Free",
        icon: "file",
        href: `/dashboard/pyqs?exam=${encodeURIComponent(paper.examId)}`,
      });
    }

    for (const mock of mockTests) {
      items.push({
        id: `mock-${mock.id}`,
        category: "Mock Tests",
        title: mock.title,
        description:
          mock.description?.trim() ||
          `${mock.totalQuestions} questions · ${mock.durationMinutes ?? 60} mins · ${mock.testType}`,
        tier: mock.planType.toLowerCase() === "free" ? "Free" : "Premium",
        icon: "target",
        href: "/test",
      });
    }

    for (const lesson of lessons) {
      items.push({
        id: `lesson-${lesson.id}`,
        category: "Lessons",
        title: lesson.title,
        description:
          lesson.description?.trim() || `${lesson.topic} · Interactive lesson`,
        tier: "Free",
        icon: "calendar",
        href: `/dashboard/lessons/${lesson.id}`,
      });
    }

    return NextResponse.json({ data: items }, { status: 200 });
  } catch (error) {
    console.error("Error fetching global search catalog:", error);
    return NextResponse.json({ error: "Failed to load search catalog" }, { status: 500 });
  }
}
