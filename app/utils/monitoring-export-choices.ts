import type { AdminMonitoringReport, AdminMonitoringReportType } from "~/composables/useAdminMonitoring";
import { libraryReportDate, type LibrarianExportChoice, type SimpleLibraryReport } from "~/utils/librarian-export-choices";
export function monitoringReportDocument(result: AdminMonitoringReport): SimpleLibraryReport {
  return { title: result.title, date: libraryReportDate(), period: `${result.filters.dateFrom} to ${result.filters.dateTo}`,
    context: `${result.returned} of ${result.total} matching records${result.truncated ? " (limited results)" : ""}`,
    tables: [{ columns: result.columns.map(column => ({label: column.label})), rows: result.rows.map(row => result.columns.map(column => row[column.key])) }] };
}
export function monitoringExportChoices(kind: "sessions" | "devices", generate: (type: AdminMonitoringReportType, filters: Record<string, unknown>) => Promise<AdminMonitoringReport>, accountType: () => string): LibrarianExportChoice[] {
  const options: Array<{value: AdminMonitoringReportType; label: string}> = kind === "sessions" ? [{value:"active-session-register",label:"Active sign-ins"},{value:"session-revocations",label:"Ended sign-ins"}] : [{value:"device-register",label:"Devices"},{value:"new-device-register",label:"New devices"}];
  return options.map(option => ({ label: option.label, dated: true, scope: "Includes up to 5,000 matching records for the selected dates and account type. Other screen filters are not applied.", async load(period) {
    return monitoringReportDocument(await generate(option.value, {dateFrom: period.from, dateTo: period.to, profileType: accountType(), limit: 5000}));
  }}));
}
