const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|gif|webp|bmp|avif);base64,/i;

/**
 * Sanitizes external/user-supplied URLs before binding to `<a href>` or `window.open`.
 * Blocks `javascript:`, `vbscript:`, HTML `data:` URIs, and other unsafe schemes.
 */
export function getSafeHref(
  rawUrl?: string | null,
  options?: { allowDataImage?: boolean }
): string {
  if (!rawUrl) return "#";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "#";

  // Allow root-relative paths (but block protocol-relative `//evil.com`).
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  if (options?.allowDataImage && SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }

  // Reject explicit dangerous or unknown schemes; allow only http(s) and mailto.
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)) {
    return /^(https?:\/\/|mailto:)/i.test(trimmed) ? trimmed : "#";
  }

  // Reject protocol-relative links (`//...`).
  if (trimmed.startsWith("//")) {
    return "#";
  }

  return `https://${trimmed}`;
}

