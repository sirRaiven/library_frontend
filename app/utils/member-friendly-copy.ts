import { displayText } from "./display-text";
// Presentation only. Never use these labels for API filters or business rules.
const labels: Record<string, string> = {
  "Circulation": "Borrowing & returns",
  "Critical": "Urgent", "Info": "Information", "Success": "Good news",
  "On process": "Being prepared", "Printed": "Card printed",
  "Acknowledged": "Received by Library", "Replacement Verified": "Replacement accepted",
  "In Use - Good": "In use (good condition)", "In Use - Needs Attention": "In use (needs attention)",
  "Lost - Will Replace": "Lost (will replace)", "Replacement Submitted": "Replacement submitted",
  "Ready for Library Return": "Ready to return",
};
export function memberLabel(value: string | null | undefined): string {
  if (!value) return "Not available";
  return Object.prototype.hasOwnProperty.call(labels, value) ? labels[value]! : displayText(value);
}
const messages: Record<string, string> = {
  "Your Student record is archived.": "Your library account is no longer active. Ask the Library for help.",
  "An active Library membership is required before creating a reservation.": "Your library membership must be active to reserve books. Ask the Library for help.",
  "Enrollment verification is required before creating a reservation.": "Visit the Library to confirm your enrollment before reserving books.",
  "You already have an active reservation for this title.": "You have already reserved this book.",
  "No reservable physical copy is recorded for this title.": "There are no copies of this book to reserve.",
  "Library policy does not allow reserving titles with an available copy.": "This book is available now. Visit the Library to borrow it instead.",
  "Student record needs attention": "Please check your library account",
  "Library Card is not yet released": "Your library card has not been released",
  "Library membership is nearing expiration": "Your membership expires soon",
  "The linked Student profile could not be found.": "We couldn’t find your student profile. Ask the Library for help.",
  "A valid authentication session is required.": "Please sign in again.",
  "Use Sign Out to close the current session.": "Use Sign Out to sign out of this device.",
  "Individual authentication-session management is not enabled.": "You can’t sign out individual devices right now.",
  "Authentication-session management is not enabled.": "You can’t sign out other devices right now.",
  "The authentication session was not found.": "That sign-in could not be found. Refresh and try again.",
  "The current authentication session could not be identified.": "We couldn’t identify this sign-in. Sign in again and try once more.",
  "This account does not have a local password that can be changed here.": "Your password cannot be changed here. Ask the Library for help.",
  "Fine amounts shown are recorded assessments, not a verified unpaid balance.": "These fines were recorded in the past. They may not be the amount you still owe.",
  "Online renewal is not enabled. Contact the Library for renewal assistance.": "To renew a borrowed book, ask Library staff for help.",
  "The device record was not found.": "We couldn’t find that device. Refresh and try again.",
  "A blocked device can only be reviewed by an administrator.": "Ask the administrator to review this blocked device.",
  "The Faculty Library account reference is unavailable.": "We couldn’t find your faculty account. Ask the Library for help.",
  "Borrowing history pagination did not advance. Please retry.": "We couldn’t load all your borrowings. Try again.",
  "Faculty loans do not receive overdue, damaged, or lost-book fines.": "Faculty members are not charged fines for overdue, damaged or lost books.",
  "A lost Library book must be replaced with a new acceptable copy and verified by the Librarian.": "Replace a lost book with a new copy that Library staff can approve.",
  "Coordinate with the Library and submit a new replacement copy for each lost book.": "Contact the Library and bring a new copy for each lost book.",
  "Use at least 6 characters, including one uppercase letter (A–Z) and one special character (e.g. @#$%). Maximum 72 UTF-8 bytes.": "Use at least 6 characters, one capital letter (A–Z) and one symbol such as @ or #. Keep your password within the length limit.",
};
export function memberMessage(value: string | null | undefined): string {
  if (!value) return "";
  if (Object.prototype.hasOwnProperty.call(messages, value)) return messages[value]!;
  const loan = /^Faculty checkout defaults to (\d+) days?, subject to an earlier Library or audit schedule when required\.$/.exec(value);
  if (loan) return `You may normally borrow for ${loan[1]} day${loan[1] === "1" ? "" : "s"}. The Library may ask for the book earlier.`;
  const lost = /^(\d+) books? awaiting replacement completion$/.exec(value);
  if (lost) return `${lost[1]} book${lost[1] === "1" ? "" : "s"} to replace`;
  return displayText(value);
}
