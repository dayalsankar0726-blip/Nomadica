// lib/content/links.ts
//
// Checks for links and media URLs that staff type into the content admin.

/**
 * A path inside this site, like "/shop". Browsers read "//x", "/\\x" and "/<tab>/x" as links to
 * another website (browsers drop tabs and line breaks), so a second slash right after the first,
 * any backslash, tab or line break is refused.
 */
export function isSitePath(value: string): boolean {
  return /^\/(?![\/\\])[^\t\n\r\\]*$/.test(value);
}

/** A link inside this site ("/shop") or a full https link. */
export function isSafeHref(value: string): boolean {
  const v = value.trim();
  if (isSitePath(v)) return true;
  return /^https:\/\/[^\s\\]+$/i.test(v);
}

/** Only links inside this site, or full https links, are used; anything else goes to /shop. */
export function safeHref(value: string | null | undefined): string {
  const v = (value ?? '').trim();
  return v && isSafeHref(v) ? v : '/shop';
}

/** An image the site can show: a file in /public or an https URL. */
export function isImageUrl(value: string): boolean {
  const v = value.trim();
  return isSitePath(v) || /^https:\/\/[^\s\\]+$/i.test(v);
}

/**
 * An image from the places the site's image resizer accepts (next.config.ts): this site,
 * Shopify, or the dashboard's own uploads. Used where a bad address would break every page.
 */
export function isHostedImage(value: string): boolean {
  if (isSitePath(value)) return true;
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || /[\s\\]/.test(value)) return false;
    return u.hostname === 'cdn.shopify.com' || (/^[a-z0-9-]+\.supabase\.co$/.test(u.hostname) && u.pathname.startsWith('/storage/v1/object/public/site-media/'));
  } catch {
    return false;
  }
}

/** The 11-character id from any common YouTube link (watch, youtu.be, shorts, embed) or a bare id. */
export function youTubeId(input: string): string | null {
  const value = input.trim();
  if (/^[\w-]{11}$/.test(value)) return value;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^(www\.|m\.)/, '');
    if (host === 'youtu.be') {
      const id = url.pathname.slice(1, 12);
      return /^[\w-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = url.searchParams.get('v');
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const m = url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/);
      if (m) return m[1];
    }
  } catch {
    // Not a URL.
  }
  return null;
}
