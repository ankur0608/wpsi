import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminFromRequest } from "@/lib/admin-auth";
import { VALID_TICKET_STATUSES, serializeTicket, type TicketStatus } from "@/lib/help-center";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();

    const existing = await prisma.supportTicket.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    const nextStatus = body.status ? String(body.status).trim() : undefined;
    const reply = body.reply ? String(body.reply).trim() : "";

    if (nextStatus && !VALID_TICKET_STATUSES.includes(nextStatus as TicketStatus)) {
      return NextResponse.json({ error: "Invalid ticket status" }, { status: 400 });
    }

    if (reply.length > 2000) {
      return NextResponse.json({ error: "Reply exceeds 2000 characters" }, { status: 400 });
    }

    if (!nextStatus && !reply) {
      return NextResponse.json({ error: "Provide a status update or reply message" }, { status: 400 });
    }

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: {
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(reply
          ? {
              messages: {
                create: {
                  senderType: "ADMIN",
                  senderName: admin.name || admin.email,
                  message: reply,
                },
              },
            }
          : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true, mobile: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({ data: serializeTicket(updated) }, { status: 200 });
  } catch (error) {
    console.error("Admin ticket PATCH error:", error);
    return NextResponse.json({ error: "Failed to update ticket" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    }

    const { id } = await context.params;
    await prisma.supportTicket.delete({ where: { id } });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Admin ticket DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete ticket" }, { status: 500 });
  }
}
