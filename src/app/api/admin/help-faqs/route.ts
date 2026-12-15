import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminFromRequest } from "@/lib/admin-auth";
import { ensureDefaultHelpFaqs } from "@/lib/help-center";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    }

    await ensureDefaultHelpFaqs();
    const faqs = await prisma.helpFaq.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return NextResponse.json({ data: faqs }, { status: 200 });
  } catch (error) {
    console.error("Admin help FAQs GET error:", error);
    return NextResponse.json({ error: "Failed to load FAQs" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    }

    const body = await request.json();
    const category = String(body.category || "").trim();
    const question = String(body.question || "").trim();
    const answer = String(body.answer || "").trim();
    const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 0;
    const isPublished = body.isPublished !== false;

    if (!category || !question || !answer) {
      return NextResponse.json(
        { error: "Category, question, and answer are required" },
        { status: 400 }
      );
    }

    const created = await prisma.helpFaq.create({
      data: {
        category,
        question,
        answer,
        sortOrder,
        isPublished,
      },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("Admin help FAQs POST error:", error);
    return NextResponse.json({ error: "Failed to create FAQ" }, { status: 500 });
  }
}
