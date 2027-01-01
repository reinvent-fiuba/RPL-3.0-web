/** What the APIs answer in English, for the errors that people can run into. */
const TRANSLATIONS: Record<string, string> = {
  "Username already exists": "Ya existe una cuenta con ese usuario.",
  "Email already exists": "Ya existe una cuenta con ese email.",
  "Course already exists with this name, university and semester":
    "Ya existe un curso con ese nombre, universidad y semestre.",
  "Activity already exists with this name in this category": "Ya hay una actividad con ese nombre en esa categoría.",
};

/** The text to show for a failed request (what `request` throws): the API's message if it is one for
 *  people, or `fallback`. A 422 brings a list of objects instead of a text, which React can't show. */
export function apiErrorText(error: unknown, fallback: string): string {
  const detail = (error as { err?: { detail?: unknown } } | undefined)?.err?.detail;
  if (typeof detail !== "string" || !detail || detail === "Internal Server Error") return fallback;
  return TRANSLATIONS[detail] ?? detail;
}
