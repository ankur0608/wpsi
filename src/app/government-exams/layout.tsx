import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Gujarat Government Recruitment and OJAS Advertisements',
  description: 'Find official Gujarat recruitment advertisements and application information through the Online Job Application System (OJAS).',
  alternates: {
    canonical: 'https://mcqprepzone.online/government-exams',
  },
  openGraph: {
    title: 'Gujarat Government Recruitment and OJAS Advertisements | Mcqprepzone',
    description: 'Find official Gujarat recruitment advertisements and application information through the Online Job Application System (OJAS).',
    url: 'https://mcqprepzone.online/government-exams',
  },
};

export default function GovernmentExamsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
