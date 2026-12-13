import type { NextRequest } from "next/server";
import { catalogRequest } from "@/lib/study-resource-api";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return catalogRequest(request, true, (await context.params).id);
}
export { GET as PUT, GET as DELETE };
