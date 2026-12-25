/**
 * The user's LOCAL calendar date as YYYY-MM-DD. Deliberately not `toISOString()`,
 * which gives the UTC date and is a day off near midnight outside UTC.
 */
export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
