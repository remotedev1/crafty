export function normalizeReportRange(from?: string, to?: string) {
  const today = new Date();
  const defaultTo = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );
  const defaultFrom = new Date(defaultTo);
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 29);
  const parse = (value: string | undefined, fallback: Date) => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new Error("Enter a valid report date.");
    }
    return date;
  };
  let fromDate = parse(from, defaultFrom);
  let toDate = parse(to, defaultTo);
  if (fromDate > toDate) [fromDate, toDate] = [toDate, fromDate];
  const maxFrom = new Date(toDate);
  maxFrom.setUTCDate(maxFrom.getUTCDate() - 365);
  if (fromDate < maxFrom) fromDate = maxFrom;
  const format = (date: Date) => date.toISOString().slice(0, 10);
  return { from: format(fromDate), to: format(toDate), fromDate, toDate };
}
