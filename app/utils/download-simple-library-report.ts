import type { SimpleLibraryReport } from "~/utils/librarian-export-choices";
import type { LibraryReportDocument, LibraryReportRow } from "~/types/libraryReports";
import { standardReportBranding } from "./report-export/branding";
import { formatValue } from "./report-export/shared";

export type SimpleReportFormat = "pdf" | "xlsx" | "docx";

// Keep the existing report selection/data contracts. All document formats now
// share the same branded rendering pipeline instead of maintaining two sets.
export function toBrandedReport(report: SimpleLibraryReport): LibraryReportDocument {
  return {
    type: "custom-summary",
    title: report.title,
    description: report.context || "",
    category: "Overview",
    generatedAt: new Date().toISOString(),
    periodLabel: report.period || formatValue(report.date, "date"),
    filters: {},
    metrics: [],
    tables: report.tables.map((table, index) => {
      const columns = table.columns.map((column, i) => ({ ...column, key: `column${i}` }));
      const row = (values: typeof table.rows[number]): LibraryReportRow =>
        Object.fromEntries(columns.map((column, i) => [column.key, values[i]]));
      return {
        id: `table${index}`,
        title: table.title || (index === 0 ? report.title : `Records ${index + 1}`),
        columns,
        rows: table.rows.map(row),
        ...(table.total ? { totalRow: row(table.total) } : {}),
      };
    }),
  };
}

export async function downloadSimpleLibraryReport(report: SimpleLibraryReport, format: SimpleReportFormat) {
  const filename = `${report.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${report.date}.${format}`;
  const document = toBrandedReport(report);
  const branding = standardReportBranding();
  if (format === "pdf") {
    const { exportPdf } = await import("./report-export/pdf");
    return exportPdf(document, branding, filename);
  }
  if (format === "xlsx") {
    const { exportXlsx } = await import("./report-export/xlsx");
    return exportXlsx(document, branding, filename, false);
  }
  const { exportDocx } = await import("./report-export/docx");
  return exportDocx(document, branding, filename);
}
