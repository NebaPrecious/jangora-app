import { ChartOptions } from 'chart.js';
import { appLocale } from '../../core/i18n/locale';

/** Chart.js paints on a canvas, so it cannot read CSS variables itself: resolve them to real colors. */
export function cssVar(name: string, fallback = '#888888', root: Element = document.documentElement): string {
  const value = getComputedStyle(root).getPropertyValue(name).trim();
  return value || fallback;
}

/** Turns `var(--ion-color-warning)` (as used in category-meta) into the color it currently stands for. */
export function resolveCssColor(value: string, root: Element = document.documentElement): string {
  const match = /^var\((--[a-z0-9-]+)\)$/i.exec(value.trim());
  return match ? cssVar(match[1], '#888888', root) : value;
}

export interface ChartPalette {
  text: string;
  textMuted: string;
  grid: string;
  surface: string;
  primary: string;
  primaryRgb: string;
}

/** The colors the charts use right now, so they follow light and dark mode. */
export function readChartPalette(root: Element = document.documentElement): ChartPalette {
  return {
    text: cssVar('--app-text-body', '#555555', root),
    textMuted: cssVar('--app-text-caption', '#888888', root),
    grid: cssVar('--app-glass-border', 'rgba(0,0,0,0.08)', root),
    surface: cssVar('--app-glass-bg-strong', '#ffffff', root),
    primary: cssVar('--ion-color-primary', '#52B788', root),
    primaryRgb: cssVar('--ion-color-primary-rgb', '82, 183, 136', root),
  };
}

/** Axis, grid and font settings shared by the bar and line charts. */
export function baseCartesianOptions(palette: ChartPalette): ChartOptions<'bar' | 'line'> {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 400 },
    plugins: { legend: { display: false } },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: { color: palette.textMuted, font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        grid: { color: palette.grid },
        border: { display: false },
        ticks: { color: palette.textMuted, font: { size: 11 }, maxTicksLimit: 5 },
      },
    },
  };
}

/** "2026-12-08" as a local date (not UTC, so it never slips a day). */
export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatCompact(amount: number): string {
  // `notation` is newer than this project's TypeScript lib, but every supported browser has it.
  return new Intl.NumberFormat(appLocale(), { notation: 'compact', maximumFractionDigits: 1 } as Intl.NumberFormatOptions).format(amount);
}

export function formatMoney(amount: number, currency: string): string {
  return `${currency} ${Number(amount || 0).toLocaleString(appLocale())}`;
}
