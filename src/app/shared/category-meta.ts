import { ExpenseCategory } from '../core/services/expenses.service';

export interface CategoryMeta {
  icon: string;
  color: string;
  rgb: string;
}

export const CATEGORY_META: Record<ExpenseCategory, CategoryMeta> = {
  Food: { icon: 'fast-food-outline', color: 'var(--ion-color-warning)', rgb: 'var(--ion-color-warning-rgb)' },
  Transport: { icon: 'car-outline', color: 'var(--ion-color-info)', rgb: 'var(--ion-color-info-rgb)' },
  Bills: { icon: 'receipt-outline', color: 'var(--ion-color-primary)', rgb: 'var(--ion-color-primary-rgb)' },
  Health: { icon: 'heart-outline', color: 'var(--ion-color-danger)', rgb: 'var(--ion-color-danger-rgb)' },
  Entertainment: { icon: 'film-outline', color: 'var(--app-color-gold)', rgb: 'var(--app-color-gold-rgb)' },
  Shopping: { icon: 'bag-handle-outline', color: 'var(--ion-color-secondary)', rgb: 'var(--ion-color-secondary-rgb)' },
  Other: { icon: 'ellipsis-horizontal-outline', color: 'var(--ion-color-success)', rgb: 'var(--ion-color-success-rgb)' },
};

const DEFAULT_META: CategoryMeta = CATEGORY_META.Other;

export function categoryIcon(category: string): string {
  return (CATEGORY_META[category as ExpenseCategory] ?? DEFAULT_META).icon;
}

export function categoryColor(category: string): string {
  return (CATEGORY_META[category as ExpenseCategory] ?? DEFAULT_META).color;
}

export function categoryBackground(category: string): string {
  return `rgba(${(CATEGORY_META[category as ExpenseCategory] ?? DEFAULT_META).rgb}, 0.14)`;
}
