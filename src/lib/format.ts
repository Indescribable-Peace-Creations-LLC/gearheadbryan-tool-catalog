export function formatTaps(count: number): string {
  return count === 1 ? "1 tap" : `${count} taps`;
}

export function isSafeHref(url: string): boolean {
  const value = url.trim();
  return value.startsWith("https://") || value.startsWith("http://") || value.startsWith("mailto:");
}
