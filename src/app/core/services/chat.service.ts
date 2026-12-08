import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';

/**
 * Chat endpoints:
 *   GET    /chat/messages            -> ChatMessage[] (oldest first)
 *   POST   /chat/messages {content}  -> { userMessage, botMessage }
 *   DELETE /chat/messages            -> { cleared: true }
 */
export interface ChatAction {
  label: string;
  route: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'bot';
  content: string;
  timestamp: string;
  /** Optional shortcut buttons the bot offers (e.g. "Set a budget"). */
  actions?: ChatAction[];
}

export interface SendChatMessageResponse {
  userMessage: ChatMessage;
  botMessage: ChatMessage;
}

@Injectable({
  providedIn: 'root',
})
export class ChatService {
  private readonly http = inject(HttpClient);

  private readonly apiBaseUrl = API_BASE_URL;

  async getHistory(): Promise<ChatMessage[]> {
    try {
      return await firstValueFrom(this.http.get<ChatMessage[]>(`${this.apiBaseUrl}/chat/messages`));
    } catch {
      throw new Error('We could not load your conversation.');
    }
  }

  async send(content: string): Promise<SendChatMessageResponse> {
    try {
      return await firstValueFrom(
        this.http.post<SendChatMessageResponse>(`${this.apiBaseUrl}/chat/messages`, { content }).pipe(timeout(30000)),
      );
    } catch {
      throw new Error("Jangora couldn't reply just now. Please try again.");
    }
  }

  async clearHistory(): Promise<void> {
    await firstValueFrom(this.http.delete<{ cleared: boolean }>(`${this.apiBaseUrl}/chat/messages`));
  }
}
