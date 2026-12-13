import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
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
    <div className="mx-auto max-w-[1440px] space-y-4 p-4 sm:p-6">
      <Link href="/dashboard/lessons" className="inline-flex items-center gap-2 text-sm font-bold text-primary-700 hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> All lessons
      </Link>
      <header>
        <p className="text-xs font-bold text-primary-700">{lesson.topic}</p>
        <h1 className="mt-1 break-words font-display text-2xl font-bold text-dark-900 sm:text-3xl">{lesson.title}</h1>
        {lesson.description && <p className="mt-1 break-words text-sm text-dark-500">{lesson.description}</p>}
      </header>
      <iframe
        title={lesson.title}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        srcDoc={lessonFrameDocument(lesson.html)}
        className="block h-[76dvh] min-h-[400px] w-full rounded-2xl border border-dark-200 bg-white"
      />
    </div>
  );
}
