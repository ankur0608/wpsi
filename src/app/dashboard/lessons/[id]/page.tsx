import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LessonViewer from "./LessonViewer";
import { isLessonId, lessonFrameDocument } from "@/lib/lesson-frame";
import { prisma } from "@/lib/prisma";
import { requireStudyResourceLogin } from "@/lib/study-resource-auth";

export const metadata: Metadata = { title: "Interactive Lesson" };

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStudyResourceLogin();
  const { id } = await params;
  if (!isLessonId(id)) notFound();
  const lesson = await prisma.htmlLesson.findUnique({
    where: { id, isPublished: true },
    select: { title: true, topic: true, description: true, html: true },
  });
  if (!lesson) notFound();

  return (
    <LessonViewer key={id} title={lesson.title} documentHtml={lessonFrameDocument(lesson.html)}>
      <header>
        <p className="text-xs font-bold text-primary-700">{lesson.topic}</p>
        <h1 className="mt-1 break-words font-display text-2xl font-bold text-dark-900 sm:text-3xl">{lesson.title}</h1>
        {lesson.description && <p className="mt-1 break-words text-sm text-dark-500">{lesson.description}</p>}
      </header>
    </LessonViewer>
  );
}
