// Shared with Strapi (keep the rules identical in both projects).
export type StudentInputKind = 'studentNo' | 'name' | 'suffix' | 'contactNo' | 'email' | 'address' | 'reference' | 'remarks' | 'username';
export const studentInputLimits: Record<StudentInputKind, number> = {
  studentNo: 30, name: 100, suffix: 30, contactNo: 20, email: 254,
  address: 1000, reference: 255, remarks: 1000, username: 100,
};
const nameChars = /^[\p{L}\p{M} .’'-]+$/u;
const controlChars = /[\u0000-\u001f\u007f-\u009f]/u;
export function filterStudentInput(kind: StudentInputKind, value: unknown): string {
  let text = String(value ?? '').normalize('NFC');
  switch (kind) {
    case 'studentNo': text = text.replace(/[^0-9-]/g, '').replace(/^-+/, '').replace(/-+/g, '-'); break;
    case 'name': case 'suffix': text = text.replace(/[^\p{L}\p{M} .’'-]/gu, '').toUpperCase(); break;
    case 'contactNo': text = text.replace(/[^0-9]/g, ''); break;
    case 'email': text = text.replace(/\s|[\u0000-\u001f\u007f-\u009f]/gu, ''); break;
    case 'username': text = text.toLowerCase().replace(/[^a-z0-9._-]/g, ''); break;
    default: text = text.replace(/[\u0000-\u001f\u007f-\u009f]/gu, ' ').toUpperCase();
  }
  return text.slice(0, studentInputLimits[kind]);
}
// Validation rejects malformed requests, rather than silently removing characters on the server.
export function studentInputError(kind: StudentInputKind, value: unknown, label: string, required = false): string | null {
  if (value == null || (typeof value === 'string' && !value.trim())) return required ? `${label} is required.` : null;
  if (typeof value !== 'string') return `${label} must be text.`;
  const text = value.trim().normalize('NFC');
  if (controlChars.test(value)) return `${label} contains invalid characters.`;
  if (text.length > studentInputLimits[kind]) return `${label} must not exceed ${studentInputLimits[kind]} characters.`;
  switch (kind) {
    case 'studentNo': return text.length >= 4 && /^[0-9]+(?:-[0-9]+)*$/.test(text) ? null : 'Student number must contain 4–30 characters, using digits and single hyphens between numbers.';
    case 'name': case 'suffix': return nameChars.test(text) && /\p{L}/u.test(text) && text.toUpperCase().length <= studentInputLimits[kind] ? null : `${label} may contain letters, spaces, periods, apostrophes and hyphens only.`;
    case 'contactNo': return /^[0-9]{7,20}$/.test(text) ? null : 'Contact number must contain 7–20 digits only.';
    case 'email': return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) ? null : 'Enter a valid email address.';
    case 'username': return /^[a-z0-9._-]{3,100}$/i.test(text) ? null : 'Portal username must contain 3–100 letters, digits, periods, underscores or hyphens.';
    default: return text.toUpperCase().length <= studentInputLimits[kind] ? null : `${label} is too long.`;
  }
}
export function studentProfileInputErrors(student: Record<string, unknown>, prefix = 'student.'): {name: string; message: string}[] {
  const fields = [
    ['studentNo', 'studentNo', 'Student number', true], ['firstName', 'name', 'First name', true],
    ['middleName', 'name', 'Middle name', false], ['lastName', 'name', 'Last name', true],
    ['suffix', 'suffix', 'Suffix', false], ['contactNo', 'contactNo', 'Contact number', false],
    ['email', 'email', 'Email', false], ['address', 'address', 'Address', false],
  ] as const;
  return fields.flatMap(([field, kind, label, required]) => {
    const message = studentInputError(kind, student[field], label, required);
    return message ? [{ name: prefix + field, message }] : [];
  });
}
