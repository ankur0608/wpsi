import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handlePyqRequest, paperBody, paperId, parsePaperInput, pyqJson, readPaper, requirePaperExam, requirePyqAdmin } from "@/lib/pyq-api";

type Context = RouteContext<"/api/admin/pyqs/[id]">;

export function GET(request: NextRequest, context: Context) {
  return handlePyqRequest(async () => {
    await requirePyqAdmin(request);
    return readPaper((await context.params).id, true);
  });
}

export function PATCH(request: NextRequest, context: Context) {
  return handlePyqRequest(async () => {
    await requirePyqAdmin(request);
    const id = paperId((await context.params).id);
    const input = parsePaperInput(await paperBody(request), true);
    if (input.examId !== undefined) await requirePaperExam(input.examId);
    const data = await prisma.previousYearPaper.update({ where: { id }, data: input });
    return pyqJson({ data });
  });
}

export function DELETE(request: NextRequest, context: Context) {
  return handlePyqRequest(async () => {
    await requirePyqAdmin(request);
    await prisma.previousYearPaper.delete({ where: { id: paperId((await context.params).id) } });
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  });
}
