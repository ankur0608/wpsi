import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Layers } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireStudyResourceLogin } from "@/lib/study-resource-auth";
import { StandaloneBookmarkButton } from "@/components/bookmarks/BookmarkButton";

export const metadata: Metadata = { title: "Interactive Lessons" };

export default async function LessonsPage() {
  await requireStudyResourceLogin();
  const lessons = await prisma.htmlLesson.findMany({
    where: { isPublished: true },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: { id: true, title: true, topic: true, description: true },
  }).catch((error: unknown) => {
    console.error("Could not load interactive lessons", error);
    return null;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex items-center gap-4 rounded-2xl border border-dark-100 bg-white p-5 sm:p-6">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700">
          <Layers size={23} aria-hidden="true" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-bold text-dark-900 sm:text-3xl">Interactive lessons</h1>
          <p className="mt-1 text-sm text-dark-500">Explore topics with interactive explanations and activities.</p>
        </div>
      </div>
      {lessons?.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {lessons.map(lesson => (
            <li key={lesson.id} className="min-w-0">
              <Link href={`/dashboard/lessons/${lesson.id}`} className="group flex h-full flex-col gap-3 rounded-2xl border border-dark-100 bg-white p-5 shadow-sm transition-colors hover:border-primary-300">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-primary-700">{lesson.topic}</p>
                    <StandaloneBookmarkButton itemType="LESSON" itemId={lesson.id} label={lesson.title} />
                  </div>
                  <h2 className="mt-1 break-words font-display text-lg font-bold text-dark-900">{lesson.title}</h2>
                  {lesson.description && <p className="mt-2 break-words text-sm text-dark-500">{lesson.description}</p>}
                </div>
                <span className="mt-auto inline-flex items-center gap-2 text-sm font-bold text-primary-700">Open lesson <ArrowRight size={15} aria-hidden="true" /></span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-center gap-2 rounded-2xl border border-dark-100 bg-white px-5 py-12 text-center">
          <span className="mb-2 grid size-12 place-items-center rounded-xl bg-primary-50 text-primary-700"><BookOpen size={22} aria-hidden="true" /></span>
          <h2 className="font-display text-lg font-bold text-dark-900">{lessons ? "No lessons published yet" : "Lessons could not be loaded"}</h2>
          <p className="text-sm text-dark-500">{lessons ? "New lessons will appear here as they’re published." : "Refresh the page to try again."}</p>
        </div>
      )}
    </div>
  );
}
