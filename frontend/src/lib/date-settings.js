// The user's timezone and date format (Settings), for code that isn't a
// component. AppDataProvider sets them whenever the settings change.
let timezone;
let dateFormat = "YYYY-MM-DD";

export function configureDates(settings) {
  timezone = settings?.timezone;
  dateFormat = settings?.date_format ?? "YYYY-MM-DD";
}

// A moment as a Date whose local fields (getDate, getHours...) read as they
// do in the user's timezone.
export function inUserTimezone(date) {
  if (!timezone) return date;

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, Number(value)]),
  );

  return new Date(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
  );
}

export const userNow = () => inUserTimezone(new Date());

export const pad = (value) => String(value).padStart(2, "0");

// A Date written in the user's format, from its local fields.
export function writeDate(date) {
  return dateFormat
    .replace("YYYY", date.getFullYear())
    .replace("MM", pad(date.getMonth() + 1))
    .replace("DD", pad(date.getDate()));
}
