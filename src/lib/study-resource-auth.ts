import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSignedInUserId, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function requireStudyResourceLogin() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (!await getSignedInUserId(token)) redirect("/login");
}
