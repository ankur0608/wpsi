import type { NextRequest } from "next/server";
import { handlePyqRequest, listPapers, requirePyqUser } from "@/lib/pyq-api";

export function GET(request: NextRequest) {
  return handlePyqRequest(async () => {
    await requirePyqUser(request);
    return listPapers(request.nextUrl.searchParams);
  });
}
