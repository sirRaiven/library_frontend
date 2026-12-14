/** Presentation only: do not use these strings for lookups, filters or stored codes. */
export function displayText(value: string | null | undefined): string {
  return (value ?? "").replace(/[ \t]*[·•∙⋅][ \t]*/gu, ", ");
}
export function displayProgram(value: string | null | undefined): string {
  const name = value ?? "";
  return displayText(name.replace(/^(BS|BA|BSEd|BEEd|BSc|AB)\s*[·•∙⋅]\s*/i, "$1 in "));
}
