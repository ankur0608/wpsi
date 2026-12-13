export const pyqLanguages = ["English", "Gujarati", "Hindi"] as const;
export type PyqLanguage = typeof pyqLanguages[number];

export type PublicPyq = {
  id: string;
  examId: string;
  title: string;
  year: number;
  language: PyqLanguage;
  description: string | null;
  pdfUrl: string;
  answerKeyUrl: string | null;
  sourceUrl: string | null;
};

export type PublicPyqList = {
  data: PublicPyq[];
  examOptions: { id: string; name: string }[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};
