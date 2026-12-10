// SNC-LIBIS password policy. Keep this module identical in frontend and backend.
export const PASSWORD_REQUIREMENTS = "Use at least 6 characters, including one uppercase letter (A–Z) and one special character (e.g. @#$%). Maximum 72 UTF-8 bytes.";
export function passwordChecks(password: string) {
  return {
    length: Array.from(password).length >= 6,
    byteLimit: new TextEncoder().encode(password).length <= 72,
    uppercase: /[A-Z]/.test(password),
    special: /[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(password),
  };
}
export function meetsPasswordPolicy(password: unknown): password is string {
  return typeof password === "string" && Object.values(passwordChecks(password)).every(Boolean);
}
