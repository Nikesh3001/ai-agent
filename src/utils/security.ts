export function toSafeHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeSvgMarkup(rawSvg: string): string | null {
  if (typeof rawSvg !== 'string') return null;
  const trimmed = rawSvg.trim();
  if (!trimmed || trimmed.length > 250_000) return null;
  if (!/^<svg[\s>]/i.test(trimmed)) return null;

  const cleaned = trimmed
    // Strip dangerous embedded execution/external-resource tags
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<script[^>]*\/?>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<foreignObject[^>]*\/?>/gi, '')
    .replace(/<(iframe|object|embed|meta|link|base)\b[\s\S]*?>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed|meta|link|base)\b[^>]*\/?>/gi, '')
    // Strip CSS expressions / external imports inside <style>
    .replace(/@import\b[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    // Strip all inline event handlers (quoted and unquoted)
    .replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Block animation/set tags from mutating href or xlink:href
    .replace(/<(set|animate)\b[^>]*\battributeName\s*=\s*["']?(?:xlink:)?href\b[^>]*\/?>/gi, '')
    // Neutralize dangerous URI schemes in href / xlink:href / src
    .replace(
      /\s+(xlink:href|href|src|action|formaction)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html|data\s*:\s*image\/svg\+xml)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html|data\s*:\s*image\/svg\+xml)[^']*'|\s*(?:javascript|vbscript|data):[^\s>]+)/gi,
      ''
    );

  if (!/^<svg[\s>]/i.test(cleaned)) return null;
  return cleaned;
}

export function sanitizeSvgToDataUrl(rawSvg: string): string | null {
  const cleaned = sanitizeSvgMarkup(rawSvg);
  if (!cleaned) return null;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleaned)}`;
}

export function sanitizeFilename(rawName: string, fallback = 'nexus-artifact'): string {
  const base = (rawName || fallback)
    .replace(/[\0\r\n\t/\\]/g, '_')
    .replace(/\.\.+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return base || fallback;
}
