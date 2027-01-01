/**
 * Who is using this tab. The browser's tabs share the stored token, but each one keeps the token of the
 * person it was opened for: if someone else logs in from another tab, what is on screen here must not be
 * sent in their name.
 */

const TOKEN_KEY = "rpl_token";

export type Token = { tokenType: string; accessToken: string };

let token: Token | null = null;
/** Whose data is on screen. Stays after the session ends, until the page is loaded again. */
let owner: string | null = null;
/** What was stored the last time this tab looked. `undefined`: it hasn't looked yet. */
let seen: string | null | undefined;
const listeners = new Set<(token: Token) => void>();

function parse(raw: string | null): Token | null {
  try {
    const stored = JSON.parse(raw ?? "null") as Token | null;
    return stored?.accessToken ? stored : null;
  } catch {
    return null;
  }
}

/** The user's id, which the API puts in the token. */
function userOf({ accessToken }: Token): string {
  try {
    const payload = accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return String(JSON.parse(atob(payload)).sub);
  } catch {
    return accessToken;
  }
}

/** Loads the page again, so nothing of the previous person stays in memory. */
const leave = () => window.location.replace("/");

/** This tab's token, after checking what the other tabs did. Null if its person is no longer logged in. */
export function currentToken(): Token | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(TOKEN_KEY);
  if (raw === seen) return token;
  seen = raw;
  const stored = parse(raw);
  if (stored && (!owner || owner === userOf(stored))) {
    token = stored;
    owner = userOf(stored);
    listeners.forEach((listener) => listener(stored));
  } else {
    const ended = token !== null;
    token = null;
    // If there is something unsaved the browser asks first. Whoever stays can copy it, or log in again
    // in another tab and save it, but can't send it as someone else.
    if (ended) leave();
  }
  return token;
}

export function startSession(started: Token): void {
  token = started;
  owner = userOf(started);
  seen = JSON.stringify(started);
  localStorage.setItem(TOKEN_KEY, seen);
}

/** Logs out, in every tab, and goes to the login page. */
export function endSession({ expired = false } = {}): void {
  token = null;
  seen = null;
  localStorage.removeItem(TOKEN_KEY);
  if (expired) localStorage.setItem("sessionExpired", "true");
  window.location.replace("/login");
}

/** Tells when this tab gets a token from another one. Returns how to stop. */
export function watchSession(onToken: (token: Token) => void): () => void {
  const onStorage = () => { currentToken(); };
  const onPageShow = (e: PageTransitionEvent) => {
    // The back button can show a page as it was, with the session that has since ended.
    if (e.persisted && !currentToken() && owner) leave();
  };
  listeners.add(onToken);
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onPageShow);
  return () => {
    listeners.delete(onToken);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onPageShow);
  };
}
