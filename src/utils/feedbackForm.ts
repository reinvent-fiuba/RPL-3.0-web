/**
 * Link to the feedback Google Form, with some answers already filled in.
 *
 * `template` is the form's "get pre-filled link", made by typing {page} and {user} as the answers.
 * Google may give the braces encoded, so both spellings are replaced.
 */
export function feedbackFormUrl(template: string, page: string, user?: string): string {
  const fill = (url: string, name: string, value: string) =>
    url.replace(new RegExp(`(\\{|%7B)${name}(\\}|%7D)`, "gi"), () => encodeURIComponent(value));
  return fill(fill(template, "page", page), "user", user ?? "");
}
