import { reportPresentation } from "./presentation";
import type { LibraryReportBranding, LibraryReportDocument } from "~/types/libraryReports";

import { downloadBlob, formatValue, totalRows, loadImage, reportFilename, addressLines } from "./shared";
import type { LoadedImage } from "./shared";
import { standardReportBranding, loadReportWatermark, REPORT_GREEN, REPORT_FOOTER, reportItemCount } from "./branding";

export async function exportDocx(
  inputReport: LibraryReportDocument,
  inputBranding: LibraryReportBranding,
  filename = reportFilename(inputReport, "docx"),
) {
  const report = reportPresentation(inputReport);
  const branding = standardReportBranding(inputBranding);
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

  const [institutionLogo, libraryLogo, watermark] = await Promise.all([
    loadImage(branding.institutionLogoUrl), loadImage(branding.libraryLogoUrl), loadReportWatermark(),
  ]);
  const images = [institutionLogo, libraryLogo].filter((image): image is LoadedImage => image !== null);
  const logoRuns = images.map(image => new ImageRun({
    data: image.bytes, type: image.extension === "jpeg" ? "jpg" : "png",
    transformation: { width: 60, height: 60 },
  }));
  const watermarkRun = new ImageRun({
    type: "png", data: watermark.bytes, transformation: { width: 400, height: 400 },
    floating: {
      horizontalPosition: { relative: docx.HorizontalPositionRelativeFrom.PAGE, align: docx.HorizontalPositionAlign.CENTER },
      verticalPosition: { relative: docx.VerticalPositionRelativeFrom.PAGE, align: docx.VerticalPositionAlign.CENTER },
      behindDocument: true,
      wrap: { type: docx.TextWrappingType.NONE },
      allowOverlap: true,
    },
  });
  const headerParagraph = (text: string, size: number, color: string, bold = false, extra: any[] = []) => new Paragraph({
    alignment: AlignmentType.LEFT,
    spacing: { before: 0, after: 30 },
    children: [...extra, new TextRun({ text, size, color, bold, font: "Arial" })],
  });
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: none, left: none, right: none, insideHorizontal: none, insideVertical: none,
      bottom: { style: BorderStyle.SINGLE, size: 4, color: "C7D9D1" } },
    rows: [new TableRow({ children: [
      new TableCell({ width: { size: report.tables.some(table => table.columns.length > 7) ? 16 : 23, type: WidthType.PERCENTAGE }, verticalAlign: docx.VerticalAlign.CENTER, children: [
        new Paragraph({ alignment: AlignmentType.LEFT, children: logoRuns.flatMap((run, i) => i ? [new TextRun(" "), run] : [run]) }),
      ] }),
      new TableCell({ width: { size: report.tables.some(table => table.columns.length > 7) ? 84 : 77, type: WidthType.PERCENTAGE }, verticalAlign: docx.VerticalAlign.CENTER, children: [
        headerParagraph(branding.schoolName, 22, REPORT_GREEN, true),
        ...addressLines(branding.address).map(line => headerParagraph(line, 18, "475569")),
        headerParagraph(branding.officeName, 16, "475569"),
      ] }),
    ] })],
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
            report.title,
          bold: true,
          size: 30,
          font: "Arial",
          color: "0F172A",
        }),
      ],
    }),
    ...(report.description && report.description.trim() !== report.title.trim() ? [new Paragraph({
      children: [new TextRun({ text: report.description, size: 18, color: "475569" })],
    })] : []),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: {
        before: 80,
        after: 180,
      },
      children: [
        new TextRun({
          text:
            report.periodLabel,
          size: 16,
          color: "475569",
        }),
      ],
    }),
  ];

  for (const table of report.tables) {
    if (table.title !== report.title) children.push(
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
            (item, columnIndex) =>
              new TableCell({
                ...(columnIndex === 0 ? { width: { size: 5, type: WidthType.PERCENTAGE } } : {}),
                shading: {
                  type:
                    ShadingType.CLEAR,
                  fill: REPORT_GREEN,
                },
                children: [
                  new Paragraph({
                    ...(columnIndex === 0 ? { alignment: AlignmentType.CENTER } : {}),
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
      ...(!table.rows.length && !table.totalRow ? [new TableRow({ children: [new TableCell({ columnSpan: table.columns.length, children: [new Paragraph("No records found")] })] })] : []),
      ...totalRows(table).map(
        (
          row,
          rowIndex,
        ) =>
          new TableRow({
            children:
              table.columns.map(
                (item, columnIndex) =>
                  new TableCell({
                    ...(columnIndex === 0 ? { width: { size: 5, type: WidthType.PERCENTAGE } } : {}),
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
                        ...(columnIndex === 0 ? { alignment: AlignmentType.CENTER } : {}),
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

    rows.push(new TableRow({ children: [new TableCell({ columnSpan: table.columns.length, shading: { type: ShadingType.CLEAR, fill: "E7F2EC" }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: reportItemCount(table.rows.length), bold: true, size: 16 })] })] })] }));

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
                top: 2000,
                header: 480,
                footer: 360,
                right: 650,
                bottom: 1000,
                left: 650,
              },
            },
          },
          headers: {
            default:
              new Header({
                children: [
                  new Paragraph({ spacing: { before: 0, after: 0, line: 1, lineRule: docx.LineRuleType.EXACT }, children: [watermarkRun] }),
                  headerTable,
                ],
              }),
          },
          footers: {
            default:
              new Footer({
                children: [
                  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Prepared by: ${branding.preparedBy}`, size: 14, color: "64748B" })] }),
                  new Paragraph({
                    alignment:
                      AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text:
                          `${REPORT_FOOTER}    |    Page `,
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
    filename,
  );
}

