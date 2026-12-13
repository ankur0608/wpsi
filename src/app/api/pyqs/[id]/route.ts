import type { NextRequest } from "next/server";
import { handlePyqRequest, readPaper, requirePyqUser } from "@/lib/pyq-api";

export function GET(request: NextRequest, context: RouteContext<"/api/pyqs/[id]">) {
  return handlePyqRequest(async () => {
    await requirePyqUser(request);
    return readPaper((await context.params).id);
  });
}
