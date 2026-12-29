import { addIcons } from 'ionicons';
import {
  airplaneOutline,
  bagHandleOutline,
  bookOutline,
  briefcaseOutline,
  cafeOutline,
  carOutline,
  constructOutline,
  fitnessOutline,
  gameControllerOutline,
  giftOutline,
  heartOutline,
  homeOutline,
  pawOutline,
  peopleOutline,
  phonePortraitOutline,
  pricetagOutline,
  schoolOutline,
  shirtOutline,
  waterOutline,
  ellipsisHorizontalCircleOutline,
  filmOutline,
  flashOutline,
  medkitOutline,
  restaurantOutline,
  busOutline,
  carSportOutline,
  ticketOutline,
  callOutline,
  trendingUpOutline,
  cashOutline,
} from 'ionicons/icons';

import { tr } from '../i18n/marker';
import { ExpenseCategory } from '../services/expenses.service';

export interface CategoryInfo {
  id: ExpenseCategory;
  /** Set for user-created categories (needed to delete them). */
  customId?: string;
  icon: string;
  /** Chart / accent colour - picked to stay distinguishable next to each other. */
  color: string;
  /** Short examples that help people pick the right category (English; show it through `| t`). */
  hint?: string;
}

export const EXPENSE_CATEGORIES: CategoryInfo[] = [
  { id: 'Food & Drinks', icon: 'restaurant-outline', color: '#E8590C', hint: tr('Meals, groceries, drinks') },
  { id: 'Shopping', icon: 'bag-handle-outline', color: '#1C7ED6', hint: tr('Clothes, shoes, things for the home') },
  { id: 'Housing', icon: 'home-outline', color: '#F08C00', hint: tr('Rent, electricity, water') },
  { id: 'Vehicle', icon: 'car-sport-outline', color: '#7048E8', hint: tr('Fuel, repairs, parking') },
  { id: 'Transportation', icon: 'bus-outline', color: '#5C7C8A', hint: tr('Taxi, bus, moto, travel') },
  { id: 'Life & Entertainment', icon: 'ticket-outline', color: '#2F9E44', hint: tr('Outings, events, hobbies, gifts') },
  { id: 'Communication', icon: 'call-outline', color: '#3B5BDB', hint: tr('Phone credit, internet, TV') },
  { id: 'Investments', icon: 'trending-up-outline', color: '#D6336C', hint: tr('Business, shares, njangi') },
  { id: 'Financial expenses', icon: 'cash-outline', color: '#0C8599', hint: tr('Fees, loans, taxes, insurance') },
  { id: 'Health', icon: 'medkit-outline', color: '#E03131', hint: tr('Doctor, pharmacy, hospital') },
  { id: 'Other', icon: 'ellipsis-horizontal-circle-outline', color: '#868E96', hint: tr('Anything else') },
];

/**
 * Category names used before the new list. Old expenses and budgets are shown
 * under the new name (the backend should migrate stored data the same way).
 */
export const LEGACY_CATEGORIES: Record<string, string> = {
  Food: 'Food & Drinks',
  Transport: 'Transportation',
  Bills: 'Housing',
  Entertainment: 'Life & Entertainment',
};

/** Returns the current name for a category (old names are mapped to new ones). */
export function normalizeCategory(category: string): string {
  return LEGACY_CATEGORIES[category] ?? category;
}

/** Colours given to user-created categories, in order. */
export const CUSTOM_CATEGORY_COLORS = ['#2A9D8F', '#C77DFF', '#E76F51', '#3A86FF', '#B5838D', '#6A994E', '#F28482', '#577590'];

/** Icons offered when creating a category. */
export const CUSTOM_CATEGORY_ICONS = [
  'school-outline',
  'home-outline',
  'gift-outline',
  'heart-outline',
  'people-outline',
  'phone-portrait-outline',
  'airplane-outline',
  'shirt-outline',
  'cafe-outline',
  'fitness-outline',
  'book-outline',
  'construct-outline',
  'paw-outline',
  'game-controller-outline',
  'water-outline',
  'briefcase-outline',
];

/** User-created categories, kept up to date by CategoriesService. */
let customCategories: CategoryInfo[] = [];

export function setCustomCategories(list: CategoryInfo[]): void {
  customCategories = list;
}

/** Built-in categories followed by the user's own. */
export function allCategories(): CategoryInfo[] {
  return [...EXPENSE_CATEGORIES, ...customCategories];
}

export function isDefaultCategory(category: string): boolean {
  const name = normalizeCategory(category);
  return EXPENSE_CATEGORIES.some((item) => item.id === name);
}

export function categoryInfo(category: string | null | undefined): CategoryInfo {
  const name = category ? normalizeCategory(category) : category;
  return (
    allCategories().find((item) => item.id === name) ??
    (category
      ? { id: category, icon: 'pricetag-outline', color: '#8D99AE' }
      : EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1])
  );
}

/** Registers the category icons once for the whole app (called from AppComponent). */
export function registerCategoryIcons(): void {
  addIcons({
    airplaneOutline,
    bagHandleOutline,
    bookOutline,
    briefcaseOutline,
    cafeOutline,
    carOutline,
    constructOutline,
    fitnessOutline,
    gameControllerOutline,
    giftOutline,
    heartOutline,
    homeOutline,
    pawOutline,
    peopleOutline,
    phonePortraitOutline,
    pricetagOutline,
    schoolOutline,
    shirtOutline,
    waterOutline,
    ellipsisHorizontalCircleOutline,
    busOutline,
    carSportOutline,
    ticketOutline,
    callOutline,
    trendingUpOutline,
    cashOutline,
    filmOutline,
    flashOutline,
    medkitOutline,
    restaurantOutline,
  });
}
