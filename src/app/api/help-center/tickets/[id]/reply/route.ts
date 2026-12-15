import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { serializeTicket } from "@/lib/help-center";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();
    const message = String(body.message || "").trim();

    if (!message || message.length > 1000) {
      return NextResponse.json(
        { error: "Reply message is required and must be under 1000 characters" },
        { status: 400 }
      );
    }

    const existing = await prisma.supportTicket.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!existing || existing.userId !== session.userId) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    const senderName = existing.user?.name || existing.user?.email || "You";

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: {
        updatedAt: new Date(),
        messages: {
          create: {
            senderType: "USER",
            senderName,
            message,
          },
        },
      },
      include: {
        user: { select: { id: true, name: true, email: true, mobile: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({ data: serializeTicket(updated) }, { status: 200 });
  } catch (error) {
    console.error("Failed to post ticket reply:", error);
    return NextResponse.json({ error: "Failed to save reply" }, { status: 500 });
  }
}
