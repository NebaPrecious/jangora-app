import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { Subject } from 'rxjs';

import { SavingsService } from '../../../core/services/savings.service';
import { SavingsHomePage } from './savings-home.page';

describe('SavingsHomePage', () => {
  let fixture: ComponentFixture<SavingsHomePage>;
  let component: SavingsHomePage;

  beforeEach(async () => {
    const savingsService = {
      refresh$: new Subject<number>().asObservable(),
      getGoals: jasmine.createSpy('getGoals').and.resolveTo([]),
      getSummary: jasmine.createSpy('getSummary').and.resolveTo({
        totalSaved: 0,
        activeGoals: 0,
        completedGoals: 0,
        goalCompletionRate: 0,
        recentSavings: [],
        savingsOverTime: [],
        plan: { isEnabled: false, currentStreak: 0, longestStreak: 0 },
      }),
    };

    await TestBed.configureTestingModule({
      imports: [SavingsHomePage, RouterTestingModule],
      providers: [{ provide: SavingsService, useValue: savingsService }],
    }).compileComponents();

    fixture = TestBed.createComponent(SavingsHomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('offers Savings Analytics and opens it', () => {
    const navigateSpy = spyOn(TestBed.inject(Router), 'navigateByUrl');
    const rows = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button.list-row'));
    const analyticsRow = rows.find((row) => row.textContent?.includes('Savings Analytics'));

    expect(analyticsRow).toBeDefined();
    analyticsRow?.click();

    expect(navigateSpy).toHaveBeenCalledWith('/savings/analytics');
    expect(component).toBeTruthy();
  });
});
