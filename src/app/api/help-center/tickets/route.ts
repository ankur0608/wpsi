import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { generateUniqueTicketCode, serializeTicket } from "@/lib/help-center";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ authenticated: false, data: [] }, { status: 200 });
    }

    const tickets = await prisma.supportTicket.findMany({
      where: { userId: session.userId },
      include: {
        user: { select: { id: true, name: true, email: true, mobile: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(
      {
        authenticated: true,
        data: tickets.map(serializeTicket),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to fetch user tickets:", error);
    return NextResponse.json({ error: "Failed to load support tickets" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    const body = await request.json();

    const category = String(body.category || "").trim();
    const subject = String(body.subject || "").trim();
    const description = String(body.description || "").trim();
    const attachmentName = body.attachmentName ? String(body.attachmentName).trim().slice(0, 200) : null;
    const guestName = body.guestName ? String(body.guestName).trim().slice(0, 100) : null;
    const guestEmail = body.guestEmail ? String(body.guestEmail).trim().slice(0, 150) : null;

    if (!category || !subject || !description) {
      return NextResponse.json(
        { error: "Category, subject, and description are required" },
        { status: 400 }
      );
    }

    if (subject.length > 120 || description.length > 2000) {
      return NextResponse.json(
        { error: "Subject or description exceeds maximum length" },
        { status: 400 }
      );
    }

    let senderName = guestName || "Student";
    let userId: string | null = null;

    if (session) {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, name: true, email: true },
      });
      if (user) {
        userId = user.id;
        senderName = user.name || user.email || "You";
      }
    } else if (!guestEmail) {
      return NextResponse.json(
        { error: "Please sign in or provide your email address to raise a ticket" },
        { status: 400 }
      );
    }

    const ticketCode = await generateUniqueTicketCode();
    const messageText = attachmentName
      ? `${description}\n\n(Attachment: ${attachmentName})`
      : description;

    const created = await prisma.supportTicket.create({
      data: {
        ticketCode,
        userId,
        guestName: userId ? null : senderName,
        guestEmail: userId ? null : guestEmail,
        category,
        subject,
        status: "Open",
        attachmentName,
        messages: {
          create: {
            senderType: "USER",
            senderName,
            message: messageText,
          },
        },
      },
      include: {
        user: { select: { id: true, name: true, email: true, mobile: true } },
        messages: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({ data: serializeTicket(created) }, { status: 201 });
  } catch (error) {
    console.error("Failed to create support ticket:", error);
    return NextResponse.json({ error: "Failed to create support ticket" }, { status: 500 });
  }
}
