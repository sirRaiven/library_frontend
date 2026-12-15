import type { LibraryReportBranding, LibraryReportDocument } from "~/types/libraryReports";

import { formatValue, totalRows, loadImage, reportFilename, addressLines } from "./shared";

export async function exportPdf(
  report: LibraryReportDocument,
  branding: LibraryReportBranding,
) {
  const [{ jsPDF }, autoTableModule] =
    await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);

  const autoTable =
    autoTableModule.default;
  const widest =
    Math.max(
      ...report.tables.map(
        (table) => table.columns.length,
      ),
      1,
    );
  const orientation =
    widest > 7
      ? "landscape"
      : "portrait";

  const doc = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  });

  const [
    institutionLogo,
    libraryLogo,
  ] = await Promise.all([
    loadImage(
      branding.institutionLogoUrl,
    ),
    loadImage(
      branding.libraryLogoUrl,
    ),
  ]);

  const pageWidth =
    doc.internal.pageSize.getWidth();
  const pageHeight =
    doc.internal.pageSize.getHeight();
  const margin = 12;

  function drawHeader(
    pageTitle = report.title,
  ) {
    const logoSize = 17;
    const headerWidth =
      Math.min(
        pageWidth -
          margin * 2,
        158,
      );
    const headerLeft =
      (pageWidth -
        headerWidth) /
      2;
    const headerRight =
      headerLeft +
      headerWidth;
    const address =
      addressLines(
        branding.address,
      ).slice(0, 2);

    if (institutionLogo) {
      doc.addImage(
        institutionLogo.dataUrl,
        institutionLogo.extension ===
          "jpeg"
          ? "JPEG"
          : "PNG",
        headerLeft,
        8,
        logoSize,
        logoSize,
      );
    }

    if (libraryLogo) {
      doc.addImage(
        libraryLogo.dataUrl,
        libraryLogo.extension ===
          "jpeg"
          ? "JPEG"
          : "PNG",
        headerRight -
          logoSize,
        8,
        logoSize,
        logoSize,
      );
    }

    doc.setTextColor(0, 0, 0);
    doc.setFont(
      "times",
      "bold",
    );
    doc.setFontSize(12);
    doc.text(
      branding.schoolName,
      pageWidth / 2,
      11.5,
      {
        align:
          "center",
      },
    );

    doc.setFont(
      "helvetica",
      "normal",
    );
    doc.setFontSize(8.5);

    if (address.length) {
      doc.text(
        address,
        pageWidth / 2,
        16,
        {
          align:
            "center",
          lineHeightFactor:
            1.1,
        },
      );
    }

    doc.setFont(
      "times",
      "bold",
    );
    doc.setFontSize(10);
    doc.text(
      branding.officeName,
      pageWidth / 2,
      address.length > 1
        ? 24
        : 21,
      {
        align:
          "center",
      },
    );

    doc.setDrawColor(
      0,
      0,
      0,
    );
    doc.setLineWidth(
      0.7,
    );
    doc.line(
      headerLeft +
        3,
      29,
      headerRight -
        3,
      29,
    );

    doc.setTextColor(
      15,
      23,
      42,
    );
    doc.setFont(
      "times",
      "bold",
    );
    doc.setFontSize(14);
    doc.text(
      pageTitle.toUpperCase(),
      pageWidth / 2,
      38,
      {
        align:
          "center",
      },
    );

    doc.setFont(
      "helvetica",
      "normal",
    );
    doc.setFontSize(8);
    doc.setTextColor(
      71,
      85,
      105,
    );
    doc.text(
      `Period: ${report.periodLabel}`,
      margin,
      44,
    );
    doc.text(
      `Generated: ${formatValue(
        report.generatedAt,
        "datetime",
      )}`,
      pageWidth -
        margin,
      44,
      {
        align:
          "right",
      },
    );
  }

  drawHeader();

  let y = 51;

  if (report.description) {
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const lines = doc.splitTextToSize(
      report.description,
      pageWidth - margin * 2,
    );
    doc.text(lines, margin, y);
    y += lines.length * 4 + 2;
  }

  for (
    let tableIndex = 0;
    tableIndex <
    report.tables.length;
    tableIndex += 1
  ) {
    const table =
      report.tables[tableIndex];

    if (!table) continue;

    if (y > pageHeight - 45) {
      doc.addPage();
      drawHeader(table.title);
      y = 51;
    }

    doc.setTextColor(
      15,
      23,
      42,
    );
    doc.setFont(
      "helvetica",
      "bold",
    );
    doc.setFontSize(10);
    doc.text(
      table.title,
      margin,
      y,
    );
    y += 4;

    if (table.description) {
      doc.setTextColor(
        100,
        116,
        139,
      );
      doc.setFont(
        "helvetica",
        "normal",
      );
      doc.setFontSize(7);
      const lines =
        doc.splitTextToSize(
          table.description,
          pageWidth -
            margin * 2,
        );
      doc.text(
        lines,
        margin,
        y,
      );
      y +=
        lines.length * 3.2 +
        1;
    }

    autoTable(doc, {
      startY: y,
      head: [
        table.columns.map(
          (item) => item.label,
        ),
      ],
      body: totalRows(table).map(
        (row, rowIndex) =>
          table.columns.map(
            (item) =>
              formatValue(
                row[item.key],
                item.format,
              ),
          ),
      ),
      margin: {
        left: margin,
        right: margin,
        bottom: 15,
      },
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize:
          table.columns.length >
          10
            ? 5.8
            : 7,
        cellPadding: 1.4,
        lineColor: [
          203,
          213,
          225,
        ],
        lineWidth: 0.15,
        overflow:
          "linebreak",
        valign: "middle",
      },
      headStyles: {
        fillColor: [
          11,
          38,
          66,
        ],
        textColor: [
          255,
          255,
          255,
        ],
        fontStyle: "bold",
      },
      didParseCell(data) {
        if (
          table.totalRow &&
          data.section ===
            "body" &&
          data.row.index ===
            table.rows.length
        ) {
          data.cell.styles.fontStyle =
            "bold";
          data.cell.styles.fillColor =
            [226, 232, 240];
        }
      },
    });

    y =
      (doc as any)
        .lastAutoTable
        .finalY +
      8;
  }

  if (report.notes?.length) {
    if (y > pageHeight - 35) {
      doc.addPage();
      drawHeader("Report Notes");
      y = 51;
    }

    doc.setFont(
      "helvetica",
      "bold",
    );
    doc.setFontSize(9);
    doc.setTextColor(
      15,
      23,
      42,
    );
    doc.text(
      "Notes",
      margin,
      y,
    );
    y += 4;

    doc.setFont(
      "helvetica",
      "normal",
    );
    doc.setFontSize(7);
    doc.setTextColor(
      71,
      85,
      105,
    );

    for (const note of report.notes) {
      const lines =
        doc.splitTextToSize(
          `• ${note}`,
          pageWidth -
            margin * 2,
        );
      doc.text(
        lines,
        margin,
        y,
      );
      y +=
        lines.length * 3.2 +
        1;
    }
  }


  if (
    branding.signatoryName.trim()
  ) {
    if (
      y >
      pageHeight - 34
    ) {
      doc.addPage();
      drawHeader(
        "Certification",
      );
      y = 55;
    }

    const centerX =
      pageWidth -
      margin -
      34;

    doc.setDrawColor(
      71,
      85,
      105,
    );
    doc.line(
      centerX - 28,
      y + 9,
      centerX + 28,
      y + 9,
    );

    doc.setTextColor(
      15,
      23,
      42,
    );
    doc.setFont(
      "helvetica",
      "bold",
    );
    doc.setFontSize(8);
    doc.text(
      branding.signatoryName,
      centerX,
      y + 14,
      {
        align: "center",
      },
    );

    doc.setFont(
      "helvetica",
      "normal",
    );
    doc.setTextColor(
      71,
      85,
      105,
    );
    doc.setFontSize(7);
    doc.text(
      branding.signatoryTitle,
      centerX,
      y + 18,
      {
        align: "center",
      },
    );
  }

  const pageCount =
    doc.getNumberOfPages();

  for (
    let page = 1;
    page <= pageCount;
    page += 1
  ) {
    doc.setPage(page);
    doc.setDrawColor(
      203,
      213,
      225,
    );
    doc.line(
      margin,
      pageHeight - 10,
      pageWidth - margin,
      pageHeight - 10,
    );
    doc.setFontSize(6.5);
    doc.setTextColor(
      100,
      116,
      139,
    );
    doc.text(
      `Prepared by: ${branding.preparedBy || "SNCBT Library"}`,
      margin,
      pageHeight - 6,
    );
    doc.text(
      `Page ${page} of ${pageCount}`,
      pageWidth - margin,
      pageHeight - 6,
      { align: "right" },
    );
  }

  doc.save(
    reportFilename(
      report,
      "pdf",
    ),
  );
}

