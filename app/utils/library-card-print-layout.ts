/** Physical print settings. The saved card design and credential are not modified. */
export const STANDARD_CARD_WIDTH_MM = 85.60;
export const STANDARD_CARD_HEIGHT_MM = 53.98;
export const MIN_CARD_PRINT_PERCENT = 90;
export const MAX_CARD_PRINT_PERCENT = 150;
export const STANDARD_CARD_PRINT_PERCENT = 100;
export const CARD_CANVAS_WIDTH_PX = 560;
export const CARD_CANVAS_HEIGHT_PX = CARD_CANVAS_WIDTH_PX * STANDARD_CARD_HEIGHT_MM / STANDARD_CARD_WIDTH_MM;

const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;
const PAGE_MARGIN_MM = 10;
const CARD_GAP_MM = 5;

export function getCardPrintLayout(percent: number) {
  if (!Number.isInteger(percent) || percent < MIN_CARD_PRINT_PERCENT || percent > MAX_CARD_PRINT_PERCENT) {
    throw new RangeError("Choose a card size from 90% to 150%.");
  }
  const widthMm = STANDARD_CARD_WIDTH_MM * percent / 100;
  const heightMm = STANDARD_CARD_HEIGHT_MM * percent / 100;
  const columns = Math.floor((PAGE_WIDTH_MM - 2 * PAGE_MARGIN_MM + CARD_GAP_MM) / (widthMm + CARD_GAP_MM));
  const rows = Math.floor((PAGE_HEIGHT_MM - 2 * PAGE_MARGIN_MM + CARD_GAP_MM) / (heightMm + CARD_GAP_MM));
  return { widthMm, heightMm, columns, rows, capacity: columns * rows,
    scale: widthMm * 96 / 25.4 / CARD_CANVAS_WIDTH_PX };
}

/** Preserve empty slots, including the final partial row, for duplex alignment. */
export function paginateCardPrintQueue<T>(items: readonly T[], capacity: number): Array<Array<T | null>> {
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 100) throw new RangeError("Invalid sheet capacity.");
  const pages: Array<Array<T | null>> = [];
  for (let start = 0; start < items.length; start += capacity) {
    const page: Array<T | null> = items.slice(start, start + capacity);
    while (page.length < capacity) page.push(null);
    pages.push(page);
  }
  return pages;
}

/** Portrait A4, long-edge duplex: reverse each row, never the entire sheet. */
export function mirrorCardPrintSlots<T>(slots: readonly (T | null)[], columns: number): Array<T | null> {
  if (!Number.isSafeInteger(columns) || columns < 1 || slots.length % columns !== 0) throw new RangeError("Invalid duplex grid.");
  const mirrored: Array<T | null> = [];
  for (let start = 0; start < slots.length; start += columns) {
    mirrored.push(...slots.slice(start, start + columns).reverse());
  }
  return mirrored;
}
