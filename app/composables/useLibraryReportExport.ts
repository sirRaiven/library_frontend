import type { LibraryReportBranding, LibraryReportDocument } from "~/types/libraryReports";
import { formatValue } from "~/utils/report-export/shared";
import { previewAndPrint } from "~/utils/report-export/print";

export function useLibraryReportExport() {
  async function exportReport(
    format:
      | "pdf"
      | "docx"
      | "xlsx",
    report: LibraryReportDocument,
    branding: LibraryReportBranding,
  ) {
    if (!import.meta.client) {
      throw new Error(
        "Report export is available only in the browser.",
      );
    }

    if (format === "pdf") {
      const { exportPdf } = await import("~/utils/report-export/pdf");
      return exportPdf(
        report,
        branding,
      );
    }

    if (format === "docx") {
      const { exportDocx } = await import("~/utils/report-export/docx");
      return exportDocx(
        report,
        branding,
      );
    }

    const { exportXlsx } = await import("~/utils/report-export/xlsx");
    return exportXlsx(
      report,
      branding,
    );
  }

  return {
    exportReport,
    previewAndPrint,
    formatValue,
  };
}
