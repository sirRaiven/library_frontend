import type { LibraryReportBranding, LibraryReportDocument } from "~/types/libraryReports";

import { downloadBlob, formatValue, totalRows, loadImage, reportFilename, addressLines } from "./shared";
import type { LoadedImage } from "./shared";

export async function exportDocx(
  report: LibraryReportDocument,
  branding: LibraryReportBranding,
) {
  const docx: any =
    await import("docx");
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Footer,
    Header,
    ImageRun,
    PageNumber,
    PageOrientation,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = docx;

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

  const headerAddress =
    addressLines(
      branding.address,
    ).slice(0, 2);

  const imageRun = (
    image: LoadedImage | null,
  ) =>
    image
      ? new ImageRun({
          data: image.bytes,
          type:
            image.extension ===
            "jpeg"
              ? "jpg"
              : "png",
          transformation: {
            width: 54,
            height: 54,
          },
        })
      : new TextRun("");

  const headerTable =
    new Table({
      width: {
        size: 92,
        type:
          WidthType.PERCENTAGE,
      },
      alignment:
        AlignmentType.CENTER,
      borders: {
        top: {
          style:
            BorderStyle.NONE,
          size: 0,
          color: "FFFFFF",
        },
        bottom: {
          style:
            BorderStyle.SINGLE,
          size: 12,
          color: "000000",
        },
        left: {
          style:
            BorderStyle.NONE,
          size: 0,
          color: "FFFFFF",
        },
        right: {
          style:
            BorderStyle.NONE,
          size: 0,
          color: "FFFFFF",
        },
        insideHorizontal: {
          style:
            BorderStyle.NONE,
          size: 0,
          color: "FFFFFF",
        },
        insideVertical: {
          style:
            BorderStyle.NONE,
          size: 0,
          color: "FFFFFF",
        },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: {
                size: 12,
                type:
                  WidthType.PERCENTAGE,
              },
              children: [
                new Paragraph({
                  alignment:
                    AlignmentType.CENTER,
                  children: [
                    imageRun(
                      institutionLogo,
                    ),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: {
                size: 76,
                type:
                  WidthType.PERCENTAGE,
              },
              children: [
                new Paragraph({
                  alignment:
                    AlignmentType.CENTER,
                  spacing: {
                    after: 0,
                  },
                  children: [
                    new TextRun({
                      text:
                        branding.schoolName,
                      bold: true,
                      size: 21,
                      font:
                        "Times New Roman",
                      color: "000000",
                    }),
                  ],
                }),
                ...headerAddress.map(
                  (line) =>
                    new Paragraph({
                      alignment:
                        AlignmentType.CENTER,
                      spacing: {
                        before: 0,
                        after: 0,
                      },
                      children: [
                        new TextRun({
                          text:
                            line,
                          size: 16,
                          color: "000000",
                        }),
                      ],
                    }),
                ),
                new Paragraph({
                  alignment:
                    AlignmentType.CENTER,
                  spacing: {
                    before: 80,
                    after: 0,
                  },
                  children: [
                    new TextRun({
                      text:
                        branding.officeName,
                      bold: true,
                      size: 20,
                      font:
                        "Times New Roman",
                      color: "000000",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: {
                size: 12,
                type:
                  WidthType.PERCENTAGE,
              },
              children: [
                new Paragraph({
                  alignment:
                    AlignmentType.CENTER,
                  children: [
                    imageRun(
                      libraryLogo,
                    ),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    });

  const children: any[] = [
    new Paragraph({
      alignment:
        AlignmentType.CENTER,
      spacing: {
        before: 260,
        after: 80,
      },
      children: [
        new TextRun({
          text:
            report.title.toUpperCase(),
          bold: true,
          size: 30,
          font:
            "Times New Roman",
          color: "0F172A",
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text:
            report.description,
          size: 18,
          color: "475569",
        }),
      ],
    }),
    new Paragraph({
      spacing: {
        before: 80,
        after: 180,
      },
      children: [
        new TextRun({
          text:
            `Period: ${report.periodLabel}`,
          size: 16,
          color: "475569",
        }),
        new TextRun({
          text:
            `    Generated: ${formatValue(
              report.generatedAt,
              "datetime",
            )}`,
          size: 16,
          color: "475569",
        }),
      ],
    }),
  ];

  for (const table of report.tables) {
    children.push(
      new Paragraph({
        spacing: {
          before: 200,
          after: 80,
        },
        children: [
          new TextRun({
            text: table.title,
            bold: true,
            size: 22,
            color: "0B2642",
          }),
        ],
      }),
    );

    if (table.description) {
      children.push(
        new Paragraph({
          spacing: {
            after: 80,
          },
          children: [
            new TextRun({
              text:
                table.description,
              size: 16,
              color: "64748B",
            }),
          ],
        }),
      );
    }

    const rows = [
      new TableRow({
        tableHeader: true,
        children:
          table.columns.map(
            (item) =>
              new TableCell({
                shading: {
                  type:
                    ShadingType.CLEAR,
                  fill: "0B2642",
                },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text:
                          item.label,
                        bold: true,
                        color:
                          "FFFFFF",
                        size: 14,
                      }),
                    ],
                  }),
                ],
              }),
          ),
      }),
      ...totalRows(table).map(
        (
          row,
          rowIndex,
        ) =>
          new TableRow({
            children:
              table.columns.map(
                (item) =>
                  new TableCell({
                    shading:
                      table.totalRow &&
                      rowIndex ===
                        table.rows.length
                        ? {
                            type:
                              ShadingType.CLEAR,
                            fill:
                              "E2E8F0",
                          }
                        : undefined,
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text:
                              formatValue(
                                row[
                                  item.key
                                ],
                                item.format,
                              ),
                            bold:
                              Boolean(
                                table.totalRow &&
                                rowIndex ===
                                  table.rows.length,
                              ),
                            size: 13,
                          }),
                        ],
                      }),
                    ],
                  }),
              ),
          }),
      ),
    ];

    children.push(
      new Table({
        width: {
          size: 100,
          type:
            WidthType.PERCENTAGE,
        },
        rows,
      }),
    );
  }

  if (report.notes?.length) {
    children.push(
      new Paragraph({
        spacing: {
          before: 240,
          after: 80,
        },
        children: [
          new TextRun({
            text: "Notes",
            bold: true,
            size: 20,
          }),
        ],
      }),
      ...report.notes.map(
        (note) =>
          new Paragraph({
            bullet: {
              level: 0,
            },
            children: [
              new TextRun({
                text: note,
                size: 15,
              }),
            ],
          }),
      ),
    );
  }


  if (
    branding.signatoryName.trim()
  ) {
    children.push(
      new Paragraph({
        spacing: {
          before: 360,
          after: 20,
        },
        alignment:
          AlignmentType.RIGHT,
        children: [
          new TextRun({
            text:
              "____________________________",
            size: 16,
            color: "475569",
          }),
        ],
      }),
      new Paragraph({
        alignment:
          AlignmentType.RIGHT,
        children: [
          new TextRun({
            text:
              branding.signatoryName,
            bold: true,
            size: 17,
          }),
        ],
      }),
      new Paragraph({
        alignment:
          AlignmentType.RIGHT,
        children: [
          new TextRun({
            text:
              branding.signatoryTitle,
            size: 15,
            color: "64748B",
          }),
        ],
      }),
    );
  }

  const widest =
    Math.max(
      ...report.tables.map(
        (table) => table.columns.length,
      ),
      1,
    );

  const document =
    new Document({
      sections: [
        {
          properties: {
            page: {
              size: {
                orientation:
                  widest > 7
                    ? PageOrientation.LANDSCAPE
                    : PageOrientation.PORTRAIT,
              },
              margin: {
                top: 800,
                right: 650,
                bottom: 720,
                left: 650,
              },
            },
          },
          headers: {
            default:
              new Header({
                children: [
                  headerTable,
                ],
              }),
          },
          footers: {
            default:
              new Footer({
                children: [
                  new Paragraph({
                    alignment:
                      AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text:
                          `Prepared by: ${branding.preparedBy || "SNCBT Library"}    |    Page `,
                        size: 14,
                        color: "64748B",
                      }),
                      new TextRun({
                        children: [
                          PageNumber.CURRENT,
                        ],
                        size: 14,
                        color: "64748B",
                      }),
                      new TextRun({
                        text: " of ",
                        size: 14,
                        color: "64748B",
                      }),
                      new TextRun({
                        children: [
                          PageNumber.TOTAL_PAGES,
                        ],
                        size: 14,
                        color: "64748B",
                      }),
                    ],
                  }),
                ],
              }),
          },
          children,
        },
      ],
    });

  const blob =
    await Packer.toBlob(
      document,
    );

  downloadBlob(
    blob,
    reportFilename(
      report,
      "docx",
    ),
  );
}

