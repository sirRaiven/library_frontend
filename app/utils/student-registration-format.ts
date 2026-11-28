// Keep display text separate from credentials and canonical option codes.
export function upperStudentText(value: unknown): string {
  return String(value ?? "").toUpperCase();
}
export const sectionOptions = [
  { label: "Not assigned", value: "__unassigned__" },
  ...Array.from({ length: 26 }, (_, index) => {
    const letter = String.fromCharCode(65 + index);
    return { label: letter, value: letter };
  }),
];
export function sectionFromSelection(value: unknown): string {
  return typeof value === "string" && /^[A-Z]$/.test(value) ? value : "";
}
export function validStudentSection(value: unknown): boolean {
  return value == null || value === "" || (typeof value === "string" && /^[A-Z]$/.test(value));
}
export function compactYearSection(year: number | null | undefined, section: string | null | undefined, fallback = ""): string {
  const letter = (section ?? "").trim().toUpperCase();
  if (!year) return letter || fallback;
  if (/^[A-Z]$/.test(letter)) return `${year}${letter}`;
  // Historical combined sections are already formatted; avoid duplicating the year.
  if (new RegExp(`^${year}[A-Z]$`).test(letter)) return letter;
  return [fallback || String(year), letter].filter(Boolean).join(" • ");
}
