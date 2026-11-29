// Calendar dates are civil dates, not browser-local timestamps.
export interface CalendarPeriod {
  startDate: string;
  endDate: string;
  status: string;
  affectsFines: boolean;
}

export function monthBounds(year: number, month: number) {
  const key = (day: number) => `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { start: key(1), end: key(days), days, offset: new Date(Date.UTC(year, month - 1, 1)).getUTCDay() };
}

export function overlaps(period: CalendarPeriod, start: string, end = start) {
  return period.startDate <= end && period.endDate >= start;
}

export function calendarCells(year: number, month: number) {
  const { start, days, offset } = monthBounds(year, month);
  const total = Math.ceil((offset + days) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const day = i - offset + 1;
    return { key: day > 0 && day <= days ? `${start.slice(0, 8)}${String(day).padStart(2, '0')}` : '', day, index: i };
  });
}

export function moveCalendarMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export function periodTone(period: CalendarPeriod) {
  return period.status !== 'Active' ? 'inactive' : period.affectsFines ? 'paused' : 'working';
}
