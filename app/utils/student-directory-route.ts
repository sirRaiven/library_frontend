/** Keep a one-shot record editor target separate from the visible directory search. */
export type StudentEditTarget = { documentId: string; studentNo: string };
function singleQueryValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
export function readStudentDirectoryIntent(query: Record<string, unknown>) {
  const editRequested = Object.prototype.hasOwnProperty.call(query, "edit");
  const documentId = singleQueryValue(query.edit);
  const studentNo = singleQueryValue(query.editStudentNo) || singleQueryValue(query.studentNo);
  return {
    editRequested,
    edit: editRequested && documentId && studentNo ? { documentId, studentNo } : null,
    search: editRequested ? "" : singleQueryValue(query.studentNo),
  };
}
export function withoutStudentEditQuery<T extends Record<string, unknown>>(query: T): T {
  const result = { ...query };
  if (Object.prototype.hasOwnProperty.call(query, "edit")) {
    delete result.edit;
    delete result.editStudentNo;
    delete result.studentNo;
  }
  return result;
}
type EditLookupPage<T> = { data: T[]; meta: { pagination: { pageCount: number } } };
/** Search is only a lookup hint; the document ID must match before editing. */
export async function findStudentEditTarget<T extends { documentId: string }>(
  target: StudentEditTarget,
  list: (input: { search: string; page: number; pageSize: number }) => Promise<EditLookupPage<T>>,
  isCurrent: () => boolean = () => true,
): Promise<T | null> {
  for (let page = 1; page <= 200 && isCurrent(); page++) {
    const response = await list({ search: target.studentNo, page, pageSize: 50 });
    if (!isCurrent()) return null;
    const match = response.data.find(student => student.documentId === target.documentId);
    if (match) return match;
    if (!response.data.length || page >= response.meta.pagination.pageCount) return null;
  }
  return null;
}
