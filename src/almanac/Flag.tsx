import sprite from './flags.json';

/** Flag from the pre-rendered sprite (no network request beyond the one sprite). */
export function Flag({ code, width = 20, className = '' }: { code?: string | null; width?: number; className?: string }) {
  const height = (width * sprite.h) / sprite.w;
  const i = code ? (sprite.codes as Record<string, number>)[code.toLowerCase()] : undefined;
  if (i == null) {
    return <span aria-hidden className={`inline-block rounded-[2px] bg-slate-400/40 ${className}`} style={{ width, height }} />;
  }
  const scale = width / sprite.w;
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgba(0,0,0,0.12)] ${className}`}
      style={{
        width,
        height,
        backgroundImage: 'url(/almanac/flags.webp)',
        backgroundSize: `${sprite.cols * sprite.w * scale}px auto`,
        backgroundPosition: `-${(i % sprite.cols) * sprite.w * scale}px -${Math.floor(i / sprite.cols) * sprite.h * scale}px`,
      }}
    />
  );
}

export function preloadFlagSprite() {
  const img = new Image();
  img.src = '/almanac/flags.webp';
}
