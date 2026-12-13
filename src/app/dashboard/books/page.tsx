import type { Metadata } from "next";
import StudyResources from "@/components/study-resources/StudyResources";
import QueryProvider from "@/providers/QueryProvider";
import { requireStudyResourceLogin } from "@/lib/study-resource-auth";

export const metadata: Metadata = {
  title: "Books & PDFs",
  description: "Browse and preview Gujarati and English sample study guides, PDFs, and book bundles.",
};

export default async function BooksPage() {
  await requireStudyResourceLogin();
  return <QueryProvider><StudyResources /></QueryProvider>;
}
