import {
  FilePenLine,
  LibraryBig,
  Medal,
  Sprout,
  Target,
  Trophy,
  type LucideIcon,
} from "lucide-react";

const rankIcons: Record<string, LucideIcon> = {
  Beginner: Sprout,
  Learner: LibraryBig,
  Aspirant: FilePenLine,
  Performer: Target,
  Expert: Medal,
  Champion: Trophy,
};

export default function XpRankIcon({ rank, className }: { rank: string; className?: string }) {
  const Icon = rankIcons[rank] ?? Medal;
  return <Icon aria-hidden="true" className={className} />;
}
