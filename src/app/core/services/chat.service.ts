import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { isTransientNetworkError, TRANSIENT_NETWORK_MESSAGE } from '../errors/network-error.util';
import { Expense, ExpenseCategory } from './expenses.service';

export type ChatRole = 'user' | 'bot';

/** Expense details the assistant read from a receipt photo, waiting for the user to confirm. */
export interface ChatReceipt {
  /** Decimal string, e.g. "4500.00". */
  amount: string;
  currency: string;
  category: ExpenseCategory;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  note: string | null;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  receipt?: ChatReceipt | null;
  receiptExpenseId?: string | null;
}

/** Optional overrides applied when a receipt is saved as an expense. `date` is a full ISO timestamp. */
export interface ReceiptSaveChanges {
  amount?: string;
  currency?: string;
  category?: ExpenseCategory;
  date?: string;
  note?: string | null;
}

export const RECEIPT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
export const RECEIPT_USER_MESSAGE = 'Sent a receipt photo';

/** Returns a friendly message if the file cannot be sent as a receipt, or null if it is fine. */
export function validateReceiptFile(file: File): string | null {
  if (!RECEIPT_IMAGE_TYPES.includes(file.type)) {
    return 'Please choose a JPG, PNG, WEBP or GIF photo of your receipt.';
  }

  if (file.size > MAX_RECEIPT_BYTES) {
    return 'That photo is too large. Please use one under 5 MB.';
  }

  if (file.size === 0) {
    return 'That photo looks empty. Please try another one.';
  }

  return null;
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

/** An error whose message is already safe to show to the user as-is. */
class FriendlyChatError extends Error {}

interface ScanReceiptResponse {
  userMessage: ChatMessage;
  message: ChatMessage;
  session: ChatSession;
}

interface SaveReceiptResponse {
  message: ChatMessage;
  expense: Expense;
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

  /** True while a receipt photo is being uploaded and read, so the typing indicator can say so. */
  private readonly isReadingReceiptSubject = new BehaviorSubject<boolean>(false);
  readonly isReadingReceipt$ = this.isReadingReceiptSubject.asObservable();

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

  /**
   * Uploads a receipt photo to the active chat (starting one first if needed). The user's message shows right away;
   * if the upload fails it is removed again and a friendly error is thrown for the caller to show.
   */
  async scanReceipt(file: File): Promise<void> {
    if (this.isTypingSubject.value) return;

    const invalidReason = validateReceiptFile(file);
    if (invalidReason) {
      throw new Error(invalidReason);
    }

    this.isTypingSubject.next(true);
    this.isReadingReceiptSubject.next(true);
    let optimisticId = '';

    try {
      const sessionId = await this.ensureActiveSession();

      optimisticId = this.appendLocalMessage(sessionId, 'user', RECEIPT_USER_MESSAGE);

      const formData = new FormData();
      formData.append('image', file, file.name || 'receipt');

      const { userMessage, message, session } = await firstValueFrom(
        this.http.post<ScanReceiptResponse>(`${this.apiBaseUrl}/chat/sessions/${sessionId}/receipt`, formData),
      );

      if (this.activeSessionIdSubject.value === sessionId) {
        const withoutOptimistic = this.messagesSubject.value.filter((existing) => existing.id !== optimisticId);
        this.messagesSubject.next([...withoutOptimistic, userMessage, message]);
      }
      this.patchSessionInList(session);
    } catch (error) {
      if (optimisticId) {
        this.messagesSubject.next(this.messagesSubject.value.filter((existing) => existing.id !== optimisticId));
      }
      throw this.toFriendlyReceiptUploadError(error);
    } finally {
      this.isReadingReceiptSubject.next(false);
      this.isTypingSubject.next(false);
    }
  }

  /**
   * Saves a receipt the assistant read as a real expense, optionally with the user's corrections, and links the
   * chat message to it so its confirm card flips to the saved state.
   */
  async saveReceipt(sessionId: string, messageId: string, changes: ReceiptSaveChanges = {}): Promise<Expense> {
    const body = this.pickDefinedReceiptChanges(changes);

    try {
      const { message, expense } = await firstValueFrom(
        this.http.post<SaveReceiptResponse>(
          `${this.apiBaseUrl}/chat/sessions/${sessionId}/messages/${messageId}/receipt/save`,
          body,
        ),
      );

      this.patchMessage({ ...message, receiptExpenseId: message.receiptExpenseId ?? expense.id });
      return expense;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        void this.refreshSessionQuietly(sessionId);
        throw new Error('This receipt is already saved as an expense.');
      }

      throw this.toFriendlyReceiptSaveError(error);
    }
  }

  /** Returns the open chat's id, starting a new chat first if none is open yet. */
  private async ensureActiveSession(): Promise<string> {
    if (!this.activeSessionIdSubject.value) {
      try {
        await this.startNewChat();
      } catch {
        throw new FriendlyChatError('We could not start a new chat. Please try again.');
      }
    }

    const sessionId = this.activeSessionIdSubject.value;
    if (!sessionId) {
      throw new FriendlyChatError('We could not start a new chat. Please try again.');
    }

    return sessionId;
  }

  private pickDefinedReceiptChanges(changes: ReceiptSaveChanges): ReceiptSaveChanges {
    const allowed: Array<keyof ReceiptSaveChanges> = ['amount', 'currency', 'category', 'date', 'note'];
    const body: Record<string, unknown> = {};

    for (const key of allowed) {
      if (changes[key] !== undefined) {
        body[key] = changes[key];
      }
    }

    return body as ReceiptSaveChanges;
  }

  private patchMessage(message: ChatMessage): void {
    const current = this.messagesSubject.value;
    if (!current.some((existing) => existing.id === message.id)) return;

    this.messagesSubject.next(current.map((existing) => (existing.id === message.id ? { ...existing, ...message } : existing)));
  }

  /** Reloads the open chat so a receipt saved elsewhere (e.g. another device) shows as saved. Never throws. */
  private async refreshSessionQuietly(sessionId: string): Promise<void> {
    if (this.activeSessionIdSubject.value !== sessionId) return;

    try {
      await this.openSession(sessionId);
    } catch {
      // The friendly 409 message is already shown; a failed refresh is not worth a second error.
    }
  }

  private toFriendlyReceiptUploadError(error: unknown): Error {
    if (isTransientNetworkError(error)) {
      return new Error(TRANSIENT_NETWORK_MESSAGE);
    }

    if (error instanceof HttpErrorResponse) {
      if (error.status === 413) {
        return new Error('That photo is too large. Please use one under 5 MB.');
      }

      if (error.status === 400) {
        return new Error('We could not use that photo. Please choose a JPG, PNG, WEBP or GIF image.');
      }

      if (error.status === 401) {
        return new Error('Your session expired. Please sign in again.');
      }
    }

    if (error instanceof FriendlyChatError) {
      return error;
    }

    return new Error('We could not read your receipt right now. Please try again.');
  }

  private toFriendlyReceiptSaveError(error: unknown): Error {
    if (isTransientNetworkError(error)) {
      return new Error(TRANSIENT_NETWORK_MESSAGE);
    }

    if (error instanceof HttpErrorResponse) {
      if (error.status === 404) {
        return new Error('We could not find this receipt anymore.');
      }

      if (error.status === 400) {
        return new Error('Some receipt details look invalid. Please check them and try again.');
      }

      if (error.status === 401) {
        return new Error('Your session expired. Please sign in again.');
      }
    }

    return new Error('We could not save this expense. Please try again.');
  }

  private appendLocalMessage(sessionId: string, role: ChatRole, content: string): string {
    const message: ChatMessage = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sessionId,
      role,
      content,
      createdAt: new Date().toISOString(),
    };
    this.messagesSubject.next([...this.messagesSubject.value, message]);
    return message.id;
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
}
