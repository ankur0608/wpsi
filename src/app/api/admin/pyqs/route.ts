import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handlePyqRequest, listPapers, paperBody, parsePaperInput, pyqJson, requirePaperExam, requirePyqAdmin } from "@/lib/pyq-api";

export function GET(request: NextRequest) {
  return handlePyqRequest(async () => {
    await requirePyqAdmin(request);
    return listPapers(request.nextUrl.searchParams, true);
  });
}

export function POST(request: NextRequest) {
  return handlePyqRequest(async () => {
    await requirePyqAdmin(request);
    const input = parsePaperInput(await paperBody(request), false);
    await requirePaperExam(input.examId);
    const data = await prisma.previousYearPaper.create({ data: input });
    const response = pyqJson({ data }, 201);
    response.headers.set("Location", `/api/admin/pyqs/${data.id}`);
    return response;
  });
}
