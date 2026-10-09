/** Small line icons for the vibe dimensions (custom dimensions get a plain dot). */
const PATHS: Record<string, string> = {
  affordability: 'M8 2v12M11 4.5C10 3.6 9 3.3 8 3.3c-1.7 0-3 .9-3 2.2 0 3 6 1.7 6 4.8 0 1.3-1.3 2.4-3 2.4-1.2 0-2.3-.4-3.2-1.3',
  adventure: 'M1.5 13.5 6 6l2.5 4L10.5 7l4 6.5Z',
  food: 'M4 2v5a2 2 0 0 0 4 0V2M6 2v12M11.5 2c-1.2 1-1.5 3-1.5 5h2.5V14',
  nightlife: 'M3 3h10L8 9Zm5 6v5m-3 0h6',
  shopping: 'M3 5h10l-1 9H4Zm3 0V4a2 2 0 0 1 4 0v1',
  culture: 'M2 6 8 2.5 14 6M3 6v6m3.3-6v6m3.4-6v6M13 6v6M2 13.5h12',
  beaches: 'M2 12c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1M9 11V3M9 3C6 3 4.5 5 4 7h10c-.5-2-2-4-5-4Z',
  nature: 'M8 1.5 3 9h3l-2.5 4h9L10 9h3ZM8 13v2',
  ease: 'M2 8h9m-3-3.5L11.5 8 8 11.5M13.5 3v10',
  safety: 'M8 1.5 13 3.5v4c0 3.4-2.2 5.8-5 7-2.8-1.2-5-3.6-5-7v-4Zm-2.5 6.5 1.8 1.8L11 6.2',
};

export function VibeIcon({ id, size = 16, className }: { id: string; size?: number; className?: string }) {
  const d = PATHS[id];
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {d ? <path d={d} /> : <circle cx={8} cy={8} r={3} />}
    </svg>
  );
}
