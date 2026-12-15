import { reportPresentation } from "./presentation";
import { loadExcelJs } from "~/utils/load-exceljs";
import type { LibraryReportBranding, LibraryReportDocument } from "~/types/libraryReports";

import { downloadBlob, dateValue, formatValue, totalRows, reportFilename, loadImage } from "./shared";
import { standardReportBranding, loadReportWatermark, excelReportFooter, REPORT_GREEN, reportItemCount, worksheetLetterhead } from "./branding";

function worksheetName(
  value: string,
  existing: Set<string>,
): string {
  const base =
    value
      .replace(
        /[\\/*?:[\]]/g,
        " ",
      )
      .trim()
      .slice(0, 31) ||
    "Report";

  let candidate = base;
  let suffix = 2;

  while (
    existing.has(candidate)
  ) {
    const suffixText =
      ` ${suffix}`;
    candidate =
      `${base.slice(
        0,
        31 -
          suffixText.length,
      )}${suffixText}`;
    suffix += 1;
  }

  existing.add(candidate);
  return candidate;
}

export async function exportXlsx(
  inputReport: LibraryReportDocument,
  inputBranding: LibraryReportBranding,
  filename = reportFilename(inputReport, "xlsx"),
  includeSummary = true,
) {
  const report = reportPresentation(inputReport);
  const branding = standardReportBranding(inputBranding);
  const ExcelJS = await loadExcelJs();
  const workbook: InstanceType<typeof ExcelJS.Workbook> & { company?: string } =
    new ExcelJS.Workbook();

  workbook.creator =
    branding.preparedBy ||
    "SNCBT Library";
  workbook.company =
    branding.schoolName;
  workbook.created =
    new Date();

  const [watermark, schoolLogo, libraryLogo] = await Promise.all([
    loadReportWatermark(true), loadImage(branding.institutionLogoUrl), loadImage(branding.libraryLogoUrl),
  ]);
  const logoIds = [schoolLogo, libraryLogo].filter(logo => logo !== null).map(logo => workbook.addImage({ base64: logo!.base64, extension: logo!.extension }));
  const watermarkId = workbook.addImage({ base64: watermark.base64, extension: "png" });

  const existingNames =
    new Set<string>();

  function prepareHeader(
    sheet: any,
    lastColumn: number,
    title: string,
    numbered = false,
  ) {
    const lastLetter =
      sheet.getColumn(
        lastColumn,
      ).letter;

    worksheetLetterhead(sheet, lastColumn, branding, logoIds, numbered);
    for (const row of [5, 6]) sheet.mergeCells(`A${row}:${lastLetter}${row}`);
    sheet.getCell("A5").value = title;
    sheet.getCell("A6").value = report.periodLabel;
    for (const address of ["A5", "A6"]) {
      sheet.getCell(address).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    }
    sheet.getCell("A5").font = { bold: true, size: 14, color: { argb: "FF0F172A" } };
    sheet.getCell("A6").font = { size: 9, color: { argb: "FF64748B" } };
    sheet.getRow(5).height = 26;
    sheet.getRow(6).height = 18;
    sheet.addBackgroundImage(watermarkId);

    sheet.views = [
      {
        state: "frozen",
        ySplit: 8,
      },
    ];
    sheet.pageSetup = {
      orientation:
        lastColumn > 7
          ? "landscape"
          : "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9,
      printTitlesRow: "1:8",
      margins: {
        left: 0.25,
        right: 0.25,
        top: 0.5,
        bottom: 0.65,
        header: 0.2,
        footer: 0.2,
      },
    };
    sheet.headerFooter = { oddFooter: excelReportFooter(branding.preparedBy) };
  }

  if (includeSummary || report.tables.length === 0) {
  const summary =
    workbook.addWorksheet(
      worksheetName(
        "Summary",
        existingNames,
      ),
    );

  prepareHeader(
    summary,
    6,
    report.title,
  );

  let rowNumber = 8;

  summary.getCell(
    `A${rowNumber}`,
  ).value =
    "Summary";
  summary.getCell(
    `A${rowNumber}`,
  ).font = {
    bold: true,
    size: 12,
    color: {
      argb: `FF${REPORT_GREEN}`,
    },
  };

  rowNumber += 1;

  const informationRows: Array<[string, string | number]> = [
    ...(report.description && report.description.trim() !== report.title.trim() ? [["Description", report.description] as [string, string]] : []),
    ...report.metrics.map(metric => [metric.label, metric.format === "currency" || metric.format === "percent" ? formatValue(metric.value, metric.format) : metric.value] as [string, string | number]),
  ];
  for (
    const [
      label,
      value,
    ] of informationRows
  ) {
    const row =
      summary.getRow(
        rowNumber,
      );

    row.values = [
      label,
      value,
    ];

    row.getCell(1).font = {
      bold: true,
      color: {
        argb: "FF475569",
      },
    };

    row.getCell(2)
      .alignment = {
        wrapText: true,
        vertical: "top",
      };

    rowNumber += 1;
  }

  if (
    branding.signatoryName.trim()
  ) {
    rowNumber += 2;
    summary.getCell(
      `A${rowNumber}`,
    ).value =
      "Certified / Approved By";
    summary.getCell(
      `A${rowNumber}`,
    ).font = {
      bold: true,
      color: {
        argb: "FF64748B",
      },
    };

    rowNumber += 2;
    summary.getCell(
      `A${rowNumber}`,
    ).value =
      branding.signatoryName;
    summary.getCell(
      `A${rowNumber}`,
    ).font = {
      bold: true,
      size: 11,
    };

    rowNumber += 1;
    summary.getCell(
      `A${rowNumber}`,
    ).value =
      branding.signatoryTitle;
  }

  summary.columns = [
    { width: 30 },
    { width: 20 },
    { width: 55 },
    { width: 15 },
    { width: 15 },
    { width: 15 },
  ];

  }

  for (const table of report.tables) {
    const sheet =
      workbook.addWorksheet(
        worksheetName(
          table.title,
          existingNames,
        ),
      );

    prepareHeader(
      sheet,
      Math.max(
        table.columns.length,
        5,
      ),
      table.title,
      true,
    );

    const description = table.description || (!includeSummary && table === report.tables[0] ? report.description : "");
    if (description) {
      const lastLetter =
        sheet.getColumn(
          Math.max(
            table.columns.length,
            5,
          ),
        ).letter;
      sheet.mergeCells(
        `A7:${lastLetter}7`,
      );
      sheet.getCell("A7").value =
        description;
      sheet.getCell(
        "A7",
      ).alignment = {
        wrapText: true,
      };
      sheet.getRow(7).height =
        28;
    }

    const headerRow =
      sheet.getRow(8);
    headerRow.values =
      table.columns.map(
        (item) => item.label,
      );
    headerRow.font = {
      bold: true,
      color: {
        argb: "FFFFFFFF",
      },
    };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: {
        argb: `FF${REPORT_GREEN}`,
      },
    };
    headerRow.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    headerRow.height = 30;

    if (!table.rows.length && !table.totalRow) sheet.getCell("A9").value = "No records found";
    totalRows(table).forEach(
      (reportRow, index) => {
        const row =
          sheet.getRow(
            9 + index,
          );
        row.values =
          table.columns.map(
            (item) =>
              reportRow[
                item.key
              ] ??
              "",
          );
        row.alignment = {
          vertical: "top",
          wrapText: true,
        };

        table.columns.forEach(
          (
            item,
            columnIndex,
          ) => {
            const cell =
              row.getCell(
                columnIndex + 1,
              );

            if (columnIndex === 0) cell.alignment = { horizontal: "center", vertical: "middle" };
            if (
              item.format ===
              "currency"
            ) {
              cell.numFmt =
                '"₱"#,##0.00';
            } else if (
              item.format ===
              "number"
            ) {
              cell.numFmt =
                "#,##0";
            } else if (
              item.format ===
                "date" ||
              item.format ===
                "datetime"
            ) {
              const parsed =
                dateValue(
                  cell.value,
                );

              if (parsed) {
                cell.value =
                  parsed;
                cell.numFmt =
                  item.format ===
                  "datetime"
                    ? "mmm d, yyyy h:mm AM/PM"
                    : "mmm d, yyyy";
              }
            }
          },
        );

        if (
          table.totalRow &&
          index ===
            table.rows.length
        ) {
          row.font = {
            bold: true,
          };
          row.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: {
              argb: "FFE2E8F0",
            },
          };
        }
      },
    );

    table.columns.forEach(
      (item, index) => {
        sheet.getColumn(
          index + 1,
        ).width =
          index === 0 ? 7 : Math.max(index === 1 ? 19 : 0, item.width ??
          Math.min(
            Math.max(
              item.label.length +
                4,
              14,
            ),
            36,
          ));
      },
    );

    for (let col = table.columns.length + 1; col <= 5; col++) sheet.getColumn(col).width = 16;

    // Summary totals and row count are excluded from the editable data filter.
    const countRow = sheet.getRow(9 + Math.max(totalRows(table).length, 1));
    if (table.columns.length > 1) sheet.mergeCells(countRow.number, 1, countRow.number, table.columns.length);
    countRow.getCell(1).value = reportItemCount(table.rows.length);
    countRow.font = { bold: true, color: { argb: "FF0F172A" } };
    countRow.getCell(1).alignment = { horizontal: "right", vertical: "middle" };
    countRow.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7F2EC" } };
    countRow.height = 20;

    sheet.autoFilter = {
      from: {
        row: 8,
        column: 1,
      },
      to: {
        row: 8 + table.rows.length,
        column:
          table.columns.length,
      },
    };
  }

  const buffer =
    await workbook.xlsx.writeBuffer();

  downloadBlob(
    new Blob([buffer], {
      type:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    filename,
  );
}

