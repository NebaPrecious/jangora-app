import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { I18nService } from '../i18n/i18n.service';
import { CUSTOM_CATEGORY_COLORS, CategoryInfo, allCategories, isDefaultCategory, setCustomCategories } from '../models/categories';

/**
 * Custom category endpoints:
 *   GET    /categories              -> CustomCategory[]
 *   POST   /categories {name, icon} -> CustomCategory (409 if the name exists)
 *   DELETE /categories/:id          -> { deleted: true } (expenses keep the name)
 * The backend must also accept these names in Expense.category and Budget.categoryBudgets.
 */
export interface CustomCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  createdAt: string;
}

@Injectable({
  providedIn: 'root',
})
export class CategoriesService {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);
  private readonly listSubject = new BehaviorSubject<CategoryInfo[]>(allCategories());
  /** Built-in + custom categories, updated whenever the list changes. */
  readonly categories$ = this.listSubject.asObservable();
  private loaded = false;

  get all(): CategoryInfo[] {
    return this.listSubject.getValue();
  }

  /** Loads custom categories once (call again with force=true to refresh). */
  async load(force = false): Promise<CategoryInfo[]> {
    if (this.loaded && !force) return this.all;
    try {
      const custom = await firstValueFrom(this.http.get<CustomCategory[]>(`${API_BASE_URL}/categories`));
      this.apply(custom);
      this.loaded = true;
    } catch {
      // Keep the built-in list if custom categories can't be loaded.
    }
    return this.all;
  }

  async create(name: string, icon: string): Promise<CategoryInfo> {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (clean.length < 2) throw new Error(this.i18n.t('Give the category a name (at least 2 letters).'));
    if (clean.length > 24) throw new Error(this.i18n.t('Keep the name under 24 characters.'));
    if (this.all.some((item) => item.id.toLowerCase() === clean.toLowerCase())) {
      throw new Error(this.i18n.t('You already have a "{name}" category.', { name: clean }));
    }
    try {
      await firstValueFrom(this.http.post<CustomCategory>(`${API_BASE_URL}/categories`, { name: clean, icon }));
    } catch {
      throw new Error(this.i18n.t('We could not create this category. Please try again.'));
    }
    await this.load(true);
    return this.all.find((item) => item.id === clean) ?? { id: clean, icon, color: CUSTOM_CATEGORY_COLORS[0] };
  }

  async remove(category: CategoryInfo): Promise<void> {
    if (!category.customId || isDefaultCategory(category.id)) return;
    await firstValueFrom(this.http.delete(`${API_BASE_URL}/categories/${category.customId}`));
    await this.load(true);
  }

  private apply(custom: CustomCategory[]): void {
    setCustomCategories(
      custom.map((item, index) => ({
        id: item.name,
        customId: item.id,
        icon: item.icon,
        color: item.color || CUSTOM_CATEGORY_COLORS[index % CUSTOM_CATEGORY_COLORS.length],
      })),
    );
    this.listSubject.next(allCategories());
  }
}
