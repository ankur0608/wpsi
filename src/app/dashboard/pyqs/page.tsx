import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, FileText } from "lucide-react";
import OfficialPapers from "@/components/study-resources/OfficialPapers";
import styles from "@/components/study-resources/study-resources.module.css";
import { requireStudyResourceLogin } from "@/lib/study-resource-auth";

export const metadata: Metadata = {
  title: "Previous-Year Question Papers",
  description: "Browse published previous-year question papers by exam, year, and language.",
};

export default async function PyqsPage({ searchParams }: PageProps<"/dashboard/pyqs">) {
  await requireStudyResourceLogin();
  const { exam } = await searchParams;
  const examId = typeof exam === "string" && exam.trim().length <= 32 ? exam.trim() : "";
  return (
    <div className={styles.shell}>
      <nav className={`${styles.breadcrumb} mb-4`} aria-label="Breadcrumb">
        <Link href="/dashboard">Dashboard</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">PYQs</span>
      </nav>
      <div className={styles.examHero}>
        <div className={styles.examIcon}><FileText size={30} aria-hidden="true" /></div>
        <div>
          <h1>Previous-year question papers</h1>
          <p>Browse published papers by exam, year, and language.</p>
        </div>
      </div>
      <div className="mt-4"><OfficialPapers key={examId} initialExamId={examId} /></div>
    </div>
  );
}
