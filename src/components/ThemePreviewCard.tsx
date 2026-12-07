import { CheckCircle2 } from 'lucide-react';
import type { AppThemeId, ThemeDefinition, ThemeMode } from '@/src/theme';

interface ThemePreviewCardProps {
  definition: ThemeDefinition;
  mode: ThemeMode;
  selected: boolean;
  onSelect: (id: AppThemeId) => void;
}

export function ThemePreviewCard({
  definition,
  mode,
  selected,
  onSelect,
}: ThemePreviewCardProps) {
  const { id, name, tagline, description } = definition;
  const swatches = mode === 'dark' ? definition.darkSwatches : definition.swatches;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      data-testid={`theme-option-${id}`}
      onClick={() => onSelect(id)}
      className={`group text-left rounded-xl border p-4 transition-all flex flex-col justify-between gap-3.5 ${
        selected
          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] ring-1 ring-[var(--color-primary)]'
          : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]'
      }`}
    >
      {/* Miniature UI Thumbnail */}
      <div className="w-full">
        <ThemeMiniThumbnail themeId={id} mode={mode} />
      </div>

      {/* Metadata & Description */}
      <div className="space-y-1.5 w-full">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[var(--color-text)] theme-display">
            {name}
          </span>
          {selected && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Aktif
            </span>
          )}
        </div>
        <div className="text-xs font-medium text-[var(--color-muted)]">{tagline}</div>
        <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">{description}</p>
      </div>

      {/* Palette Swatches */}
      <div className="flex items-center gap-1.5 pt-1" aria-hidden="true">
        {swatches.map((hex) => (
          <span
            key={hex}
            className="w-4 h-4 rounded-sm border border-black/20"
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>
    </button>
  );
}

function ThemeMiniThumbnail({ themeId, mode }: { themeId: AppThemeId; mode: ThemeMode }) {
  const isDark = mode === 'dark';

  if (themeId === 'rpg') {
    return isDark ? (
      <div
        aria-hidden="true"
        className="w-full h-28 rounded-lg overflow-hidden border border-[#334561] bg-[#151D2D] p-2.5 flex gap-2 shadow-inner"
      >
        <div className="w-11 rounded bg-[#182234] border border-[#334561] p-1.5 flex flex-col gap-1.5">
          <div className="h-2 w-7 rounded-sm bg-[#D9AC55]" />
          <div className="h-1.5 w-full rounded-sm bg-[#334561]" />
          <div className="h-1.5 w-6 rounded-sm bg-[#334561]" />
          <div className="mt-auto h-2 w-full rounded-sm bg-[#263D32] border border-[#D9AC55]/40" />
        </div>
        <div className="flex-1 flex flex-col gap-1.5">
          <div className="rounded bg-[#202D42] border border-[#D9AC55]/50 p-2 flex items-center justify-between">
            <div className="space-y-1">
              <div className="h-1.5 w-14 rounded-sm bg-[#D9AC55]" />
              <div className="h-2 w-20 rounded-sm bg-[#F1E8D5]" />
            </div>
            <div className="h-4 w-8 rounded-sm bg-[#D9AC55]" />
          </div>
          <div className="grid grid-cols-3 gap-1.5 flex-1">
            <div className="rounded bg-[#202D42] border border-[#334561] p-1.5">
              <div className="h-1.5 w-6 bg-[#C74E38] rounded-sm mb-1" />
              <div className="h-2 w-8 bg-[#F1E8D5]/80 rounded-sm" />
            </div>
            <div className="rounded bg-[#202D42] border border-[#334561] p-1.5">
              <div className="h-1.5 w-6 bg-[#D9AC55] rounded-sm mb-1" />
              <div className="h-2 w-8 bg-[#F1E8D5]/80 rounded-sm" />
            </div>
            <div className="rounded bg-[#263D32] border border-[#355D4A] p-1.5">
              <div className="h-1.5 w-6 bg-[#4ADE80] rounded-sm mb-1" />
              <div className="h-2 w-8 bg-[#F1E8D5]/80 rounded-sm" />
            </div>
          </div>
        </div>
      </div>
    ) : (
      <div
        aria-hidden="true"
        className="w-full h-28 rounded-lg overflow-hidden border border-[#DECFA9] bg-[#F5EEDB] p-2.5 flex gap-2"
      >
        <div className="w-11 rounded bg-[#EFE5CD] border border-[#DECFA9] p-1.5 flex flex-col gap-1.5">
          <div className="h-2 w-7 rounded-sm bg-[#202D42]" />
          <div className="h-1.5 w-full rounded-sm bg-[#DECFA9]" />
          <div className="h-1.5 w-6 rounded-sm bg-[#DECFA9]" />
          <div className="mt-auto h-2 w-full rounded-sm bg-[#8C5E14]/20 border border-[#8C5E14]/40" />
        </div>
        <div className="flex-1 flex flex-col gap-1.5">
          <div className="rounded bg-[#FFFDF7] border border-[#B8934A]/60 p-2 flex items-center justify-between">
            <div className="space-y-1">
              <div className="h-1.5 w-14 rounded-sm bg-[#8C5E14]" />
              <div className="h-2 w-20 rounded-sm bg-[#1D2432]" />
            </div>
            <div className="h-4 w-8 rounded-sm bg-[#8C5E14]" />
          </div>
          <div className="grid grid-cols-3 gap-1.5 flex-1">
            <div className="rounded bg-[#FFFDF7] border border-[#DECFA9] p-1.5">
              <div className="h-1.5 w-6 bg-[#B8422E] rounded-sm mb-1" />
              <div className="h-2 w-8 bg-[#1D2432] rounded-sm" />
            </div>
            <div className="rounded bg-[#FFFDF7] border border-[#DECFA9] p-1.5">
              <div className="h-1.5 w-6 bg-[#8C5E14] rounded-sm mb-1" />
              <div className="h-2 w-8 bg-[#1D2432] rounded-sm" />
            </div>
            <div className="rounded bg-[#E7F3EC] border border-[#A3CBB3] p-1.5">
              <div className="h-1.5 w-6 bg-[#266041] rounded-sm mb-1" />
              <div className="h-2 w-8 bg-[#1D2432] rounded-sm" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'travel') {
    return isDark ? (
      <div
        aria-hidden="true"
        className="w-full h-28 rounded-lg overflow-hidden border border-[#334039] bg-[#141A17] p-2.5 flex gap-2"
      >
        <div className="w-11 rounded bg-[#17201C] border border-[#334039] p-1.5 flex flex-col gap-1.5">
          <div className="h-2 w-7 rounded-sm bg-[#6FB38D]" />
          <div className="h-1.5 w-full rounded-sm bg-[#334039]" />
          <div className="h-1.5 w-6 rounded-sm bg-[#334039]" />
          <div className="mt-auto w-4 h-4 rounded-full border border-[#E06B53] mx-auto" />
        </div>
        <div className="flex-1 flex flex-col gap-1.5">
          <div className="rounded bg-[#1D2622] border border-[#334039] p-2 flex items-center justify-between">
            <div className="space-y-1">
              <div className="h-1.5 w-14 rounded-sm bg-[#E06B53]" />
              <div className="h-2 w-20 rounded-sm bg-[#F2ECE1]" />
            </div>
            <div className="h-4 w-8 rounded-sm bg-[#6FB38D]" />
          </div>
          <div className="rounded bg-[#1D2622] border border-dashed border-[#6A6352] p-2 flex items-center justify-between flex-1">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6FB38D]" />
              <span className="w-6 h-0.5 bg-[#6FB38D]" />
              <span className="w-2.5 h-2.5 rounded-full border-2 border-[#E06B53] bg-[#1D2622]" />
              <span className="w-6 h-0.5 bg-[#334039]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#334039]" />
            </div>
            <div className="w-5 h-5 rounded-full border border-[#E06B53]/80 flex items-center justify-center text-[7px] font-bold text-[#E06B53]">
              印
            </div>
          </div>
        </div>
      </div>
    ) : (
      <div
        aria-hidden="true"
        className="w-full h-28 rounded-lg overflow-hidden border border-[#D8CBB1] bg-[#F3EFE4] p-2.5 flex gap-2"
      >
        <div className="w-11 rounded bg-[#EFE9DA] border border-[#D8CBB1] p-1.5 flex flex-col gap-1.5">
          <div className="h-2 w-7 rounded-sm bg-[#263D32]" />
          <div className="h-1.5 w-full rounded-sm bg-[#D8CBB1]" />
          <div className="h-1.5 w-6 rounded-sm bg-[#D8CBB1]" />
          <div className="mt-auto w-4 h-4 rounded-full border border-[#C74E38] mx-auto" />
        </div>
        <div className="flex-1 flex flex-col gap-1.5">
          <div className="rounded bg-[#FAF7F0] border border-[#D8CBB1] p-2 flex items-center justify-between">
            <div className="space-y-1">
              <div className="h-1.5 w-14 rounded-sm bg-[#C74E38]" />
              <div className="h-2 w-20 rounded-sm bg-[#263D32]" />
            </div>
            <div className="h-4 w-8 rounded-sm bg-[#263D32]" />
          </div>
          <div className="rounded bg-[#FAF7F0] border border-dashed border-[#B5A482] p-2 flex items-center justify-between flex-1">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#263D32]" />
              <span className="w-6 h-0.5 bg-[#263D32]" />
              <span className="w-2.5 h-2.5 rounded-full border-2 border-[#C74E38] bg-[#FAF7F0]" />
              <span className="w-6 h-0.5 bg-[#D8CBB1]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#D8CBB1]" />
            </div>
            <div className="w-5 h-5 rounded-full border border-[#C74E38]/70 flex items-center justify-center text-[7px] font-bold text-[#C74E38]">
              印
            </div>
          </div>
        </div>
      </div>
    );
  }

  return isDark ? (
    <div
      aria-hidden="true"
      className="w-full h-28 rounded-lg overflow-hidden border border-[#1E293B] bg-[#0B1120] p-2.5 flex gap-2"
    >
      <div className="w-11 rounded bg-[#0F172A] border border-[#1E293B] p-1.5 flex flex-col gap-1.5">
        <div className="h-2 w-7 rounded-sm bg-[#60A5FA]" />
        <div className="h-1.5 w-full rounded-sm bg-[#1E293B]" />
        <div className="h-1.5 w-6 rounded-sm bg-[#1E293B]" />
        <div className="mt-auto h-1.5 w-full rounded-sm bg-[#334155]" />
      </div>
      <div className="flex-1 flex flex-col gap-1.5">
        <div className="rounded bg-[#111827] border border-[#1E293B] p-2 flex items-center justify-between">
          <div className="space-y-1">
            <div className="h-1.5 w-14 rounded-sm bg-[#60A5FA]" />
            <div className="h-2 w-20 rounded-sm bg-[#F8FAFC]" />
          </div>
          <div className="h-4 w-8 rounded-sm bg-[#60A5FA]" />
        </div>
        <div className="grid grid-cols-3 gap-1.5 flex-1">
          <div className="rounded bg-[#111827] border border-[#1E293B] p-1.5">
            <div className="h-1.5 w-6 bg-[#94A3B8] rounded-sm mb-1" />
            <div className="h-2 w-8 bg-[#F8FAFC] rounded-sm" />
          </div>
          <div className="rounded bg-[#111827] border border-[#1E293B] p-1.5">
            <div className="h-1.5 w-6 bg-[#94A3B8] rounded-sm mb-1" />
            <div className="h-2 w-8 bg-[#F8FAFC] rounded-sm" />
          </div>
          <div className="rounded bg-[#111827] border border-[#1E293B] p-1.5">
            <div className="h-1.5 w-6 bg-[#4ADE80] rounded-sm mb-1" />
            <div className="h-2 w-8 bg-[#F8FAFC] rounded-sm" />
          </div>
        </div>
      </div>
    </div>
  ) : (
    <div
      aria-hidden="true"
      className="w-full h-28 rounded-lg overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 flex gap-2"
    >
      <div className="w-11 rounded bg-white border border-[#E2E8F0] p-1.5 flex flex-col gap-1.5">
        <div className="h-2 w-7 rounded-sm bg-[#2563EB]" />
        <div className="h-1.5 w-full rounded-sm bg-[#E2E8F0]" />
        <div className="h-1.5 w-6 rounded-sm bg-[#E2E8F0]" />
        <div className="mt-auto h-1.5 w-full rounded-sm bg-[#CBD5E1]" />
      </div>
      <div className="flex-1 flex flex-col gap-1.5">
        <div className="rounded bg-white border border-[#E2E8F0] p-2 flex items-center justify-between">
          <div className="space-y-1">
            <div className="h-1.5 w-14 rounded-sm bg-[#2563EB]" />
            <div className="h-2 w-20 rounded-sm bg-[#0F172A]" />
          </div>
          <div className="h-4 w-8 rounded-sm bg-[#2563EB]" />
        </div>
        <div className="grid grid-cols-3 gap-1.5 flex-1">
          <div className="rounded bg-white border border-[#E2E8F0] p-1.5">
            <div className="h-1.5 w-6 bg-[#94A3B8] rounded-sm mb-1" />
            <div className="h-2 w-8 bg-[#0F172A] rounded-sm" />
          </div>
          <div className="rounded bg-white border border-[#E2E8F0] p-1.5">
            <div className="h-1.5 w-6 bg-[#94A3B8] rounded-sm mb-1" />
            <div className="h-2 w-8 bg-[#0F172A] rounded-sm" />
          </div>
          <div className="rounded bg-white border border-[#E2E8F0] p-1.5">
            <div className="h-1.5 w-6 bg-[#16A34A] rounded-sm mb-1" />
            <div className="h-2 w-8 bg-[#0F172A] rounded-sm" />
          </div>
        </div>
      </div>
    </div>
  );
}
