import { prisma } from "@/lib/prisma";

export const VALID_TICKET_STATUSES = ["Open", "In progress", "Resolved"] as const;
export type TicketStatus = (typeof VALID_TICKET_STATUSES)[number];

export const DEFAULT_HELP_FAQS: Array<{
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
}> = [
  {
    category: "Account",
    question: "How do I change my target exam?",
    answer:
      "Open Exam, choose a target exam and confirm the change. Your earlier exam progress should stay available.",
    sortOrder: 1,
  },
  {
    category: "Account",
    question: "I cannot sign in. What should I do?",
    answer:
      "Check your email or mobile number, try the password reset flow, and ensure your connection is working. Never share an OTP.",
    sortOrder: 2,
  },
  {
    category: "Learning",
    question: "How can I access notes and books?",
    answer:
      "Open Study -> Notes or Books & PDFs. Owned and unlocked resources appear in My Library.",
    sortOrder: 3,
  },
  {
    category: "Tests",
    question: "Can I resume an interrupted mock test?",
    answer:
      "Resume is available only when the test rules allow it. Check the attempt status before restarting.",
    sortOrder: 4,
  },
  {
    category: "XP & rewards",
    question: "How are XP and streaks calculated?",
    answer:
      "Open Progress -> XP or Streaks for the current rules. Qualifying activities and rewards are confirmed by the server.",
    sortOrder: 5,
  },
  {
    category: "Payments",
    question: "My payment was successful but the plan is locked.",
    answer:
      "Check your payment status in Profile -> Payment History. Do not pay again while a payment is pending; provide the transaction reference to support.",
    sortOrder: 6,
  },
  {
    category: "Downloads",
    question: "Why can't I open a downloaded resource?",
    answer:
      "Check that the file is fully downloaded, your account is authorized, and the device has sufficient storage.",
    sortOrder: 7,
  },
  {
    category: "Technical",
    question: "The app is slow or not loading.",
    answer:
      "Check connectivity, retry, update the app if available, and report the issue with device and app version.",
    sortOrder: 8,
  },
];

export async function ensureDefaultHelpFaqs() {
  const count = await prisma.helpFaq.count();
  if (count === 0) {
    await prisma.helpFaq.createMany({
      data: DEFAULT_HELP_FAQS.map((faq) => ({
        ...faq,
        isPublished: true,
      })),
    });
  }
}

export async function generateUniqueTicketCode(): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const code = `PZ-${num}`;
    const existing = await prisma.supportTicket.findUnique({
      where: { ticketCode: code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  return `PZ-${Date.now().toString().slice(-6)}`;
}

export function serializeTicket(ticket: {
  id: string;
  ticketCode: string;
  userId: string | null;
  guestName: string | null;
  guestEmail: string | null;
  category: string;
  subject: string;
  status: string;
  attachmentName: string | null;
  createdAt: Date;
  updatedAt: Date;
  user?: {
    id: string;
    name: string | null;
    email: string;
    mobile: string | null;
  } | null;
  messages: Array<{
    id: string;
    senderType: string;
    senderName: string;
    message: string;
    createdAt: Date;
  }>;
}) {
  return {
    id: ticket.id,
    ticketCode: ticket.ticketCode,
    userId: ticket.userId,
    userName: ticket.user?.name || ticket.guestName || "Student",
    userEmail: ticket.user?.email || ticket.guestEmail || "",
    userMobile: ticket.user?.mobile || null,
    category: ticket.category,
    subject: ticket.subject,
    status: ticket.status as TicketStatus,
    attachmentName: ticket.attachmentName,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    messages: ticket.messages.map((m) => ({
      id: m.id,
      senderType: m.senderType,
      who: m.senderType === "ADMIN" ? `${m.senderName} (Support)` : m.senderName,
      text: m.message,
      at: m.createdAt.toISOString(),
    })),
  };
}
