import type { Cell, Row } from "exceljs";
import { loadExcelJs } from "~/utils/load-exceljs";
import { loadReportWatermark, excelReportFooter, excelReportPrintHeader, standardReportBranding, worksheetLetterhead, reportItemCount } from "~/utils/report-export/branding";

import { loadImage } from "~/utils/report-export/shared";

export const INVENTORY_HEADERS = [
  "Inventory Date",
  "Accession Number",
  "Number of Copies",
  "Classification Number",
  "Author Number",
  "Call Number",
  "Title",
  "Author",
  "Copyright Date",
  "Publisher",
  "Edition",
  "Book Category",
  "Shelf Location",
  "Subject",
  "Price",
] as const;

export interface InventoryImportRow {
  row_number: number;
  inventory_date: number;
  accession_number: string | null;
  number_of_copies: number;
  classification_number: string;
  author_number: string;
  call_number: string;
  title: string;
  author: string;
  copyright_date: number;
  publisher: string;
  edition: string;
  category: string;
  shelf_location: string;
  subject: string;
  price: number;
}

export interface InventoryRowIssue {
  rowNumber: number;
  message: string;
}

export interface ParsedInventoryFile {
  rows: InventoryImportRow[];
  issues: InventoryRowIssue[];
  worksheetName: string;
}

export interface InventoryExportRow {
  inventory_date: number | null;
  accession_number: string;
  number_of_copies: number;
  classification_number: string;
  author_number: string;
  call_number: string;
  title: string;
  author: string;
  copyright_date: number | null;
  publisher: string;
  edition: string;
  category: string;
  shelf_location: string;
  subject: string;
  price: number;
}

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("en")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function normalizeAccessionNumber(
  value: unknown,
): string | null {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const normalized = String(value)
    .trim()
    .replace(/\.0+$/, "");

  if (!/^\d+$/.test(normalized)) {
    throw new Error(
      "Accession number must contain digits only.",
    );
  }

  const sequence = Number(normalized);
  if (!Number.isSafeInteger(sequence) || sequence < 1 || sequence > 999999999999) throw new Error("Accession number must be a positive number of up to 12 digits.");
  return String(sequence).padStart(4, "0");
}

function parseYear(
  value: unknown,
  fieldName: string,
  required: boolean,
): number | null {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ""
  ) {
    if (required) {
      throw new Error(`${fieldName} is required.`);
    }

    return null;
  }

  if (value instanceof Date) {
    return value.getFullYear();
  }

  const year = Number(
    String(value).trim().replace(/\.0+$/, ""),
  );
  const currentYear = new Date().getFullYear();

  if (
    !Number.isInteger(year) ||
    year < (fieldName === "Inventory date" ? 1900 : 1000) ||
    year > currentYear + 1
  ) {
    throw new Error(`${fieldName} is not valid.`);
  }

  return year;
}

function parseNumberOfCopies(value: unknown): number {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ""
  ) {
    return 1;
  }

  const count = Number(
    String(value).trim().replace(/\.0+$/, ""),
  );

  if (!Number.isInteger(count) || count < 1 || count > 100) {
    throw new Error(
      "Number of Copies must be a whole number from 1 to 100.",
    );
  }

  return count;
}

function parsePrice(value: unknown): number {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ""
  ) {
    return 0;
  }

  const normalized = String(value).trim().replace(/^₱\s*/, "");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(normalized)) throw new Error("Price must be a non-negative amount with up to two decimal places.");
  const price = Number(normalized.replace(/,/g, ""));
  if (!Number.isFinite(price) || price > 99999999.99) throw new Error("Price must be at most 99,999,999.99.");
  return price;
}

function requireText(
  value: unknown,
  fieldName: string,
): string {
  const normalized = String(value ?? "").trim();

  if (!normalized) {
    throw new Error(`${fieldName} is required.`);
  }

  return normalized;
}

function normalizeClassificationNumber(value: unknown): string {
  const normalized = requireText(
    value,
    "Classification Number",
  ).replace(/\s+/g, "");

  if (!/^\d{3}(?:\.\d{1,10})?$/.test(normalized)) {
    throw new Error(
      "Classification Number must use Dewey format, such as 002 or 005.133.",
    );
  }

  return normalized;
}

function normalizeAuthorNumber(value: unknown): string {
  const normalized = requireText(
    value,
    "Author Number",
  )
    .replace(/\s+/g, "")
    .toUpperCase();

  if (!/^[A-Z0-9]{1,12}$/.test(normalized)) {
    throw new Error(
      "Author Number must contain only letters and numbers, such as 13E3.",
    );
  }

  return normalized;
}

function requireRegistryValue(
  value: unknown,
  fieldName: string,
  allowedValues: ReadonlySet<string>,
): string {
  const normalized = requireText(value, fieldName);

  if (!allowedValues.has(normalized)) {
    throw new Error(`${fieldName} is not an active Library option.`);
  }

  return normalized;
}

function buildCallNumber(
  classificationNumber: string,
  authorNumber: string,
  copyrightYear: number,
): string {
  return `${classificationNumber} ${authorNumber} ${copyrightYear}`;
}

function cellText(cell: {
  value: unknown;
  text: string;
}): string {
  if (cell.value instanceof Date) {
    return String(cell.value.getFullYear());
  }

  return cell.text?.trim() || String(cell.value ?? "").trim();
}

function downloadBlob(
  blob: Blob,
  filename: string,
): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();

  // Keep the object URL alive long enough for Chromium/Firefox to consume it
  // when the app is running from the optimized production bundle. Immediate
  // revocation can race the browser's download hand-off in headless/release
  // validation even though the same action appears reliable in Vite dev mode.
  window.setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 1000);
}

export function useLibraryInventoryExcel(libraryOptions = useLibraryOptions()) {
  const bookCategoryOptions = computed(() => libraryOptions.bookCategories.value);
  const shelfLocationOptions = computed(() => libraryOptions.shelfLocations.value);

  async function ensureRegistryOptions(): Promise<void> {
    if (bookCategoryOptions.value.length && shelfLocationOptions.value.length) return;
    await libraryOptions.loadOperational();
  }

  async function parseInventoryFile(
    file: File,
  ): Promise<ParsedInventoryFile> {
    if (!import.meta.client) {
      throw new Error(
        "Excel files can only be read in the browser.",
      );
    }

    if (!file.name.toLocaleLowerCase("en").endsWith(".xlsx")) {
      throw new Error(
        "Select an Excel .xlsx file. The older .xls format is not supported.",
      );
    }

    await ensureRegistryOptions();

    const ExcelJS = await loadExcelJs();
    const workbook = new ExcelJS.Workbook();
    const arrayBuffer = await file.arrayBuffer();

    await workbook.xlsx.load(arrayBuffer);

    const worksheet = workbook.worksheets[0];

    if (!worksheet) {
      throw new Error("The workbook does not contain a worksheet.");
    }

    const headerRow = worksheet.getRow(1);
    const headerColumns = new Map<string, number>();

    headerRow.eachCell(
      { includeEmpty: false },
      (cell: Cell, columnNumber: number) => {
        headerColumns.set(
          normalizeHeader(cellText(cell)),
          columnNumber,
        );
      },
    );

    const requiredHeaders = [
      "inventory date",
      "accession number",
      "number of copies",
      "classification number",
      "author number",
      "call number",
      "title",
      "author",
      "copyright date",
      "publisher",
      "edition",
      "book category",
      "shelf location",
      "subject",
      "price",
    ];

    const missingHeaders = requiredHeaders.filter(
      (header) => !headerColumns.has(header),
    );

    if (missingHeaders.length > 0) {
      throw new Error(
        `Missing Excel header${
          missingHeaders.length === 1 ? "" : "s"
        }: ${missingHeaders.join(", ")}. Download the latest import template.`,
      );
    }

    const rows: InventoryImportRow[] = [];
    const issues: InventoryRowIssue[] = [];
    const reservedAccessions = new Map<string, number>();
    const categories = new Set(bookCategoryOptions.value.map(option => option.value));
    const shelfLocations = new Set(shelfLocationOptions.value.map(option => option.value));
    // The formula-only Call Number column does not count as entered data.
    const userInputHeaders = requiredHeaders.filter(header => header !== "call number");

    for (
      let rowNumber = 2;
      rowNumber <= worksheet.rowCount;
      rowNumber += 1
    ) {
      const row = worksheet.getRow(rowNumber);

      const getValue = (header: string): unknown => {
        const columnNumber = headerColumns.get(header);
        return columnNumber ? cellText(row.getCell(columnNumber)) : "";
      };

      const hasUserInput = userInputHeaders.some(
        (header) => String(getValue(header) ?? "").trim() !== "",
      );

      if (!hasUserInput) {
        continue;
      }

      try {
        const inventoryDate = parseYear(
          getValue("inventory date"),
          "Inventory date",
          true,
        );
        const accessionNumber = normalizeAccessionNumber(
          getValue("accession number"),
        );
        const numberOfCopies = parseNumberOfCopies(
          getValue("number of copies"),
        );
        const classificationNumber = normalizeClassificationNumber(
          getValue("classification number"),
        );
        const authorNumber = normalizeAuthorNumber(
          getValue("author number"),
        );
        const copyrightDate = parseYear(
          getValue("copyright date"),
          "Copyright date",
          true,
        );
        const category = requireRegistryValue(
          getValue("book category"),
          "Book Category",
          categories,
        );
        const shelfLocation = requireRegistryValue(
          getValue("shelf location"),
          "Shelf Location",
          shelfLocations,
        );

        const range: string[] = [];
        if (accessionNumber) {
          const start = Number(accessionNumber);
          if (start + numberOfCopies - 1 > 999999999999) throw new Error("The accession range exceeds 12 digits.");
          for (let offset = 0; offset < numberOfCopies; offset++) {
            const reserved = String(start + offset).padStart(4, "0");
            const firstRow = reservedAccessions.get(reserved);
            if (firstRow !== undefined) throw new Error(`Accession number ${reserved} is also included by row ${firstRow}.`);
            range.push(reserved);
          }
        }

        rows.push({
          row_number: rowNumber,
          inventory_date: inventoryDate!,
          accession_number: accessionNumber,
          number_of_copies: numberOfCopies,
          classification_number: classificationNumber,
          author_number: authorNumber,
          call_number: buildCallNumber(
            classificationNumber,
            authorNumber,
            copyrightDate!,
          ),
          title: requireText(getValue("title"), "Title"),
          author: requireText(getValue("author"), "Author"),
          copyright_date: copyrightDate!,
          publisher: String(getValue("publisher") ?? "").trim(),
          edition: String(getValue("edition") ?? "").trim(),
          category,
          shelf_location: shelfLocation,
          subject: String(getValue("subject") ?? "").trim(),
          price: parsePrice(getValue("price")),
        });
        for (const accession of range) reservedAccessions.set(accession, rowNumber);
      } catch (error) {
        issues.push({
          rowNumber,
          message:
            error instanceof Error
              ? error.message
              : "The row is invalid.",
        });
      }
    }

    if (rows.length === 0 && issues.length === 0) {
      throw new Error(
        "The worksheet does not contain inventory records.",
      );
    }

    return {
      rows,
      issues,
      worksheetName: worksheet.name,
    };
  }

  async function downloadImportTemplate(): Promise<void> {
    if (!import.meta.client) {
      return;
    }

    await ensureRegistryOptions();

    // Generate the workbook on the Nuxt server instead of loading ExcelJS in
    // the browser. Production intentionally keeps a strict CSP without
    // unsafe-eval, while the legacy ExcelJS browser bundle uses dynamic code
    // construction internally. The server route preserves that security
    // boundary and still builds the template from the current registry values.
    const response = await fetch(
      "/__sncbt/excel/inventory-template",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bookCategories: bookCategoryOptions.value.map(
            (option) => option.value,
          ),
          shelfLocations: shelfLocationOptions.value.map(
            (option) => option.value,
          ),
        }),
      },
    );

    if (!response.ok) {
      throw new Error(
        "The Excel template service could not create the workbook.",
      );
    }

    const blob = await response.blob();

    if (blob.size === 0) {
      throw new Error(
        "The Excel template service returned an empty workbook.",
      );
    }

    downloadBlob(
      blob,
      "SNCBT-Library-Inventory-Import-Template-v3.xlsx",
    );
  }

  async function downloadInventoryExport(
    rows: InventoryExportRow[],
  ): Promise<void> {
    if (!import.meta.client) {
      return;
    }

    const ExcelJS = await loadExcelJs();
    const workbook = new ExcelJS.Workbook();

    workbook.creator = "SNC-LIBIS";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet(
      "Library Inventory",
      {
        views: [
          {
            state: "frozen",
            ySplit: 1,
          },
        ],
      },
    );

    const widths = [
      16, 20, 18, 24, 18, 30, 42, 30, 18, 30, 20, 30, 38, 34, 16,
    ];

    worksheet.columns = INVENTORY_HEADERS.map((header, index) => ({
      header,
      key: normalizeHeader(header).replace(/\s+/g, "_"),
      width: widths[index],
      ...(header === "Accession Number" ? { style: { numFmt: "@" } } : {}),
      ...(header === "Price" ? { style: { numFmt: "₱#,##0.00" } } : {}),
    }));

    worksheet.addRows(
      rows.map((row) => ({
        inventory_date: row.inventory_date ?? "",
        accession_number: row.accession_number,
        number_of_copies: row.number_of_copies,
        classification_number: row.classification_number,
        author_number: row.author_number,
        call_number: row.call_number,
        title: row.title,
        author: row.author,
        copyright_date: row.copyright_date ?? "",
        publisher: row.publisher,
        edition: row.edition,
        book_category: row.category,
        shelf_location: row.shelf_location,
        subject: row.subject,
        price: row.price,
      })),
    );

    const headerRow = worksheet.getRow(1);
    headerRow.height = 26;
    headerRow.font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF047857" },
    };
    headerRow.alignment = {
      vertical: "middle",
      horizontal: "center",
    };

    worksheet.autoFilter = {
      from: "A1",
      to: "O1",
    };

    for (let row = 2; row <= worksheet.rowCount; row += 1) {
      worksheet.getCell(`B${row}`).numFmt = "@";
      worksheet.getCell(`O${row}`).numFmt = "₱#,##0.00";
    }

    // This workbook can be imported again: row 1 must remain the data header.
    const watermark = await loadReportWatermark(true);
    const watermarkId = workbook.addImage({ base64: watermark.base64, extension: "png" });
    worksheet.addBackgroundImage(watermarkId);
    worksheet.pageSetup = {
      orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0,
      printTitlesRow: "1:1", margins: { left: .25, right: .25, top: .95, bottom: .65, header: .2, footer: .2 },
    };
    worksheet.headerFooter = { oddHeader: excelReportPrintHeader(), oddFooter: excelReportFooter() };

    // Keep the first worksheet importable. A separate compact report sheet
    // carries the formal logo letterhead and count without introducing fake data rows.
    const branding = standardReportBranding();
    const logos = await Promise.all([loadImage(branding.institutionLogoUrl), loadImage(branding.libraryLogoUrl)]);
    const logoIds = logos.flatMap(logo => logo ? [workbook.addImage({ base64: logo.base64, extension: logo.extension })] : []);
    const summary = workbook.addWorksheet("Inventory Summary");
    summary.columns = [{ width: 25 }, { width: 24 }, { width: 24 }, { width: 24 }];
    worksheetLetterhead(summary, 4, branding, logoIds);
    summary.mergeCells("A5:D5");
    summary.getCell("A5").value = "Library Inventory";
    summary.getCell("A5").font = { name: "Arial", size: 14, bold: true };
    summary.getRow(5).height = 24;
    summary.mergeCells("A7:D7");
    summary.getCell("A7").value = reportItemCount(rows.length);
    summary.getCell("A7").font = { name: "Arial", size: 12, bold: true };
    summary.getCell("A7").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7F2EC" } };
    summary.getCell("A7").alignment = { horizontal: "right", vertical: "middle" };
    summary.getRow(7).height = 22;
    summary.addBackgroundImage(watermarkId);
    summary.pageSetup = { orientation: "portrait", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 1 };
    summary.headerFooter = { oddFooter: excelReportFooter() };

    const buffer = await workbook.xlsx.writeBuffer();
    const date = new Date().toISOString().slice(0, 10);

    downloadBlob(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      `SNCBT-Library-Inventory-${date}.xlsx`,
    );
  }

  return {
    parseInventoryFile,
    downloadImportTemplate,
    downloadInventoryExport,
  };
}
