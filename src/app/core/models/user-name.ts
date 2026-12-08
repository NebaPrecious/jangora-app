/** Name shown when the user has not entered one. */
export const DEFAULT_USER_NAME = 'Zano';

/** Returns the first name that is filled in, or "Zano" if none is. */
export function displayName(...names: Array<string | null | undefined>): string {
  for (const name of names) {
    const clean = (name ?? '').trim();
    if (clean) return clean;
  }
  return DEFAULT_USER_NAME;
}

/** Joins first and last name, skipping empty parts. */
export function fullName(firstName?: string | null, lastName?: string | null): string {
  return [firstName, lastName].map((part) => (part ?? '').trim()).filter(Boolean).join(' ');
}
