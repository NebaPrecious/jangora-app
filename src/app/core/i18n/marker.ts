/**
 * Marks an English text that is shown later (through `| t` in a template) so `npm run i18n:check` can
 * see that it needs a translation. Returns the text unchanged.
 */
export function tr(text: string): string {
  return text;
}
