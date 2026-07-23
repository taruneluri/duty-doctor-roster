export function pad(value) {
  return String(value).padStart(2, "0");
}

export function toDateOnly(value) {
  if (!value) return value;
  if (typeof value === "string") return value.slice(0, 10);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export function monthStart(year, month) {
  return `${year}-${pad(month)}-01`;
}

export function nextMonthStart(year, month) {
  const date = new Date(Date.UTC(year, month, 1));
  return date.toISOString().slice(0, 10);
}

export function getMonthDates(year, month) {
  const dates = [];
  const cursor = new Date(Date.UTC(year, month - 1, 1));

  while (cursor.getUTCMonth() === month - 1) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return dates;
}

export function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function previousDate(dateString) {
  return addDays(dateString, -1);
}

export function nextDate(dateString) {
  return addDays(dateString, 1);
}

export function isoDayOfWeek(dateString) {
  const day = new Date(`${dateString}T00:00:00.000Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

export function weekStart(dateString) {
  return addDays(dateString, -(isoDayOfWeek(dateString) - 1));
}

export function weekKey(dateString) {
  return weekStart(dateString);
}

export function groupDatesByWeek(dates) {
  const weeks = new Map();

  for (const date of dates) {
    const key = weekKey(date);
    if (!weeks.has(key)) weeks.set(key, []);
    weeks.get(key).push(date);
  }

  return weeks;
}

export function dayName(dateString) {
  return new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(
    new Date(`${dateString}T00:00:00.000Z`)
  );
}
