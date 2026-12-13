import { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminFromRequest } from "@/lib/admin-auth";
import { getSignedInUserId, SESSION_COOKIE_NAME } from "@/lib/auth";
import { pyqLanguages, type PyqLanguage } from "@/lib/pyq-types";

const headers = { "Cache-Control": "no-store" };
const publicFields = {
  id: true, examId: true, title: true, year: true, language: true, description: true,
  pdfUrl: true, answerKeyUrl: true, sourceUrl: true,
} satisfies Prisma.PreviousYearPaperSelect;

type PaperInput = Pick<Prisma.PreviousYearPaperCreateInput,
  "examId" | "title" | "year" | "language" | "description" | "pdfUrl" | "answerKeyUrl" | "sourceUrl" | "isPublished">;

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function invalid(message: string): never {
  throw new HttpError(400, message);
}

export function pyqJson(payload: unknown, status = 200) {
  return Response.json(payload, { status, headers });
}

export async function handlePyqRequest(operation: () => Promise<Response>) {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof HttpError) return pyqJson({ error: error.message }, error.status);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return pyqJson({ error: "Paper not found." }, 404);
    }
    console.error("PYQ API request failed", error);
    return pyqJson({ error: "The paper request could not be completed." }, 500);
  }
}

export async function requirePyqAdmin(request: NextRequest) {
  const admin = await getAdminFromRequest(request);
  if (!admin) throw new HttpError(401, "Admin authentication required.");
  if (admin.role !== "SUPER_ADMIN") throw new HttpError(403, "Super admin access required.");
}

export async function requirePyqUser(request: NextRequest) {
  if (!await getSignedInUserId(request.cookies.get(SESSION_COOKIE_NAME)?.value)) {
    throw new HttpError(401, "Sign in to view previous-year papers.");
  }
}

export function paperId(value: string) {
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value)) {
    throw new HttpError(404, "Paper not found.");
  }
  return value;
}

export async function requirePaperExam(id: string) {
  const exam = await prisma.exam.findUnique({ where: { id }, select: { id: true } });
  if (!exam) invalid("examId must match an exam in the database.");
}

function language(value: unknown): PyqLanguage {
  const match = pyqLanguages.find(option => option === value);
  if (!match) invalid("language must be English, Gujarati or Hindi.");
  return match;
}

function paperYear(value: unknown): number {
  const currentYear = new Date().getFullYear();
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1900 || value > currentYear) {
    invalid(`year must be an integer between 1900 and ${currentYear}.`);
  }
  return value;
}

function textField(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength || value.includes("\0")) {
    invalid(`${field} must be text between 1 and ${maxLength} characters.`);
  }
  return value.trim();
}

function httpsUrl(value: unknown, field: string): string {
  const raw = textField(value, field, 2048);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return invalid(`${field} must be a valid HTTPS URL.`);
  }
  if (url.protocol !== "https:" || url.username || url.password || !/^https:\/\//i.test(raw) || /[\s\\]/.test(raw)) {
    invalid(`${field} must be a valid HTTPS URL without credentials.`);
  }
  return raw;
}

const validators = {
  examId: (value: unknown) => textField(value, "examId", 32),
  title: (value: unknown) => textField(value, "title", 200),
  year: paperYear,
  language,
  description: (value: unknown) => value === null ? null : textField(value, "description", 2000),
  pdfUrl: (value: unknown) => httpsUrl(value, "pdfUrl"),
  answerKeyUrl: (value: unknown) => value === null ? null : httpsUrl(value, "answerKeyUrl"),
  sourceUrl: (value: unknown) => value === null ? null : httpsUrl(value, "sourceUrl"),
  isPublished: (value: unknown) => typeof value === "boolean" ? value : invalid("isPublished must be a boolean."),
} satisfies { [Key in keyof PaperInput]-?: (value: unknown) => PaperInput[Key] };

export function parsePaperInput(body: unknown, partial: false): PaperInput;
export function parsePaperInput(body: unknown, partial: true): Partial<PaperInput>;
export function parsePaperInput(body: unknown, partial: boolean): Partial<PaperInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) invalid("Expected a JSON object.");
  const entries = Object.entries(body);
  if (!entries.length) invalid("Provide at least one paper field.");

  if (!partial) {
    for (const field of ["examId", "title", "year", "language", "pdfUrl"]) {
      if (!Object.hasOwn(body, field)) invalid(`${field} is required.`);
    }
  }

  return Object.fromEntries(entries.map(([field, value]) => {
    if (!Object.hasOwn(validators, field)) invalid(`Unknown paper field: ${field}.`);
    return [field, validators[field as keyof typeof validators](value)];
  }));
}

export async function paperBody(request: NextRequest): Promise<unknown> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new HttpError(415, "Send the request body as application/json.");
  }
  try {
    return await request.json();
  } catch {
    return invalid("Malformed JSON.");
  }
}

function queryNumber(value: string | null, field: string, fallback: number, max: number) {
  if (value === null) return fallback;
  const number = Number(value);
  if (!/^\d+$/.test(value) || number < 1 || number > max) invalid(`${field} must be between 1 and ${max}.`);
  return number;
}

export async function listPapers(query: URLSearchParams, admin = false) {
  const page = queryNumber(query.get("page"), "page", 1, 100000);
  const limit = queryNumber(query.get("limit"), "limit", 24, 100);
  const where: Prisma.PreviousYearPaperWhereInput = admin ? {} : { isPublished: true };
  if (query.has("examId")) where.examId = textField(query.get("examId"), "examId", 32);
  if (query.has("language")) where.language = language(query.get("language"));
  if (query.has("year")) {
    const value = query.get("year") ?? "";
    if (!/^\d{4}$/.test(value)) invalid("Use a four-digit year.");
    where.year = paperYear(Number(value));
  }
  const search = query.get("q")?.trim();
  if (search) {
    const contains = textField(search, "q", 120).replace(/[\\%_]/g, character => `\\${character}`);
    where.OR = [
      { title: { contains, mode: "insensitive" } },
      { description: { contains, mode: "insensitive" } },
    ];
  }
  if (admin && query.has("status")) {
    const status = query.get("status");
    if (status !== "published" && status !== "draft") invalid("status must be published or draft.");
    where.isPublished = status === "published";
  }

  const options = {
    where, skip: (page - 1) * limit, take: limit,
    orderBy: [{ year: "desc" }, { id: "asc" }],
  } satisfies Prisma.PreviousYearPaperFindManyArgs;
  const result = await prisma.$transaction(async tx => {
    const data = admin
      ? await tx.previousYearPaper.findMany(options)
      : await tx.previousYearPaper.findMany({ ...options, select: publicFields });
    const total = await tx.previousYearPaper.count({ where });
    const pagination = { page, limit, total, totalPages: Math.ceil(total / limit) };
    if (admin) return { data, pagination };

    const groups = await tx.previousYearPaper.groupBy({
      by: ["examId"],
      where: { isPublished: true },
    });
    const exams = await tx.exam.findMany({
      where: { id: { in: groups.map(group => group.examId) } },
      select: { id: true, name: true },
    });
    const names = new Map(exams.map(exam => [exam.id, exam.name]));
    const examOptions = groups
      .map(({ examId: id }) => ({ id, name: names.get(id) ?? id }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { data, pagination, examOptions };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  return pyqJson(result);
}

export async function readPaper(id: string, admin = false) {
  const identifier = paperId(id);
  const data = admin
    ? await prisma.previousYearPaper.findUnique({ where: { id: identifier } })
    : await prisma.previousYearPaper.findUnique({
      where: { id: identifier, isPublished: true },
      select: publicFields,
    });
  if (!data) throw new HttpError(404, "Paper not found.");
  return pyqJson({ data });
}
