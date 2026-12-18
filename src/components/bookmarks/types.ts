export type BookmarkItemType = 'MCQ' | 'MOCK_TEST' | 'BOOK' | 'PYQ' | 'LESSON' | 'NOTE';

export interface BookmarkCollection {
  id: string;
  name: string;
  color: string;
  count: number;
  createdAt?: string;
}

export interface McqTranslation {
  id: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation: string | null;
  language?: string;
}

export interface BookmarkMcqData {
  id: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation: string | null;
  imageUrl?: string | null;
  difficulty: string;
  language?: string;
  topic: {
    name: string;
    subject: {
      name: string;
      part: string;
    };
  };
  translations?: McqTranslation[];
}

export interface BookmarkItem {
  id: string;
  itemType: BookmarkItemType;
  itemId: string;
  mcqId: string | null;
  collectionId: string | null;
  collection: {
    id: string;
    name: string;
    color: string;
  } | null;
  createdAt: string;
  title: string;
  subject: string;
  part: string | null;
  topic: string;
  detail: string;
  difficulty: string | null;
  provider: string;
  href: string | null;
  externalUrl?: string | null;
  mcq: BookmarkMcqData | null;
}

export interface BookmarkCounts {
  ALL: number;
  MCQ: number;
  MOCK_TEST: number;
  BOOK: number;
  PYQ: number;
  LESSON: number;
  NOTE: number;
  uncategorized: number;
}

export interface LibraryCatalogItem {
  itemType: Exclude<BookmarkItemType, 'MCQ' | 'NOTE'>;
  itemId: string;
  title: string;
  subject: string;
  detail: string;
  isBookmarked: boolean;
}

export const COLLECTION_COLORS: Record<string, { dot: string; badge: string }> = {
  blue: { dot: 'bg-primary-500', badge: 'bg-primary-50 text-primary-700 border-primary-200' },
  emerald: { dot: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  amber: { dot: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  purple: { dot: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  rose: { dot: 'bg-rose-500', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  slate: { dot: 'bg-slate-500', badge: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export const ITEM_TYPE_META: Record<
  BookmarkItemType,
  { label: string; bg: string; text: string; pill: string }
> = {
  MCQ: {
    label: 'MCQ',
    bg: 'bg-primary-50',
    text: 'text-primary-600',
    pill: 'bg-primary-50 text-primary-700 border-primary-200',
  },
  MOCK_TEST: {
    label: 'Mock Test',
    bg: 'bg-violet-50',
    text: 'text-violet-600',
    pill: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  BOOK: {
    label: 'Books & PDFs',
    bg: 'bg-amber-50',
    text: 'text-amber-600',
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  PYQ: {
    label: 'PYQ',
    bg: 'bg-emerald-50',
    text: 'text-emerald-600',
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  LESSON: {
    label: 'Lesson',
    bg: 'bg-sky-50',
    text: 'text-sky-600',
    pill: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  NOTE: {
    label: 'Note',
    bg: 'bg-rose-50',
    text: 'text-rose-600',
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};
