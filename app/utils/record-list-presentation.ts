import { displayText } from "./display-text";

const transactionLabels: Record<string, string> = {
  borrowings: "Borrowed book", returns: "Book return", reservations: "Reservation",
  memberships: "Membership", fines: "Fine", visits: "Library visit",
  "faculty-reports": "Book update", "registration-requests": "Registration request",
};
const transactionCode = /^(?:BRW|RET|RSV|MEM|FIN|VIS|FBR|FBRP|FREP|RPT|REG|REC|SRR|REQ|SRG|SREG)-[A-Z0-9-]+$/i;
const internalMeta = /^(?:user|account|document|record|event|session|device|target)\s+(?:id|uid|key)\s*[:#]?\s*\S+$/i;

export function recordListTitle(domain: string, title: string, documentId?: string): string {
  if (domain === "sessions") return "Sign-in";
  if (title === documentId || transactionCode.test(title.trim())) return transactionLabels[domain] || "Record";
  return displayText(title);
}

export function showRecordReference(domain: string, title: string, documentId?: string): boolean {
  return domain !== "sessions" && title !== documentId && transactionCode.test(title.trim());
}

export function recordListMetadata(meta: string[], subtitle: string, status: string): string[] {
  const seen = new Set([displayText(subtitle).trim().toLowerCase(), status.trim().toLowerCase()]);
  return meta.map(displayText).map(value => value.trim()).filter(value => {
    const key = value.toLowerCase();
    if (!value || transactionCode.test(value) || internalMeta.test(value) || seen.has(key)) return false;
    seen.add(key); return true;
  });
}
