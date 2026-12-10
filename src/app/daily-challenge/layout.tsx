import type { Metadata } from 'next';

const description = 'Try sample questions and take a free 10-question quiz for Gujarat competitive exams. Review your score and explanations after you submit.';

export const metadata: Metadata = {
  title: 'Free Practice Quiz',
  description,
  alternates: {
    canonical: 'https://mcqprepzone.online/daily-challenge',
  },
  openGraph: {
    title: 'Free Practice Quiz | Mcqprepzone',
    description,
    url: 'https://mcqprepzone.online/daily-challenge',
  },
};

export default function DailyChallengeLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
