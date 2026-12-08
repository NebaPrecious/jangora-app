import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';

export type ChatRole = 'user' | 'bot';

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: ChatRole;
  content: string;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface SuggestedPrompt {
  label: string;
  prompt: string;
}

interface ChatSessionWithMessages {
  session: ChatSession;
  messages: ChatMessage[];
}

interface SendMessageResponse {
  message: ChatMessage;
  session: ChatSession;
}

@Injectable({
  providedIn: 'root',
})
export class ChatService {
  private readonly apiBaseUrl = API_BASE_URL;

  readonly suggestedPrompts: SuggestedPrompt[] = [
    { label: 'Spending this month', prompt: 'How much did I spend this month?' },
    { label: 'Ways to save more', prompt: 'How can I save more money?' },
    { label: 'Set up a budget', prompt: 'Help me set up a budget.' },
    { label: 'Compound interest', prompt: 'What is compound interest?' },
  ];

  private readonly sessionsSubject = new BehaviorSubject<ChatSession[]>([]);
  readonly sessions$ = this.sessionsSubject.asObservable();

  private readonly activeSessionIdSubject = new BehaviorSubject<string>('');
  readonly activeSessionId$ = this.activeSessionIdSubject.asObservable();

  private readonly messagesSubject = new BehaviorSubject<ChatMessage[]>([]);
  readonly messages$ = this.messagesSubject.asObservable();

  private readonly isTypingSubject = new BehaviorSubject<boolean>(false);
  readonly isTyping$ = this.isTypingSubject.asObservable();

  private hasInitialized = false;

  get activeSessionId(): string {
    return this.activeSessionIdSubject.value;
  }

  get sessions(): ChatSession[] {
    return this.sessionsSubject.value;
  }

  constructor(private readonly http: HttpClient) {}

  async initialize(): Promise<void> {
    if (this.hasInitialized) return;
    this.hasInitialized = true;

    try {
      const sessions = await this.request(
        this.http.get<ChatSession[]>(`${this.apiBaseUrl}/chat/sessions`),
        'We could not load your chat history.',
      );
      this.sessionsSubject.next(sessions);

      if (sessions.length === 0) {
        await this.startNewChat();
        return;
      }

      await this.openSession(sessions[0].id);
    } catch (error) {
      this.hasInitialized = false;
      throw error;
    }
  }

  async startNewChat(): Promise<void> {
    const isCurrentSessionEmpty = !this.messagesSubject.value.some((message) => message.role === 'user');

    if (this.activeSessionIdSubject.value && isCurrentSessionEmpty) {
      return;
    }

    const { session, messages } = await this.request(
      this.http.post<ChatSessionWithMessages>(`${this.apiBaseUrl}/chat/sessions`, {}),
      'We could not start a new chat.',
    );

    this.sessionsSubject.next([session, ...this.sessionsSubject.value]);
    this.activeSessionIdSubject.next(session.id);
    this.messagesSubject.next(messages);
  }

  async openSession(sessionId: string): Promise<void> {
    const { session, messages } = await this.request(
      this.http.get<ChatSessionWithMessages>(`${this.apiBaseUrl}/chat/sessions/${sessionId}`),
      'We could not load this chat.',
    );

    this.activeSessionIdSubject.next(session.id);
    this.messagesSubject.next(messages);
    this.patchSessionInList(session);
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.request(
      this.http.delete<{ message: string }>(`${this.apiBaseUrl}/chat/sessions/${sessionId}`),
      'We could not delete this chat.',
    );

    const remaining = this.sessionsSubject.value.filter((session) => session.id !== sessionId);
    this.sessionsSubject.next(remaining);

    if (this.activeSessionIdSubject.value !== sessionId) return;

    if (remaining.length > 0) {
      await this.openSession(remaining[0].id);
    } else {
      this.activeSessionIdSubject.next('');
      this.messagesSubject.next([]);
      await this.startNewChat();
    }
  }

  async sendMessage(content: string): Promise<void> {
    const text = content.trim();
    const sessionId = this.activeSessionIdSubject.value;
    if (!text || this.isTypingSubject.value || !sessionId) return;

    this.appendLocalMessage(sessionId, 'user', text);
    this.isTypingSubject.next(true);

    try {
      const { message, session } = await this.request(
        this.http.post<SendMessageResponse>(`${this.apiBaseUrl}/chat/sessions/${sessionId}/messages`, { content: text }),
        'We could not send that message. Please try again.',
      );
      this.messagesSubject.next([...this.messagesSubject.value, message]);
      this.patchSessionInList(session);
    } catch (error) {
      this.appendLocalMessage(sessionId, 'bot', error instanceof Error ? error.message : 'We could not send that message.');
    } finally {
      this.isTypingSubject.next(false);
    }
  }

  async attachFile(file: File): Promise<void> {
    const sessionId = this.activeSessionIdSubject.value;
    if (this.isTypingSubject.value || !sessionId) return;

    this.appendLocalMessage(sessionId, 'user', `📎 ${file.name}`);
    this.isTypingSubject.next(true);

    await this.delay(500);
    this.appendLocalMessage(
      sessionId,
      'bot',
      "I can't read attachments yet — file support isn't connected on the backend. Once it is, I'll be able to look at files like this.",
    );
    this.isTypingSubject.next(false);
  }

  private appendLocalMessage(sessionId: string, role: ChatRole, content: string): void {
    const message: ChatMessage = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sessionId,
      role,
      content,
      createdAt: new Date().toISOString(),
    };
    this.messagesSubject.next([...this.messagesSubject.value, message]);
  }

  private patchSessionInList(session: ChatSession): void {
    const exists = this.sessionsSubject.value.some((existing) => existing.id === session.id);
    const updated = exists
      ? this.sessionsSubject.value.map((existing) => (existing.id === session.id ? session : existing))
      : [session, ...this.sessionsSubject.value];

    this.sessionsSubject.next(updated);
  }

  private async request<T>(observable: Observable<T>, fallbackMessage: string): Promise<T> {
    try {
      return await firstValueFrom(observable);
    } catch (error) {
      throw this.toFriendlyError(error, fallbackMessage);
    }
  }

  private toFriendlyError(error: unknown, fallbackMessage: string): Error {
    if (error instanceof HttpErrorResponse) {
      const backendMessage = typeof error.error?.message === 'string' ? error.error.message : '';
      return new Error(backendMessage || fallbackMessage);
    }

    return new Error(fallbackMessage);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
