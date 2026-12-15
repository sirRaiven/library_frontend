import type { LibraryReportColumn, LibraryReportDocument, LibraryReportMetric, LibraryReportRow, LibraryReportTable } from "~/types/libraryReports";

export interface LoadedImage {
  dataUrl: string;
  bytes: Uint8Array;
  extension: "png" | "jpeg";
  base64: string;
}

export function fileSafe(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

export function downloadBlob(
  blob: Blob,
  filename: string,
) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(
    () => URL.revokeObjectURL(url),
    1000,
  );
}

export function dateValue(value: unknown): Date | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime())
    ? null
    : parsed;
}

export function formatValue(
  value: unknown,
  format:
    | LibraryReportColumn["format"]
    | LibraryReportMetric["format"] = "text",
): string {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "";
  }

  if (format === "number") {
    return new Intl.NumberFormat("en-US").format(
      Number(value) || 0,
    );
  }

  if (format === "currency") {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
    }).format(Number(value) || 0);
  }

  if (format === "percent") {
    return `${new Intl.NumberFormat("en-US", {
      maximumFractionDigits: 2,
    }).format(Number(value) || 0)}%`;
  }

  if (
    format === "date" ||
    format === "datetime"
  ) {
    const parsed = dateValue(value);

    if (!parsed) {
      return String(value);
    }

    return new Intl.DateTimeFormat("en-PH", {
      dateStyle: "medium",
      ...(format === "datetime"
        ? { timeStyle: "short" as const }
        : {}),
      timeZone: "Asia/Manila",
    }).format(parsed);
  }

  return String(value);
}

export function totalRows(
  table: LibraryReportTable,
): LibraryReportRow[] {
  return table.totalRow
    ? [...table.rows, table.totalRow]
    : table.rows;
}

export async function loadImage(
  source: string,
): Promise<LoadedImage | null> {
  const url = source.trim();

  if (!url) {
    return null;
  }

  try {
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    const blob = await response.blob();
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const extension =
      blob.type.includes("jpeg") ||
      blob.type.includes("jpg")
        ? "jpeg"
        : "png";

    const dataUrl = await new Promise<string>(
      (resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(String(reader.result ?? ""));
        reader.onerror = () =>
          reject(reader.error);
        reader.readAsDataURL(blob);
      },
    );

    return {
      dataUrl,
      bytes,
      extension,
      base64:
        dataUrl.split(",")[1] ?? "",
    };
  } catch {
    return null;
  }
}

export function reportFilename(
  report: LibraryReportDocument,
  extension: string,
): string {
  const date = new Date()
    .toISOString()
    .slice(0, 10);

  return `${fileSafe(report.title)}-${date}.${extension}`;
}


export function escapeHtml(
  value: unknown,
): string {
  return String(
    value ?? "",
  )
    .replace(
      /&/g,
      "&amp;",
    )
    .replace(
      /</g,
      "&lt;",
    )
    .replace(
      />/g,
      "&gt;",
    )
    .replace(
      /"/g,
      "&quot;",
    )
    .replace(
      /'/g,
      "&#039;",
    );
}

export function absoluteAssetUrl(
  source: string,
): string {
  const value =
    source.trim();

  if (!value) {
    return "";
  }

  try {
    return new URL(
      value,
      window.location.origin,
    ).href;
  } catch {
    return value;
  }
}


export function addressLines(
  value: string,
): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function htmlAddress(
  value: string,
): string {
  return addressLines(value)
    .map((line) => escapeHtml(line))
    .join("<br />");
}

