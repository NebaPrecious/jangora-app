import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';

export interface DailyTipResponse {
  date: string;
  tip: string | null;
}

/**
 * The user's local calendar date as YYYY-MM-DD. Deliberately not `toISOString()`,
 * which would give the UTC date and be a day off near midnight.
 */
export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

@Injectable({
  providedIn: 'root',
})
export class InsightsService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = API_BASE_URL;

  async getDailyTip(date: Date = new Date()): Promise<DailyTipResponse> {
    try {
      return await firstValueFrom(
        this.http.get<DailyTipResponse>(`${this.apiBaseUrl}/insights/daily-tip`, {
          params: { date: toLocalDateKey(date) },
        }),
      );
    } catch {
      throw new Error('We could not load today\'s tip.');
    }
  }
}
