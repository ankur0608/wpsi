import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminFromRequest } from "@/lib/admin-auth";
import { serializeTicket } from "@/lib/help-center";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
    }

    const statusFilter = (request.nextUrl.searchParams.get("status") || "All").trim();
    const q = (request.nextUrl.searchParams.get("q") || "").trim();

    const where: any = {};
    if (statusFilter && statusFilter !== "All") {
      where.status = statusFilter;
    }
    if (q) {
      where.OR = [
        { ticketCode: { contains: q, mode: "insensitive" } },
        { subject: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
        { guestEmail: { contains: q, mode: "insensitive" } },
        { guestName: { contains: q, mode: "insensitive" } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { user: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [tickets, openCount, inProgressCount, resolvedCount] = await Promise.all([
      prisma.supportTicket.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, mobile: true } },
          messages: { orderBy: { createdAt: "asc" } },
        },
        orderBy: { updatedAt: "desc" },
        take: 100,
      }),
      prisma.supportTicket.count({ where: { status: "Open" } }),
      prisma.supportTicket.count({ where: { status: "In progress" } }),
      prisma.supportTicket.count({ where: { status: "Resolved" } }),
    ]);

    return NextResponse.json(
      {
        data: tickets.map(serializeTicket),
        counts: {
          total: openCount + inProgressCount + resolvedCount,
          open: openCount,
          inProgress: inProgressCount,
          resolved: resolvedCount,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin tickets GET error:", error);
    return NextResponse.json({ error: "Failed to load support tickets" }, { status: 500 });
  }
}
