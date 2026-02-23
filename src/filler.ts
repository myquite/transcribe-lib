const FILLER_PATTERN = /\b(um|uh|er|ah|like|you know|i mean|sort of|kind of|basically)\b/gi;

export function removeFiller(text: string): string {
  return text.replace(FILLER_PATTERN, '').replace(/\s{2,}/g, ' ').trim();
}
