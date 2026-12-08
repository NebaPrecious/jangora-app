/** Shared fake services used by page tests. */
import { BehaviorSubject } from 'rxjs';
import { MenuController, ModalController } from '@ionic/angular/standalone';

import { EXPENSE_CATEGORIES } from '../core/models/categories';
import { CategoriesService } from '../core/services/categories.service';
import { StreakService } from '../core/services/streak.service';

export const categoriesServiceFake = {
  all: EXPENSE_CATEGORIES,
  categories$: new BehaviorSubject(EXPENSE_CATEGORIES).asObservable(),
  load: () => Promise.resolve(EXPENSE_CATEGORIES),
};

export const streakServiceFake = {
  latest: null,
  summary$: new BehaviorSubject(null).asObservable(),
  getSummary: () => Promise.reject(new Error('not in tests')),
};

export const previewServiceProviders = [
  { provide: CategoriesService, useValue: categoriesServiceFake },
  { provide: StreakService, useValue: streakServiceFake },
  { provide: MenuController, useValue: { open: () => Promise.resolve(true), close: () => Promise.resolve(true) } },
  { provide: ModalController, useValue: { create: () => Promise.reject(new Error('no modals in tests')), dismiss: () => Promise.resolve(true) } },
];
