import { reportPresentation } from "./presentation";
import type { LibraryReportBranding, LibraryReportDocument } from "~/types/libraryReports";
import { formatValue, totalRows, loadImage, reportFilename, addressLines } from "./shared";
import { standardReportBranding, loadReportWatermark, REPORT_GREEN, REPORT_FOOTER, reportItemCount } from "./branding";

export async function exportPdf(inputReport: LibraryReportDocument, inputBranding: LibraryReportBranding, filename = reportFilename(inputReport, "pdf")) {
  const report = reportPresentation(inputReport);
  const branding = standardReportBranding(inputBranding);
  const [{ jsPDF }, { autoTable }, school, library, watermark] = await Promise.all([
    import("jspdf"), import("jspdf-autotable"), loadImage(branding.institutionLogoUrl),
    loadImage(branding.libraryLogoUrl), loadReportWatermark(),
  ]);
  const wide = report.tables.some(table => table.columns.length > 7);
  const doc = new jsPDF({ orientation: wide ? "landscape" : "portrait", unit: "mm", format: "a4", compress: true });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const margin = 12, bottom = 19, usable = width - 2 * margin;
  const logos = [school, library].filter(image => image !== null);
  const logoSize = 18, logoGap = 2;
  const logoBlock = logos.length ? logos.length * logoSize + (logos.length - 1) * logoGap + 4 : 0;
  const textX = margin + logoBlock;
  const brandWidth = usable - logoBlock;
  doc.setFont("helvetica", "bold"); doc.setFontSize(11);
  const schoolLines = doc.splitTextToSize(branding.schoolName, brandWidth);
  const addressY = 12 + schoolLines.length * 4.4;
  const officeY = addressY + 9;
  const ruleY = Math.max(officeY + 3, 10 + logoSize + 4);
  doc.setFontSize(14);
  const titleLines = doc.splitTextToSize(report.title, usable);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8);
  const metaLines = doc.splitTextToSize(report.periodLabel || "", usable);
  const titleY = ruleY + 7;
  const metaY = titleY + titleLines.length * 5.5;
  const top = metaY + metaLines.length * 3.7 + 5;
  const decorated = new Set<number>();
  function decoratePage() {
    const page = doc.getCurrentPageInfo().pageNumber;
    if (decorated.has(page)) return;
    decorated.add(page);
    const size = Math.min(width, height) * .55;
    doc.addImage(watermark!.dataUrl, "PNG", (width - size) / 2, (height - size) / 2, size, size, "sncbt-watermark");
    logos.forEach((logo, index) => doc.addImage(logo!.dataUrl, logo!.extension === "jpeg" ? "JPEG" : "PNG", margin + index * (logoSize + logoGap), 8 + Math.max(0, (ruleY - 11 - logoSize) / 2), logoSize, logoSize));
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(`#${REPORT_GREEN}`);
    doc.text(schoolLines, textX, 12, { lineHeightFactor: 1.1 });
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor("#475569");
    doc.text(addressLines(branding.address), textX, addressY, { lineHeightFactor: 1.15 });
    doc.setFontSize(8); doc.text(branding.officeName, textX, officeY);
    doc.setDrawColor("#C7D9D1"); doc.setLineWidth(.25); doc.line(margin, ruleY, width - margin, ruleY);
    doc.setTextColor("#0F172A"); doc.setFont("helvetica", "bold"); doc.setFontSize(14);
    doc.text(titleLines, width / 2, titleY, { align: "center", lineHeightFactor: 1.1 });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor("#475569");
    doc.text(metaLines, width / 2, metaY, { align: "center", lineHeightFactor: 1.1 });
  }
  decoratePage();
  let y = top;
  const nextPage = () => { doc.addPage(); decoratePage(); y = top; };
  function writeLines(text: string, size = 8, bold = false) {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size);
    const lines: string[] = doc.splitTextToSize(text, usable);
    for (const line of lines) {
      if (y + 4 > height - bottom) nextPage();
      doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(bold ? "#0F172A" : "#475569");
      doc.text(line, margin, y); y += size * .43 + .5;
    }
    y += 2;
  }
  if (report.description && report.description.trim() !== report.title.trim()) writeLines(report.description);
  for (const table of report.tables) {
    if (y > height - bottom - 20) nextPage();
    if (table.title !== report.title) writeLines(table.title, 10, true);
    if (table.description) writeLines(table.description, 7);
    if (y > height - bottom - 12) nextPage();
    const rows: any[][] = totalRows(table).map(row => table.columns.map(column => formatValue(row[column.key], column.format).replace(/₱/g, "PHP ")));
    if (!rows.length) rows.push([{ content: "No records found", colSpan: table.columns.length }]);
    rows.push([{ content: reportItemCount(table.rows.length), colSpan: table.columns.length, styles: { halign: "right", fontStyle: "bold", fillColor: [231,242,236] } }]);
    autoTable(doc, {
      startY: y,
      head: [table.columns.map(column => column.label)],
      body: rows,
      margin: { top, left: margin, right: margin, bottom },
      theme: "grid",
      columnStyles: { 0: { cellWidth: 9, halign: "center" } },
      styles: { font: "helvetica", fontSize: table.columns.length > 10 ? 5.8 : 7.5, cellPadding: 1.5, lineColor: [203,213,225], lineWidth: .15, overflow: "linebreak", valign: "middle", fillColor: false },
      bodyStyles: { fillColor: false }, alternateRowStyles: { fillColor: false },
      headStyles: { fillColor: [6,95,70], textColor: [255,255,255], fontStyle: "bold" },
      willDrawPage: decoratePage,
      didParseCell(data) {
        if (data.column.index === 0 && data.cell.colSpan === 1) data.cell.styles.halign = "center";
        if (table.totalRow && data.section === "body" && data.row.index === table.rows.length) {
          data.cell.styles.fontStyle = "bold"; data.cell.styles.fillColor = [231,242,236];
        }
      },
    });
    y = (doc as any).lastAutoTable.finalY + 8;
  }
  if (report.notes?.length) { writeLines("Notes", 9, true); for (const note of report.notes) writeLines(note, 7); }
  if (branding.signatoryName.trim()) {
    if (y + 22 > height - bottom) nextPage();
    const x = width - margin - 34;
    doc.setDrawColor("#475569"); doc.line(x - 28, y + 9, x + 28, y + 9);
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor("#0F172A"); doc.text(branding.signatoryName, x, y + 14, { align: "center" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.text(branding.signatoryTitle, x, y + 18, { align: "center" });
  }
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page); doc.setDrawColor("#C7D9D1"); doc.setLineWidth(.25); doc.line(margin, height - 13, width - margin, height - 13);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor("#475569");
    doc.text(REPORT_FOOTER, margin, height - 9);
    doc.text(`Page ${page} of ${pages}`, width - margin, height - 9, { align: "right" });
    doc.text(doc.splitTextToSize(`Prepared by: ${branding.preparedBy}`, usable)[0] || "", margin, height - 5);
  }
  doc.save(filename);
}
