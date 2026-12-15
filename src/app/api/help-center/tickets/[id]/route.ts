import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { serializeTicket } from "@/lib/help-center";

export const dynamic = "force-dynamic";

export async function PATCH(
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
    const action = String(body.action || "");

    const existing = await prisma.supportTicket.findUnique({
      where: { id },
      select: { id: true, userId: true, status: true },
    });

    if (!existing || existing.userId !== session.userId) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    if (action !== "reopen") {
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
    }

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: { status: "Open" },
      include: {
        user: { select: { id: true, name: true, email: true, mobile: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({ data: serializeTicket(updated) }, { status: 200 });
  } catch (error) {
    console.error("Failed to update user ticket:", error);
    return NextResponse.json({ error: "Failed to update ticket" }, { status: 500 });
  }
}
