import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { toLocalDateKey } from '../models/local-date';

export interface DailyTipResponse {
  date: string;
  /** Null when the user has no data yet or the AI could not write a tip today. */
  tip: string | null;
}

/** Today's AI money tip (written by Claude on the backend, once per user per local day). */
@Injectable({
  providedIn: 'root',
})
export class DailyTipService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = API_BASE_URL;

  /** Resolves to the tip text, or null when there is none or the request fails. Never rejects. */
  async getTodayTip(now: Date = new Date()): Promise<string | null> {
    try {
      const response = await firstValueFrom(
        this.http.get<DailyTipResponse>(`${this.apiBaseUrl}/insights/daily-tip`, {
          params: { date: toLocalDateKey(now) },
        }),
      );
      const tip = typeof response?.tip === 'string' ? response.tip.trim() : '';
      return tip || null;
    } catch {
      return null;
    }
  }
}
