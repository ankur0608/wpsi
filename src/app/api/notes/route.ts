import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FULL_SUBJECT_REWARD_PREFIX, NOTE_REWARD_PREFIX, SUBJECT_REWARD_PREFIX } from "@/lib/rewards-catalog";

const notesPlans = ["elite", "notespass", "pro_notespass"];

export async function GET(request: NextRequest) {
  try {
    const subjectId = request.nextUrl.searchParams.get("subjectId");
    if (!subjectId) {
      return NextResponse.json({ error: "Missing subjectId" }, { status: 400 });
    }

    const [subject, session] = await Promise.all([
      prisma.subject.findUnique({
        where: { id: subjectId },
        select: {
          examId: true,
          notes: {
            where: { isActive: true },
            orderBy: { sortOrder: "asc" },
            select: { id: true, title: true, pdfUrl: true, subjectId: true, sortOrder: true, isFree: true },
          },
        },
      }),
      getSessionFromRequest(request),
    ]);
    if (!subject) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }

    const subjectSlug = SUBJECT_REWARD_PREFIX + subjectId;
    const fullSubjectSlug = FULL_SUBJECT_REWARD_PREFIX + subjectId;
    let canReadSubject = false;
    let purchasedSlugs = new Set<string>();
    if (session) {
      const [user, payment, entitlements] = await Promise.all([
        prisma.user.findUnique({
          where: { id: session.userId },
          select: { planType: true, hasNotesSubscription: true },
        }),
        prisma.paymentHistory.findFirst({
          where: {
            userId: session.userId,
            examId: subject.examId,
            status: "SUCCESS",
            OR: notesPlans.map((planId) => ({ planId: { equals: planId, mode: "insensitive" } })),
          },
          select: { id: true },
        }),
        prisma.userEntitlement.findMany({
          where: {
            userId: session.userId,
            product: { slug: { in: [subjectSlug, fullSubjectSlug, ...subject.notes.map((note) => NOTE_REWARD_PREFIX + note.id)] } },
          },
          select: { product: { select: { slug: true } } },
        }),
      ]);
      purchasedSlugs = new Set(entitlements.map(({ product }) => product.slug));
      canReadSubject = Boolean(
        payment || user?.hasNotesSubscription ||
        notesPlans.includes(user?.planType.toLowerCase() ?? "") ||
        purchasedSlugs.has(subjectSlug) || purchasedSlugs.has(fullSubjectSlug),
      );
    }

    const data = subject.notes.map(({ pdfUrl, ...note }) => ({
      ...note,
      pdfUrl: note.isFree || canReadSubject || purchasedSlugs.has(NOTE_REWARD_PREFIX + note.id) ? pdfUrl : null,
    }));
    return NextResponse.json({ data }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error fetching notes:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
