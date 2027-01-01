/**
 * Where to go after logging in. Anyone can write the `next` of a link, so it is only followed when it is
 * a page of this site: any other could run code with the person's session, or show them a false login.
 */
export function internalPath(next: string | null, fallback = "/courses"): string {
  if (!next) return fallback;
  try {
    const url = new URL(next, window.location.origin);
    // "/.//other.site" is on this origin, but its path would be read as another site's address.
    if (url.origin !== window.location.origin || url.pathname.startsWith("//")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
