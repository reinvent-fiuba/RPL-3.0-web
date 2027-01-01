/**
 * Custom Google Analytics events. Sends nothing when the GA tag is not loaded (dev server,
 * tests, blocked by the browser), and never throws into the app.
 *
 * Never put personal data in parameters (Google's terms forbid it, and the users are students):
 * no user IDs, names, emails, code or error text. Plain labels and course/activity IDs only.
 * Parameters show up in GA reports only after they are registered as custom dimensions.
 * `language` is the activity's language as the API returns it (c, python, go, rust).
 */
type AnalyticsEvents = {
  /** A student's solution was accepted by the API. */
  submission_sent: { language: string; test_type: "io" | "unit" };
  /** The live result is taking long (timeout), or can't be followed (error). */
  result_timeout: { language: string; reason: "timeout" | "error" };
  /** A live result came with a hint, so the student saw it. */
  hint_shown: { language: string; submission_status: string };
  /** GA4 recommended events. */
  login: { method: "password" };
  sign_up: { method: "password" };
};

type Gtag = (command: "event", name: string, params: Record<string, string>) => void;

export function trackEvent<K extends keyof AnalyticsEvents>(name: K, params: AnalyticsEvents[K]): void {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag !== "function") return;
  try {
    gtag("event", name, params);
  } catch {
    // Analytics must never break the page.
  }
}
