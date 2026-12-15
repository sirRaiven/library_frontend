import { reportPresentation } from "./presentation";
import type { LibraryReportBranding, LibraryReportDocument } from "~/types/libraryReports";

import { formatValue, totalRows, escapeHtml, absoluteAssetUrl, htmlAddress } from "./shared";
import { standardReportBranding, REPORT_FOOTER, SCHOOL_WATERMARK_URL, reportItemCount } from "./branding";

export function printReportHtml(
  inputReport: LibraryReportDocument,
  inputBranding: LibraryReportBranding,
): string {
  const report = reportPresentation(inputReport);
  const branding = standardReportBranding(inputBranding);
  const widestTable =
    Math.max(
      ...report.tables.map(
        (table) =>
          table.columns.length,
      ),
      1,
    );

  const orientation =
    widestTable > 7
      ? "landscape"
      : "portrait";

  const institutionLogo =
    absoluteAssetUrl(
      branding.institutionLogoUrl,
    );

  const libraryLogo =
    absoluteAssetUrl(
      branding.libraryLogoUrl,
    );

  const addressMarkup =
    htmlAddress(
      branding.address,
    );

  const logoMarkup = (
    source: string,
    alt: string,
  ) =>
    source
      ? `<img src="${escapeHtml(
          source,
        )}" alt="${escapeHtml(
          alt,
        )}" />`
      : `<div class="logo-placeholder"></div>`;

  const tables =
    report.tables
      .map((table) => {
        const rows =
          totalRows(table);

        return `
          <section class="table-section">
            <div class="table-heading">
              <div>
                ${table.title !== report.title ? `<h2>${escapeHtml(table.title)}</h2>` : ""}
                ${
                  table.description
                    ? `<p>${escapeHtml(
                        table.description,
                      )}</p>`
                    : ""
                }
              </div>

            </div>

            <table>
              <thead>
                <tr>
                  ${table.columns
                    .map(
                      (column) =>
                        `<th class="${escapeHtml(
                          column.align ??
                            "left",
                        )}">${escapeHtml(
                          column.label,
                        )}</th>`,
                    )
                    .join("")}
                </tr>
              </thead>

              <tbody>
                ${rows
                  .map(
                    (
                      row,
                      rowIndex,
                    ) => `
                      <tr class="${
                        table.totalRow &&
                        rowIndex ===
                          table.rows.length
                          ? "total-row"
                          : ""
                      }">
                        ${table.columns
                          .map(
                            (
                              column,
                            ) => `
                              <td class="${escapeHtml(
                                column.align ??
                                  "left",
                              )}">
                                ${escapeHtml(
                                  formatValue(
                                    row[
                                      column.key
                                    ],
                                    column.format,
                                  ) || (column.label === "#" ? "" : "—"),
                                )}
                              </td>
                            `,
                          )
                          .join("")}
                      </tr>
                    `,
                  )
                  .join("")}
                ${!rows.length ? `<tr><td colspan="${table.columns.length}">No records found</td></tr>` : ""}
                <tr class="item-count-row"><td colspan="${table.columns.length}">${escapeHtml(reportItemCount(table.rows.length))}</td></tr>
              </tbody>
            </table>
          </section>
        `;
      })
      .join("");

  const notes =
    report.notes?.length
      ? `
        <section class="notes">
          <h2>Report Notes</h2>
          <ul>
            ${report.notes
              .map(
                (note) =>
                  `<li>${escapeHtml(
                    note,
                  )}</li>`,
              )
              .join("")}
          </ul>
        </section>
      `
      : "";

  const signatory =
    branding.signatoryName.trim()
      ? `
        <section class="signatory">
          <div class="signature-line"></div>
          <strong>${escapeHtml(
            branding.signatoryName,
          )}</strong>
          <span>${escapeHtml(
            branding.signatoryTitle,
          )}</span>
        </section>
      `
      : "";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <base href="${escapeHtml(
    `${window.location.origin}/`,
  )}" />
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1"
  />
  <title>${escapeHtml(
    report.title,
  )}</title>

  <style>
    @page {
      size: A4 ${orientation};
      margin: 12mm 12mm 23mm;
      @bottom-left { content: "${REPORT_FOOTER}"; font: 8pt Arial; color: #475569; }
      @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8pt Arial; color: #475569; }
    }

    * {
      box-sizing: border-box;
    }

    html,
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family:
        Arial,
        Helvetica,
        sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    body {
      font-size: 9pt;
      line-height: 1.35;
    }

    .institution-header {
      display: flex;
      align-items: center;
      gap: 4mm;
      padding-bottom: 3mm;
      border-bottom: .7pt solid #c7d9d1;
    }
    .institution-copy { flex: 1; min-width: 0; text-align: left; }
    .institution-logos { display: flex; gap: 2mm; flex: none; }
    .institution-header img, .logo-placeholder { display: block; width: 18mm; height: 18mm; object-fit: contain; }
    .institution-copy strong { display: block; color: #065f46; font: bold 12pt Arial, sans-serif; }
    .institution-copy .address { display: block; color: #475569; margin-top: 1mm; font: 9pt/1.2 Arial, sans-serif; }
    .institution-copy .office-name { display: block; color: #475569; font-size: 8pt; margin-top: 1mm; }
    .report-watermark { position: absolute; top: 110mm; left: 50%; transform: translate(-50%, -50%); width: 112mm; height: 112mm; object-fit: contain; pointer-events: none; z-index: 0; }
    article { position: relative; z-index: 1; }
    .report-footer { margin-top: 8mm; border-top: .7pt solid #c7d9d1; padding-top: 2mm; color: #475569; font-size: 8pt; }
    .screen-document { position: relative; }

    .report-heading {
      padding: 6mm 0 3mm;
      text-align: center;
    }

    .report-heading h1 {
      margin: 0;
      color: #0f172a;
      font-family: "Times New Roman", Times, serif;
      font-size: 16pt;
      line-height: 1.15;
      text-transform: uppercase;
    }

    .report-heading p {
      max-width: 180mm;
      margin: 2mm auto 0;
      color: #475569;
      font-size: 8.5pt;
    }

    .report-heading .report-period { font-size: 9pt; margin-top: 1mm; }

    .metrics {
      display: grid;
      grid-template-columns:
        repeat(4, minmax(0, 1fr));
      gap: 2.5mm;
      margin: 2mm 0 5mm;
    }

    .metric {
      min-height: 18mm;
      padding: 3mm;
      border: 0.5pt solid #cbd5e1;
      border-radius: 2mm;
      background: #f8fafc;
      break-inside: avoid;
    }

    .metric-label {
      color: #64748b;
      font-size: 7pt;
    }

    .metric-value {
      margin-top: 1mm;
      color: #0f172a;
      font-size: 13pt;
      font-weight: 700;
    }

    .metric-description {
      margin-top: 1mm;
      color: #64748b;
      font-size: 6.5pt;
    }

    .table-section {
      margin-top: 5mm;
      break-inside: auto;
    }

    .table-heading {
      display: flex;
      align-items: end;
      justify-content: space-between;
      gap: 6mm;
      margin-bottom: 2mm;
    }

    .table-heading h2,
    .notes h2 {
      margin: 0;
      color: #0b2642;
      font-size: 10pt;
    }

    .table-heading p {
      margin: 1mm 0 0;
      color: #64748b;
      font-size: 7pt;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: auto;
      font-size: ${
        widestTable > 10
          ? "6.2pt"
          : widestTable > 7
            ? "7pt"
            : "8pt"
      };
    }

    thead {
      display: table-header-group;
    }

    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    th,
    td {
      padding: 1.5mm 1.7mm;
      border: 0.45pt solid #cbd5e1;
      vertical-align: top;
      overflow-wrap: break-word;
    }

    th {
      background: #065f46;
      color: #ffffff;
      font-size: 6.7pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }

    thead th:first-child, tbody td:first-child:not([colspan]) { width: 9mm; text-align: center; white-space: nowrap; }

    tbody tr:nth-child(even) {
      background: transparent;
    }

    .item-count-row td { background: #e7f2ec; font-weight: 700; text-align: right; }

    .total-row td {
      background: #e2e8f0;
      font-weight: 700;
    }

    .left {
      text-align: left;
    }

    .center {
      text-align: center;
    }

    .right {
      text-align: right;
    }

    .notes {
      margin-top: 5mm;
      padding: 3mm 4mm;
      border-left: 2pt solid #0ea5e9;
      background: #f0f9ff;
      break-inside: avoid;
    }

    .notes ul {
      margin: 2mm 0 0;
      padding-left: 5mm;
    }

    .notes li + li {
      margin-top: 1mm;
    }

    .certification {
      display: grid;
      grid-template-columns: 1fr 62mm;
      gap: 8mm;
      align-items: end;
      margin-top: 10mm;
      break-inside: avoid;
    }

    .prepared {
      color: #475569;
      font-size: 7.5pt;
    }

    .signatory {
      text-align: center;
    }

    .signature-line {
      margin-bottom: 2mm;
      border-top: 0.7pt solid #475569;
    }

    .signatory strong,
    .signatory span {
      display: block;
    }

    .signatory span {
      margin-top: 1mm;
      color: #64748b;
      font-size: 7pt;
    }

    .screen-toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      justify-content: flex-end;
      padding: 10px 16px;
      border-bottom: 1px solid #cbd5e1;
      background: rgba(255, 255, 255, 0.96);
      backdrop-filter: blur(8px);
    }

    .screen-toolbar button {
      padding: 9px 14px;
      border: 0;
      border-radius: 8px;
      background: #0b2642;
      color: #ffffff;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }

    .screen-document {
      max-width: ${
        orientation === "landscape"
          ? "297mm"
          : "210mm"
      };
      min-height: ${
        orientation === "landscape"
          ? "210mm"
          : "297mm"
      };
      margin: 18px auto;
      padding: 10mm;
      background: #ffffff;
      box-shadow:
        0 18px 45px
        rgba(15, 23, 42, 0.18);
    }

    @media print {
      .report-watermark { position: fixed; top: 50%; }
      .report-footer { display: none; }
      .screen-toolbar {
        display: none !important;
      }

      .screen-document {
        max-width: none;
        min-height: 0;
        margin: 0;
        padding: 0;
        box-shadow: none;
      }
    }

    @media screen and (max-width: 900px) {
      .screen-document {
        margin: 0;
        padding: 12px;
        box-shadow: none;
      }
    }
  </style>
</head>

<body>
  <div class="screen-toolbar">
    <button
      type="button"
      onclick="window.print()"
    >
      Print Report
    </button>
  </div>

  <main class="screen-document">
    <img class="report-watermark" src="${escapeHtml(absoluteAssetUrl(SCHOOL_WATERMARK_URL))}" alt="" aria-hidden="true" />
    <article>
      <header class="institution-header">
        <div class="institution-logos">
          ${logoMarkup(institutionLogo, "SNCBT logo")}
          ${logoMarkup(libraryLogo, "SNCBT Library logo")}
        </div>
        <div class="institution-copy">
          <strong>${escapeHtml(branding.schoolName)}</strong>
          <span class="address">${addressMarkup}</span>
          <span class="office-name">${escapeHtml(branding.officeName)}</span>
        </div>
      </header>

      <section class="report-heading">
        <h1>${escapeHtml(
          report.title,
        )}</h1>
        ${report.description && report.description.trim() !== report.title.trim() ? `<p>${escapeHtml(report.description)}</p>` : ""}

        ${report.periodLabel ? `<p class="report-period">${escapeHtml(report.periodLabel)}</p>` : ""}
      </section>

      ${tables}
      ${notes}

      <section class="certification">
        <div class="prepared">
          Prepared by:
          <strong>${escapeHtml(
            branding.preparedBy ||
              "SNCBT Library",
          )}</strong>
        </div>

        ${signatory}
      </section>
    </article>
    <footer class="report-footer">${escapeHtml(REPORT_FOOTER)}</footer>
  </main>

</body>
</html>`;
}

export function previewAndPrint(
  report: LibraryReportDocument,
  branding: LibraryReportBranding,
): Promise<void> {
  if (!import.meta.client) {
    return Promise.reject(
      new Error(
        "Print preview is available only in the browser.",
      ),
    );
  }

  const html =
    printReportHtml(
      report,
      branding,
    );

  const blob =
    new Blob(
      [html],
      {
        type:
          "text/html;charset=utf-8",
      },
    );

  const blobUrl =
    URL.createObjectURL(
      blob,
    );

  const frame =
    document.createElement(
      "iframe",
    );

  frame.title =
    `${report.title} Print Preview`;
  frame.setAttribute(
    "aria-hidden",
    "true",
  );

  /*
   * Do not use display:none. Chromium may skip printing a completely hidden
   * frame. The frame is kept off-screen and visually transparent instead.
   */
  Object.assign(
    frame.style,
    {
      position: "fixed",
      right: "0",
      bottom: "0",
      width: "1px",
      height: "1px",
      border: "0",
      opacity: "0",
      pointerEvents: "none",
      zIndex: "-1",
    },
  );

  return new Promise(
    (resolve, reject) => {
      let settled = false;
      let fallbackTimer: number | undefined;

      const cleanup = () => {
        if (fallbackTimer) {
          window.clearTimeout(
            fallbackTimer,
          );
        }

        frame.remove();

        URL.revokeObjectURL(
          blobUrl,
        );
      };

      const finish = () => {
        if (settled) {
          return;
        }

        settled = true;
        cleanup();
        resolve();
      };

      const fail = (
        error: unknown,
      ) => {
        if (settled) {
          return;
        }

        settled = true;
        cleanup();

        reject(
          error instanceof Error
            ? error
            : new Error(
                "The browser could not open the print preview.",
              ),
        );
      };

      frame.addEventListener(
        "error",
        () => {
          fail(
            new Error(
              "The temporary print document could not be loaded.",
            ),
          );
        },
        {
          once: true,
        },
      );

      frame.addEventListener(
        "load",
        () => {
          const printWindow =
            frame.contentWindow;

          if (!printWindow) {
            fail(
              new Error(
                "The browser did not create the print document window.",
              ),
            );
            return;
          }

          printWindow.addEventListener(
            "afterprint",
            finish,
            {
              once: true,
            },
          );

          /*
           * Give Chromium a brief moment to finish painting the Blob document.
           * iframe.onload fires only after the report images load or fail.
           */
          window.setTimeout(
            () => {
              try {
                printWindow.focus();
                printWindow.print();
              } catch (error) {
                fail(error);
              }
            },
            250,
          );

          /*
           * Fallback cleanup for browsers that do not dispatch afterprint.
           * This does not interrupt the normal Chrome print-preview workflow.
           */
          fallbackTimer =
            window.setTimeout(
              finish,
              120_000,
            );
        },
        {
          once: true,
        },
      );

      frame.src =
        blobUrl;

      document.body.appendChild(
        frame,
      );
    },
  );
}

