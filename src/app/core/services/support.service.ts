import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';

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

  async sendFeedback(payload: FeedbackPayload): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${API_BASE_URL}/support/feedback`, payload).pipe(timeout(15000)));
    } catch {
      throw new Error("We couldn't send your feedback. Please try again.");
    }
  }
}
