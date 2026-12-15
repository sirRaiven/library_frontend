import type { LibraryReportBranding } from "~/types/libraryReports";
import { loadImage } from "./shared";

export const SCHOOL_NAME = "ST. NICOLAS COLLEGE OF BUSINESS AND TECHNOLOGY";
export const SCHOOL_ADDRESS = "Mel-Vi Bldg., JASA Road, Dolores, City\nof San Fernando, Pampanga";
export const REPORT_GREEN = "065F46";
export const REPORT_FOOTER = "SNC-LIBIS | Library Department";
export const SCHOOL_WATERMARK_URL = "/sncbt-report-watermark.png";
export const SHEET_WATERMARK_URL = "/sncbt-report-watermark-sheet.png";

export function standardReportBranding(branding?: Partial<LibraryReportBranding>): LibraryReportBranding {
  return {
    schoolName: SCHOOL_NAME,
    address: SCHOOL_ADDRESS,
    officeName: "Library Department",
    institutionLogoUrl: "/sncbt-logo.png",
    libraryLogoUrl: "/sncbt-library-logo.png",
    preparedBy: branding?.preparedBy || "SNCBT Library",
    signatoryName: branding?.signatoryName || "",
    signatoryTitle: branding?.signatoryTitle || "",
  };
}

export async function loadReportWatermark(sheet = false) {
  const image = await loadImage(sheet ? SHEET_WATERMARK_URL : SCHOOL_WATERMARK_URL);
  if (!image) throw new Error("The school watermark could not be loaded. Please refresh and try again.");
  return image;
}

export function excelReportFooter(preparedBy?: string) {
  // Excel treats ampersands as formatting commands.
  const prepared = (preparedBy || "SNCBT Library").replace(/&/g, "&&").replace(/[\r\n]+/g, " ").slice(0, 60);
  return `&L&8${REPORT_FOOTER}&C&8Prepared by: ${prepared}&R&8Page &P of &N`;
}

export function excelReportPrintHeader() {
  return `&L&B&10&K${REPORT_GREEN}${SCHOOL_NAME}&B\n&8&K475569${SCHOOL_ADDRESS}`;
}

// Counts describe the rows actually listed, not quantity or currency totals.
export function reportItemCount(rowCount: number): string {
  return `Total items: ${new Intl.NumberFormat("en-US").format(rowCount)}`;
}

// All worksheet reports use a dedicated left-hand logo block. The source
// school and library marks are square; keep their original aspect ratio.
export function worksheetLetterhead(sheet: any, lastColumn: number, branding: LibraryReportBranding, logoIds: number[], numbered = false) {
  const lastLetter = sheet.getColumn(lastColumn).letter;
  const firstColumn = sheet.getColumn(1);
  const textColumn = numbered ? "C" : "B";
  firstColumn.width = numbered ? 7 : Math.max(firstColumn.width || 0, 23);
  if (numbered) sheet.getColumn(2).width = Math.max(sheet.getColumn(2).width || 0, 19);
  sheet.mergeCells(numbered ? "A1:B3" : "A1:A3");
  for (const row of [1, 2, 3]) sheet.mergeCells(`${textColumn}${row}:${lastLetter}${row}`);
  logoIds.forEach((id, index) => sheet.addImage(id, {
    tl: { nativeCol: numbered && index === 1 ? 1 : 0, nativeColOff: (numbered && index === 1 ? 15 : 4 + index * 63) * 9525, nativeRow: 0, nativeRowOff: 22 * 9525 },
    ext: { width: 55, height: 55 }, editAs: "oneCell",
  }));
  const labels = [branding.schoolName, branding.address, branding.officeName];
  labels.forEach((value, i) => {
    const cell = sheet.getCell(`${textColumn}${i + 1}`);
    cell.value = value;
    cell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
    cell.font = { name: "Arial", bold: i === 0, size: i === 0 ? 12 : 10, color: { argb: i === 0 ? `FF${REPORT_GREEN}` : "FF475569" } };
  });
  sheet.getRow(1).height = 30;
  sheet.getRow(2).height = 30;
  sheet.getRow(3).height = 15;
}
