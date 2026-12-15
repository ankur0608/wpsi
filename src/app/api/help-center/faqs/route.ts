import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDefaultHelpFaqs } from "@/lib/help-center";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDefaultHelpFaqs();
    const faqs = await prisma.helpFaq.findMany({
      where: { isPublished: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        category: true,
        question: true,
        answer: true,
        sortOrder: true,
      },
    });
    return NextResponse.json({ data: faqs }, { status: 200 });
  } catch (error) {
    console.error("Failed to fetch help FAQs:", error);
    return NextResponse.json({ error: "Failed to load help articles" }, { status: 500 });
  }
}
