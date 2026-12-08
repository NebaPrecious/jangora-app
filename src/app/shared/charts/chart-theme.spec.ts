import {
  baseCartesianOptions,
  cssVar,
  formatCompact,
  formatMoney,
  parseDateKey,
  readChartPalette,
  resolveCssColor,
} from './chart-theme';

describe('chart theme helpers', () => {
  let root: HTMLElement;

  beforeEach(() => {
    root = document.createElement('div');
    root.style.setProperty('--ion-color-warning', '#F4A261');
    root.style.setProperty('--app-text-body', 'rgb(1, 2, 3)');
    document.body.appendChild(root);
  });

  afterEach(() => root.remove());

  it('reads a CSS variable and falls back when it is missing', () => {
    expect(cssVar('--ion-color-warning', '#000', root)).toBe('#F4A261');
    expect(cssVar('--does-not-exist', '#123456', root)).toBe('#123456');
  });

  it('turns var(--name) into the color it stands for, and leaves real colors alone', () => {
    expect(resolveCssColor('var(--ion-color-warning)', root)).toBe('#F4A261');
    expect(resolveCssColor('#abcdef', root)).toBe('#abcdef');
    expect(resolveCssColor('rgb(1, 2, 3)', root)).toBe('rgb(1, 2, 3)');
  });

  it('builds the palette from the current theme tokens', () => {
    const palette = readChartPalette(root);

    expect(palette.text).toBe('rgb(1, 2, 3)');
    expect(palette.primary).toBeTruthy();
    expect(palette.grid).toBeTruthy();
  });

  it('hides the legend and starts the value axis at zero', () => {
    const options = baseCartesianOptions(readChartPalette(root));

    expect(options?.plugins?.legend?.display).toBeFalse();
    expect((options?.scales?.['y'] as { beginAtZero?: boolean }).beginAtZero).toBeTrue();
    expect(options?.responsive).toBeTrue();
  });

  it('reads a date key as a local date so it never slips a day', () => {
    const date = parseDateKey('2026-12-08');

    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(8);
  });

  it('formats money and compact axis numbers', () => {
    expect(formatMoney(86500, 'XAF')).toBe(`XAF ${(86500).toLocaleString()}`);
    expect(formatMoney(NaN, 'XAF')).toBe('XAF 0');
    expect(formatCompact(1500)).toMatch(/1\.5/);
    expect(formatCompact(0)).toBe('0');
  });
});
