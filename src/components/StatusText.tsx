import { Award, CheckCircle2, Circle, Clock3 } from 'lucide-react';
import type { LessonDisplayState } from '@/src/services/MasteryEvaluator';

export function LessonStatusText({ state }: { state: LessonDisplayState }) {
  switch (state) {
    case 'mastered':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-success)] whitespace-nowrap shrink-0">
          <Award className="w-3.5 h-3.5" aria-hidden="true" />
          Dikuasai
        </span>
      );
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-primary)] whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          Selesai
        </span>
      );
    case 'in_progress':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-warning)] whitespace-nowrap shrink-0">
          <Clock3 className="w-3.5 h-3.5" aria-hidden="true" />
          Sedang dipelajari
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-normal text-[var(--color-muted)] whitespace-nowrap shrink-0">
          <Circle className="w-3.5 h-3.5" aria-hidden="true" />
          Belum dimulai
        </span>
      );
  }
}
