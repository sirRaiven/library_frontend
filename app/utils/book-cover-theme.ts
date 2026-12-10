/** Stable visual grouping. Colors are decorative, never a circulation status. */
export type BookCoverTheme = "indigo" | "plum" | "rust" | "teal" | "forest" | "blue" | "ochre" | "slate";

const classificationThemes: readonly BookCoverTheme[] = [
  "indigo", "plum", "ochre", "teal", "rust", "forest", "blue", "rust", "plum", "ochre",
];

export function bookCoverTheme(classification?: string | null, callNumber?: string | null, category?: string | null): BookCoverTheme {
  for (const value of [classification, callNumber]) {
    const match = value?.trim().match(/^(\d{3})(?:[.\s]|$)/);
    if (match) return classificationThemes[Number(match[1][0])] ?? "slate";
  }
  const text = category?.trim().toLowerCase() ?? "";
  if (/computer|information technology|programming/.test(text)) return "indigo";
  if (/health|medicine|nursing/.test(text)) return "blue";
  if (/criminology|law|social/.test(text)) return "teal";
  if (/filipiniana|history|culture/.test(text)) return "ochre";
  if (/literature|language|fiction/.test(text)) return "plum";
  if (/science|mathematics/.test(text)) return "forest";
  if (/art|design|architecture/.test(text)) return "rust";
  return "slate";
}
