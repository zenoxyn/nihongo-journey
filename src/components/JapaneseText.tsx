import { useApp } from '@/src/context/AppContext';

export function JapaneseText({
  text,
  reading,
  romaji,
  romajiIsContent = false,
  className = 'text-lg font-medium text-[var(--color-text)]',
  readingClassName = 'text-xs text-[var(--color-text-secondary)]',
  romajiClassName = 'text-xs text-[var(--color-muted)]',
}: {
  text: string;
  reading?: string | null;
  romaji?: string | null;
  romajiIsContent?: boolean;
  className?: string;
  readingClassName?: string;
  romajiClassName?: string;
}) {
  const { settings } = useApp();
  const showReading = settings.showReadingLine && Boolean(reading) && reading !== text;
  const showRomajiLine = settings.showRomaji && !romajiIsContent && Boolean(romaji);

  return (
    <span className="inline-flex flex-col gap-0.5">
      <span lang="ja" className={className}>
        {text}
      </span>
      {(showReading || showRomajiLine) && (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {showReading && (
            <span lang="ja" className={readingClassName}>
              {reading}
            </span>
          )}
          {showReading && showRomajiLine && (
            <span className="text-xs text-[var(--color-muted)]" aria-hidden="true">
              ·
            </span>
          )}
          {showRomajiLine && <span className={romajiClassName}>{romaji}</span>}
        </span>
      )}
    </span>
  );
}

export function RomajiText({
  romaji,
  isContent = false,
  className = 'text-sm text-[var(--color-text-secondary)]',
}: {
  romaji?: string | null;
  isContent?: boolean;
  className?: string;
}) {
  const { settings } = useApp();
  if (!romaji) return null;
  if (!isContent && !settings.showRomaji) return null;
  return <span className={className}>{romaji}</span>;
}
