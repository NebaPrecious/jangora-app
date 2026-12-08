import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { categoryInfo, setCustomCategories } from '../models/categories';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  let service: CategoriesService;
  let http: HttpTestingController;

  beforeEach(() => {
    setCustomCategories([]);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CategoriesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    setCustomCategories([]);
  });

  it('adds custom categories after the 11 built-in ones', async () => {
    const loading = service.load();
    http.expectOne('http://localhost:3000/categories').flush([
      { id: 'c1', name: 'School fees', icon: 'school-outline', color: '', createdAt: '' },
    ]);
    const list = await loading;
    expect(list.length).toBe(12);
    expect(list[11]).toEqual(jasmine.objectContaining({ id: 'School fees', customId: 'c1', icon: 'school-outline' }));
    expect(categoryInfo('School fees').icon).toBe('school-outline');
  });

  it('validates names before calling the API', async () => {
    await expectAsync(service.create(' a ', 'gift-outline')).toBeRejectedWithError(/at least 2 letters/);
    await expectAsync(service.create('shopping', 'gift-outline')).toBeRejectedWithError(/already have/);
    http.expectNone('http://localhost:3000/categories');
  });

  it('falls back to a generic icon for unknown names', () => {
    expect(categoryInfo('Something old').icon).toBe('pricetag-outline');
  });
});
