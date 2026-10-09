// Full-resolution SVG flags, bundled as static assets (imported only by the almanac page).
const urls = import.meta.glob('/node_modules/flag-icons/flags/4x3/*.svg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

export function flagSvgUrl(code?: string | null): string | undefined {
  return code ? urls[`/node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`] : undefined;
}
