import type { LibraryReportColumn, LibraryReportDocument, LibraryReportTable } from "~/types/libraryReports";

// Display-only numbering. The original report and its business totals stay intact.
// A sequential rank already identifies the row, so it need not be duplicated.
export function numberedReportTable(table: LibraryReportTable): LibraryReportTable {
  const existing = table.columns[0];
  const sequential = existing && /^(#|rank|no\.?)$/i.test(existing.label.trim()) &&
    table.rows.every((row, index) => String(row[existing.key]) === String(index + 1)) &&
    (table.totalRow?.[existing.key] == null || table.totalRow[existing.key] === "");
  if (sequential) return {
    ...table,
    columns: [{ ...existing, label: "#", align: "center", width: 7, format: "number" }, ...table.columns.slice(1)],
    ...(table.totalRow ? { totalRow: { ...table.totalRow, [existing.key]: "" } } : {}),
  };
  let key = "__reportRowNumber";
  while (table.columns.some(column => column.key === key) || table.rows.some(row => Object.hasOwn(row, key)) || (table.totalRow && Object.hasOwn(table.totalRow, key))) key += "_";
  return {
    ...table,
    columns: [{ key, label: "#", align: "center", width: 7, format: "number" }, ...table.columns.map(column => column.label.trim() === "#" ? { ...column, label: "Original no." } : column)],
    rows: table.rows.map((row, index) => ({ ...row, [key]: index + 1 })),
    ...(table.totalRow ? { totalRow: { ...table.totalRow, [key]: "" } } : {}),
  };
}

// These are generated operation identifiers, not the member, book or receipt
// identifiers that staff need. Match exact normalized labels as well as keys:
// simple exports project the original keys into column0, column1, etc.
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const transactionColumns = new Set([
  ...["borrow", "borrowing", "checkout", "return", "reservation", "membership", "visit", "fine", "request", "registrationrequest", "report", "transaction"].flatMap(prefix =>
    ["number", "no", "id", "uid", "reference", "referencenumber", "referenceno"].map(suffix => prefix + suffix)),
  "documentid", "documentuid", "recordid", "recorduid", "internalid", "databaseid", "uid",
]);
const auditContext = /\b(audit|integrity|security|diagnostic|monitoring|session|sign-in|device)\b/i;
const idKind = (column: LibraryReportColumn) => {
  const parts = [normalize(column.key), normalize(column.label)];
  if (parts.some(part => ["accessionnumber", "accessionno"].includes(part))) return "accession";
  if (parts.some(part => ["employeenumber", "employeeno"].includes(part))) return "employee";
  if (parts.some(part => ["barcodevalue", "barcode", "controlnumber", "facultylibrarybarcode"].includes(part))) return "barcode";
  return "";
};
const isBlank = (value: unknown) => value == null || value === "";
const isTotalLabel = (value: unknown) => typeof value === "string" && /^(grand\s+)?total$/i.test(value.trim());

function cleanTable(table: LibraryReportTable, report: LibraryReportDocument): LibraryReportTable {
  // Keep technical evidence in deliberately selected administrative reports.
  if (auditContext.test(`${report.title} ${table.title} ${table.id.replace(/-/g, " ")}`)) return table;
  const fineRegister = report.type === "fines-penalties" || /\b(fine|fines|payment|payments)\b/i.test(`${report.title} ${table.title}`);
  let columns = table.columns.filter(column => {
    const names = [normalize(column.key), normalize(column.label)];
    const unnecessary = names.some(name => transactionColumns.has(name) || (fineRegister && ["reference", "referenceno", "referencenumber"].includes(name)));
    // Never silently discard a non-label business total.
    return !unnecessary || (!isBlank(table.totalRow?.[column.key]) && !isTotalLabel(table.totalRow?.[column.key]));
  });
  // Collapse duplicate barcode/employee or barcode/accession fields only if
  // every listed value matches exactly. Keep distinct or partially filled IDs.
  columns = columns.filter(column => {
    if (idKind(column) !== "barcode" || !table.rows.length) return true;
    const other = columns.find(candidate => ["employee", "accession"].includes(idKind(candidate)) && table.rows.every(row =>
      !isBlank(row[candidate.key]) && !isBlank(row[column.key]) && String(row[candidate.key]) === String(row[column.key])));
    return !other || (!isBlank(table.totalRow?.[column.key]) && table.totalRow?.[column.key] !== table.totalRow?.[other.key]);
  });
  if (!columns.length) return table; // Do not create a meaningless empty data table.
  let totalRow = table.totalRow ? { ...table.totalRow } : undefined;
  if (totalRow) {
    const removedLabel = table.columns.some(column => !columns.includes(column) && isTotalLabel(totalRow?.[column.key]));
    const visibleLabel = columns.some(column => isTotalLabel(totalRow?.[column.key]));
    if (removedLabel && !visibleLabel) {
      // Totals in return/fine ledgers were labeled in the removed reference column.
      const labelColumn = columns.find(column => (!column.format || column.format === "text" || column.format === "status") && isBlank(totalRow?.[column.key]) && !/^(#|rank|no\.?)$/i.test(column.label.trim()));
      if (labelColumn) totalRow[labelColumn.key] = "TOTAL";
    }
  }
  const description = table.description?.trim();
  return { ...table, columns, ...(totalRow ? { totalRow } : {}),
    description: description && ![table.title, report.title, report.periodLabel].some(value => normalize(value || "") === normalize(description)) ? description : undefined };
}

// Clean presentation only. The source report, stored references, transaction
// dates and diagnostic metadata are unchanged.
export function reportPresentation(report: LibraryReportDocument): LibraryReportDocument {
  const periodLabel = (report.periodLabel || "")
    .replace(/(?:^|[\s;|])Generated(?:\s+(?:at|on))?\s*:\s*[^\n]*$/gim, "")
    .replace(/^\s*Period:\s*/i, "")
    .replace(/\bsnapshot\b/gi, "")
    .replace(/^Outstanding records as of report generation$/i, "Current outstanding loans")
    .replace(/\s{2,}/g, " ").trim();
  const description = (report.description || "").trim();
  // Full, untruncated monitoring counts are already in the table footer.
  // Preserve partial-result warnings and meaningful report explanations.
  const fullCount = description.match(/^([\d,]+) of ([\d,]+) matching records$/i);
  const duplicateCount = fullCount && fullCount[1].replaceAll(",", "") === fullCount[2].replaceAll(",", "") && report.tables.length === 1 && Number(fullCount[1].replaceAll(",", "")) === report.tables[0].rows.length;
  return { ...report, periodLabel,
    description: duplicateCount || [report.title, periodLabel, report.periodLabel].some(value => normalize(value || "") === normalize(description)) ? "" : description,
    tables: report.tables.map(table => numberedReportTable(cleanTable(table, report))) };
}
