import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { I18nService } from '../i18n/i18n.service';

/**
 * Feedback endpoint:
 *   POST /support/feedback { topic, rating, message, appVersion, platform } -> { id, receivedAt }
 */
export type FeedbackTopic = 'idea' | 'problem' | 'praise' | 'other';

export interface FeedbackPayload {
  topic: FeedbackTopic;
  rating: number | null;
  message: string;
  appVersion: string;
  platform: string;
}

@Injectable({
  providedIn: 'root',
})
export class SupportService {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18nService);

  async sendFeedback(payload: FeedbackPayload): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${API_BASE_URL}/support/feedback`, payload).pipe(timeout(15000)));
    } catch {
      throw new Error(this.i18n.t('We couldn\'t send your feedback. Please try again.'));
    }
  }
}
