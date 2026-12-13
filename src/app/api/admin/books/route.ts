import type { NextRequest } from "next/server";
import { catalogRequest } from "@/lib/study-resource-api";

export async function GET(request: NextRequest) {
  return catalogRequest(request, true);
}
export { GET as POST };
