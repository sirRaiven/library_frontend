export type PortalRole = "admin" | "librarian" | "student" | "faculty";
export interface PortalTask { label: string; icon: string; to: string }
const task = (role: PortalRole, path: string, label: string, icon: string): PortalTask => ({ label, icon: `i-lucide-${icon}`, to: `/${role}/${path}` });
export const mobileTasks: Record<PortalRole, PortalTask[]> = {
  admin: [task("admin", "dashboard", "Home", "house"), task("admin", "users", "Users", "users"), task("admin", "operations", "Library", "library-big"), task("admin", "system-health", "System", "settings")],
  librarian: [task("librarian", "dashboard", "Home", "house"), task("librarian", "borrow", "Borrow", "book-up"), task("librarian", "return", "Return", "book-down"), task("librarian", "visits", "Time in", "scan-line")],
  student: [task("student", "dashboard", "Home", "house"), task("student", "books", "Books", "book-open"), task("student", "borrowings", "Borrowed", "book-open-check"), task("student", "reservations", "Reserved", "bookmark-check")],
  faculty: [task("faculty", "dashboard", "Home", "house"), task("faculty", "books", "Books", "book-open"), task("faculty", "borrowings", "Borrowed", "library-big"), task("faculty", "profile", "Barcode", "scan-barcode")],
};
export function matchesTask(path: string, target: string) { return path === target || path.startsWith(`${target}/`); }
export function mobileNavigation(role: PortalRole, path: string) {
  return mobileTasks[role].map(item => ({ ...item, active: matchesTask(path, item.to) || (role === "admin" && item.to === "/admin/system-health" && matchesTask(path, "/admin/data-integrity")) }));
}
const groups: Record<PortalRole, { label: string; items: PortalTask[] }[]> = {
  admin: [
    { label: "System tools", items: [task("admin", "system-health", "System status", "server"), task("admin", "data-integrity", "Record checks", "shield-check")] },
    { label: "Library records", items: [task("admin", "data-management", "Manage records", "database"), task("admin", "archive", "Archive", "archive")] },
    { label: "Account security", items: [task("admin", "sessions", "Sign-ins", "monitor-dot"), task("admin", "devices", "Devices", "monitor-smartphone"), task("admin", "audit-logs", "Audit trail", "scroll-text")] },
  ],
  librarian: [
    { label: "Counter services", items: [task("librarian", "borrow", "Borrow", "book-up"), task("librarian", "return", "Return", "book-down"), task("librarian", "reservations", "Reservations", "bookmark-check"), task("librarian", "fines", "Fines & payments", "receipt-text"), task("librarian", "visits", "Time in", "scan-line")] },
    { label: "Book collection", items: [task("librarian", "books", "Books", "book-open"), task("librarian", "books/register", "Add book", "book-plus"), task("librarian", "books/copies", "Physical copies", "book-copy"), task("librarian", "books/import", "Import books", "file-up"), task("librarian", "books/print", "Print barcodes", "printer")] },
    { label: "Members", items: [task("librarian", "students", "Students", "graduation-cap"), task("librarian", "faculty", "Faculty", "briefcase-business"), task("librarian", "student-registration-approvals", "Registration requests", "clipboard-check"), task("librarian", "student-self-registration", "Registration QR", "qr-code")] },
    { label: "Membership & cards", items: [task("librarian", "membership-term", "Academic term", "calendar-range"), task("librarian", "memberships", "Library cards", "id-card"), task("librarian", "library-card-print", "Print cards", "printer"), task("librarian", "library-card-designer", "Card design", "palette")] },
  ],
  student: [], faculty: [],
};
export function relatedTasks(role: PortalRole, path: string) {
  const group = groups[role].find(g => g.items.some(i => matchesTask(path, i.to)));
  if (!group) return undefined;
  const current = group.items.filter(i => matchesTask(path, i.to)).sort((a,b) => b.to.length-a.to.length)[0];
  return { label: group.label, items: group.items.map(i => ({ ...i, active: i.to === current?.to })) };
}
