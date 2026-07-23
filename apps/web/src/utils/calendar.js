import { addDays, format, getDay, parseISO } from "date-fns";

export const shiftOrder = ["MORNING", "DAY", "OBGYN", "AFTERNOON", "NIGHT"];

export function getMonthDates(year, month) {
  const dates = [];
  let cursor = new Date(Date.UTC(year, month - 1, 1));

  while (cursor.getUTCMonth() === month - 1) {
    dates.push(format(cursor, "yyyy-MM-dd"));
    cursor = addDays(cursor, 1);
  }

  return dates;
}

export function dayLabel(date) {
  return format(parseISO(date), "EEE");
}

export function longDateLabel(date) {
  return format(parseISO(date), "d MMM yyyy");
}

export function isoDay(date) {
  const day = getDay(parseISO(date));
  return day === 0 ? 7 : day;
}

export function formatMonth(year, month) {
  return format(new Date(Date.UTC(year, month - 1, 1)), "MMMM yyyy");
}

export function groupByDate(rows, key = "rosterDate") {
  return rows.reduce((map, row) => {
    const date = row[key];
    if (!map.has(date)) map.set(date, []);
    map.get(date).push(row);
    return map;
  }, new Map());
}

export function monthInputValue(year, month) {
  return `${year}-${String(month).padStart(2, "0")}`;
}
