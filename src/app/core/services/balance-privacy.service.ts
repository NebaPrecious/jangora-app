import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

const STORAGE_KEY = 'jangora-hide-balances';

/** "Hide balances" eye toggle: masks money amounts on Home for privacy in public. */
@Injectable({
  providedIn: 'root',
})
export class BalancePrivacyService {
  private readonly hiddenSubject = new BehaviorSubject<boolean>(this.read());
  readonly hidden$ = this.hiddenSubject.asObservable();

  get hidden(): boolean {
    return this.hiddenSubject.getValue();
  }

  set(hidden: boolean): void {
    this.hiddenSubject.next(hidden);
    try {
      localStorage.setItem(STORAGE_KEY, hidden ? '1' : '0');
    } catch {
      // ignore
    }
  }

  toggle(): void {
    this.set(!this.hidden);
  }

  private read(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }
}
