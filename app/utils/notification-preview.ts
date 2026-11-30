export interface PreviewNotification {
  documentId: string;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  occurredAt: string | null;
  actionUrl?: string | null;
  actionLabel?: string | null;
  sourceType?: string | null;
  metadata?: Record<string, unknown> | null;
}
export type PreviewFilter = 'active' | 'unread';

// Never open external links or other portals from a stored notification.
export function notificationPreviewAction(item: PreviewNotification, portalPath: string): string | undefined {
  const prefix = portalPath === '/student/notifications' ? '/student/' : portalPath === '/librarian/notifications' ? '/librarian/' : '';
  if (!prefix) return undefined;
  if (prefix === '/librarian/') {
    const source = String(item.sourceType ?? '').toLowerCase();
    const label = String(item.actionLabel ?? '').toLowerCase();
    if (source.includes('student registration') || label.includes('registration approval') || String(item.metadata?.requestType ?? '').toLowerCase() === 'registration' || item.title.toLowerCase().includes('student registration')) {
      const studentNo = String(item.metadata?.studentNo ?? '');
      if (item.title.toLowerCase() === 'new student registered' && studentNo) return `/librarian/students?studentNo=${encodeURIComponent(studentNo)}`;
      return `/librarian/student-registration-approvals?legacy=1${studentNo ? `&studentNo=${encodeURIComponent(studentNo)}` : ''}`;
    }
  }
  const raw = item.actionUrl;
  if (typeof raw !== 'string' || !raw.startsWith(prefix) || /[\\\x00-\x20]/.test(raw)) return undefined;
  try {
    const url = new URL(raw, 'https://library.invalid');
    if (url.origin !== 'https://library.invalid' || !url.pathname.startsWith(prefix) || /%(2f|5c|25)/i.test(url.pathname)) return undefined;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return undefined; }
}
