import { loadExcelJs } from "~/utils/load-exceljs";
import type { LibraryReportBranding, LibraryReportDocument } from "~/types/libraryReports";

import { downloadBlob, dateValue, formatValue, totalRows, loadImage, reportFilename, addressLines } from "./shared";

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
  report: LibraryReportDocument,
  branding: LibraryReportBranding,
) {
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

  const imageIds: {
    institution?: number;
    library?: number;
  } = {};

  if (institutionLogo) {
    imageIds.institution =
      workbook.addImage({
        base64:
          institutionLogo.base64,
        extension:
          institutionLogo.extension,
      });
  }

  if (libraryLogo) {
    imageIds.library =
      workbook.addImage({
        base64:
          libraryLogo.base64,
        extension:
          libraryLogo.extension,
      });
  }

  const existingNames =
    new Set<string>();

  function prepareHeader(
    sheet: any,
    lastColumn: number,
    title: string,
  ) {
    const lastLetter =
      sheet.getColumn(
        lastColumn,
      ).letter;

    sheet.mergeCells(
      `B1:${lastLetter}1`,
    );
    sheet.mergeCells(
      `B2:${lastLetter}2`,
    );
    sheet.mergeCells(
      `B3:${lastLetter}3`,
    );
    sheet.mergeCells(
      `A5:${lastLetter}5`,
    );
    sheet.mergeCells(
      `A6:${lastLetter}6`,
    );

    sheet.getCell("B1").value =
      branding.schoolName;
    sheet.getCell("B2").value =
      addressLines(
        branding.address,
      ).join(", ");
    sheet.getCell("B3").value =
      branding.officeName;
    sheet.getCell("A5").value =
      title.toUpperCase();
    sheet.getCell("A6").value =
      `Period: ${report.periodLabel}    Generated: ${formatValue(
        report.generatedAt,
        "datetime",
      )}`;

    for (const address of [
      "B1",
      "B2",
      "B3",
      "A5",
      "A6",
    ]) {
      sheet.getCell(address)
        .alignment = {
          horizontal:
            address.startsWith("B") ||
            address === "A5"
              ? "center"
              : "left",
          vertical: "middle",
        };
    }

    sheet.getCell("B1").font = {
      bold: true,
      size: 15,
      color: {
        argb: "FF0B2642",
      },
    };
    sheet.getCell("B2").font = {
      size: 9,
      color: {
        argb: "FF000000",
      },
    };
    sheet.getCell("B3").font = {
      bold: true,
      size: 11,
      color: {
        argb: "FF000000",
      },
    };
    sheet.getCell("A5").font = {
      bold: true,
      size: 14,
      color: {
        argb: "FF0F172A",
      },
    };
    sheet.getCell("A6").font = {
      size: 9,
      color: {
        argb: "FF64748B",
      },
    };

    sheet.getRow(1).height = 22;
    sheet.getRow(2).height = 18;
    sheet.getRow(3).height = 16;
    sheet.getRow(5).height = 24;

    if (
      imageIds.institution !==
      undefined
    ) {
      sheet.addImage(
        imageIds.institution,
        {
          tl: {
            col: 0.1,
            row: 0.1,
          },
          ext: {
            width: 58,
            height: 58,
          },
        },
      );
    }

    if (
      imageIds.library !==
      undefined
    ) {
      sheet.addImage(
        imageIds.library,
        {
          tl: {
            col:
              Math.max(
                lastColumn - 1,
                1,
              ) +
              0.15,
            row: 0.1,
          },
          ext: {
            width: 58,
            height: 58,
          },
        },
      );
    }

    sheet.views = [
      {
        state: "frozen",
        ySplit: 7,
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
      margins: {
        left: 0.25,
        right: 0.25,
        top: 0.5,
        bottom: 0.5,
        header: 0.2,
        footer: 0.2,
      },
    };
    sheet.headerFooter = {
      oddFooter:
        `Prepared by: ${branding.preparedBy || "SNCBT Library"}    &P of &N`,
    };
  }

  const summary =
    workbook.addWorksheet(
      worksheetName(
        "Executive Summary",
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
    "Report Information";
  summary.getCell(
    `A${rowNumber}`,
  ).font = {
    bold: true,
    size: 12,
    color: {
      argb: "FF0B2642",
    },
  };

  rowNumber += 1;

  const informationRows: Array<[string, string | number]> = [
    [
      "Reporting Period",
      report.periodLabel,
    ],
    [
      "Generated",
      formatValue(
        report.generatedAt,
        "datetime",
      ),
    ],
    [
      "Description",
      report.description,
    ],
    [
      "Report Tables",
      report.tables.length,
    ],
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
        3,
      ),
      table.title,
    );

    if (table.description) {
      const lastLetter =
        sheet.getColumn(
          Math.max(
            table.columns.length,
            3,
          ),
        ).letter;
      sheet.mergeCells(
        `A7:${lastLetter}7`,
      );
      sheet.getCell("A7").value =
        table.description;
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
        argb: "FF0B2642",
      },
    };
    headerRow.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    headerRow.height = 30;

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
          item.width ??
          Math.min(
            Math.max(
              item.label.length +
                3,
              14,
            ),
            36,
          );
      },
    );

    sheet.autoFilter = {
      from: {
        row: 8,
        column: 1,
      },
      to: {
        row: 8,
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
    reportFilename(
      report,
      "xlsx",
    ),
  );
}

