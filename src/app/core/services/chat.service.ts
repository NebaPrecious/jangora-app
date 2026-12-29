import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Subject, firstValueFrom, timeout } from 'rxjs';

import { API_BASE_URL } from '../api/api.config';
import { inAppLanguage, isTransientNetworkError, TRANSIENT_NETWORK_MESSAGE } from '../errors/network-error.util';
import { I18nService } from '../i18n/i18n.service';
import { tr } from '../i18n/marker';
import { Expense, ExpenseCategory, ExpensesService } from './expenses.service';

/**
 * Chat endpoints (jangora-api src/chatbot):
 *   GET    /chat/sessions                    -> ChatSession[] (most recently updated first)
 *   POST   /chat/sessions                    -> { session, messages: [greeting] }
 *   GET    /chat/sessions/:id                -> { session, messages } (oldest first)
 *   POST   /chat/sessions/:id/messages       {content} -> { message (bot reply), session }
 *   DELETE /chat/sessions/:id                -> { message }
 *   POST   /chat/sessions/:id/receipt        multipart 'image' -> { userMessage, message, session }
 *   POST   /chat/sessions/:id/messages/:messageId/receipt/save {overrides} -> { message, expense }
 *
 * The app keeps a single conversation: the most recent session (one is created when there is none).
 */
export interface ChatAction {
  label: string;
  route: string;
}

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
  role: 'user' | 'bot';
  content: string;
  /** ISO timestamp (the backend's `createdAt`). */
  timestamp: string;
  /** Optional shortcut buttons the bot offers (e.g. "Set a budget"). */
  actions?: ChatAction[];
  receipt?: ChatReceipt | null;
  /** Set once the receipt was saved as an expense. */
  receiptExpenseId?: string | null;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface SendChatMessageResponse {
  userMessage: ChatMessage;
  botMessage: ChatMessage;
}

/** Optional overrides applied when a receipt is saved. `date` is a full ISO timestamp. */
export interface ReceiptSaveChanges {
  amount?: string;
  currency?: string;
  category?: ExpenseCategory;
  date?: string;
  note?: string | null;
}

export interface ReceiptSavedEvent {
  sessionId: string;
  messageId: string;
  expenseId: string;
}

export const RECEIPT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
export const RECEIPT_USER_MESSAGE = 'Sent a receipt photo';

const SEND_TIMEOUT_MS = 30000;
/** Reading a photo takes longer than a text reply. */
const RECEIPT_TIMEOUT_MS = 60000;

/** Returns a friendly message (in English; show it through I18nService.t) if the file cannot be sent as a receipt, or null if it is fine. */
export function validateReceiptFile(file: Blob): string | null {
  if (!RECEIPT_IMAGE_TYPES.includes(file.type)) {
    return tr('Please choose a JPG, PNG, WEBP or GIF photo of your receipt.');
  }

  if (file.size > MAX_RECEIPT_BYTES) {
    return tr('That photo is too large. Please use one under 5 MB.');
  }

  if (file.size === 0) {
    return tr('That photo looks empty. Please try another one.');
  }

  return null;
}

/** Raw message as the backend sends it. */
interface ApiChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'bot';
  content: string;
  createdAt?: string;
  timestamp?: string;
  actions?: ChatAction[];
  receipt?: ChatReceipt | null;
  receiptExpenseId?: string | null;
}

interface ApiSessionWithMessages {
  session: ChatSession;
  messages: ApiChatMessage[];
}

interface ApiSendMessageResponse {
  message: ApiChatMessage;
  session: ChatSession;
}

interface ApiScanReceiptResponse {
  userMessage: ApiChatMessage;
  message: ApiChatMessage;
  session: ChatSession;
}

interface ApiSaveReceiptResponse {
  message: ApiChatMessage;
  expense: Expense;
}

@Injectable({
  providedIn: 'root',
})
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly expensesService = inject(ExpensesService);
  private readonly i18n = inject(I18nService);

  private readonly apiBaseUrl = API_BASE_URL;

  private sessionId = '';

  private readonly receiptSavedSubject = new Subject<ReceiptSavedEvent>();
  /** Emits when a receipt is saved (also from the expense form) so the chat can flip its card to "Saved". */
  readonly receiptSaved$ = this.receiptSavedSubject.asObservable();

  get activeSessionId(): string {
    return this.sessionId;
  }

  /** Loads the most recent conversation, starting one if the user has none yet. */
  async getHistory(): Promise<ChatMessage[]> {
    try {
      const sessions = await firstValueFrom(this.http.get<ChatSession[]>(`${this.apiBaseUrl}/chat/sessions`));
      const latest = Array.isArray(sessions) ? sessions[0] : undefined;

      if (!latest) {
        return await this.createSession();
      }

      const { session, messages } = await firstValueFrom(
        this.http.get<ApiSessionWithMessages>(`${this.apiBaseUrl}/chat/sessions/${latest.id}`),
      );
      this.sessionId = session?.id || latest.id;
      return this.mapMessages(messages);
    } catch (error) {
      throw new Error(this.loadErrorMessage(error));
    }
  }

  /** Sends a message and returns it together with the assistant's reply. */
  async send(content: string): Promise<SendChatMessageResponse> {
    const text = content.trim();

    try {
      const sessionId = await this.ensureSession();
      const userMessage = this.localMessage(sessionId, 'user', text);

      try {
        const botMessage = await this.postMessage(sessionId, text);
        return { userMessage, botMessage };
      } catch (error) {
        // The conversation was deleted elsewhere (another device): start a fresh one and try once more.
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.sessionId = '';
          const freshId = await this.ensureSession();
          const botMessage = await this.postMessage(freshId, text);
          return { userMessage: { ...userMessage, sessionId: freshId }, botMessage };
        }
        throw error;
      }
    } catch (error) {
      if (isTransientNetworkError(error) && !(error instanceof Error && error.name === 'TimeoutError')) {
        throw new Error(inAppLanguage(TRANSIENT_NETWORK_MESSAGE));
      }
      throw new Error(this.i18n.t("Jangora couldn't reply just now. Please try again."));
    }
  }

  /** "Clear chat": deletes the current conversation and returns the messages of a fresh one. */
  async clearHistory(): Promise<ChatMessage[]> {
    try {
      if (this.sessionId) {
        try {
          await firstValueFrom(this.http.delete(`${this.apiBaseUrl}/chat/sessions/${this.sessionId}`));
        } catch (error) {
          // Already gone is fine; anything else means nothing was cleared.
          if (!(error instanceof HttpErrorResponse && error.status === 404)) {
            throw error;
          }
        }
        this.sessionId = '';
      }

      return await this.createSession();
    } catch (error) {
      if (isTransientNetworkError(error)) {
        throw new Error(inAppLanguage(TRANSIENT_NETWORK_MESSAGE));
      }
      throw new Error(this.i18n.t('We could not clear your conversation. Please try again.'));
    }
  }

  /** Uploads a receipt photo; returns the user's message and the assistant's reply (with a draft when readable). */
  async scanReceipt(file: Blob, fileName = 'receipt'): Promise<SendChatMessageResponse> {
    const invalidReason = validateReceiptFile(file);
    if (invalidReason) {
      throw new Error(this.i18n.t(invalidReason));
    }

    try {
      const sessionId = await this.ensureSession();
      const formData = new FormData();
      formData.append('image', file, fileName);

      const { userMessage, message } = await firstValueFrom(
        this.http
          .post<ApiScanReceiptResponse>(`${this.apiBaseUrl}/chat/sessions/${sessionId}/receipt`, formData)
          .pipe(timeout(RECEIPT_TIMEOUT_MS)),
      );

      return { userMessage: this.mapMessage(userMessage), botMessage: this.mapMessage(message) };
    } catch (error) {
      throw new Error(this.receiptUploadErrorMessage(error));
    }
  }

  /** Saves a receipt draft as an expense, optionally with the user's corrections. */
  async saveReceipt(sessionId: string, messageId: string, changes: ReceiptSaveChanges = {}): Promise<Expense> {
    try {
      const { message, expense } = await firstValueFrom(
        this.http.post<ApiSaveReceiptResponse>(
          `${this.apiBaseUrl}/chat/sessions/${sessionId}/messages/${messageId}/receipt/save`,
          this.pickDefinedChanges(changes),
        ),
      );

      const expenseId = message?.receiptExpenseId || expense?.id || '';
      this.expensesService.requestRefresh();
      this.receiptSavedSubject.next({ sessionId, messageId, expenseId });
      return expense;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 409) {
        // Saved already (another device, a retry): pick up the saved expense so the card can show it.
        void this.syncSavedReceipt(sessionId, messageId);
      }
      throw new Error(this.receiptSaveErrorMessage(error));
    }
  }

  /** Reloads a conversation quietly and reports the receipt as saved if it is. Never throws. */
  private async syncSavedReceipt(sessionId: string, messageId: string): Promise<void> {
    try {
      const { messages } = await firstValueFrom(
        this.http.get<ApiSessionWithMessages>(`${this.apiBaseUrl}/chat/sessions/${sessionId}`),
      );
      const saved = (messages ?? []).find((message) => message.id === messageId);
      if (saved?.receiptExpenseId) {
        this.receiptSavedSubject.next({ sessionId, messageId, expenseId: saved.receiptExpenseId });
      }
    } catch {
      // The friendly "already saved" message is shown; a failed refresh is not worth a second error.
    }
  }

  private async ensureSession(): Promise<string> {
    if (!this.sessionId) {
      await this.createSession();
    }
    return this.sessionId;
  }

  private async createSession(): Promise<ChatMessage[]> {
    const { session, messages } = await firstValueFrom(
      this.http.post<ApiSessionWithMessages>(`${this.apiBaseUrl}/chat/sessions`, {}),
    );
    this.sessionId = session.id;
    return this.mapMessages(messages);
  }

  private async postMessage(sessionId: string, content: string): Promise<ChatMessage> {
    const response = await firstValueFrom(
      this.http
        .post<ApiSendMessageResponse>(`${this.apiBaseUrl}/chat/sessions/${sessionId}/messages`, { content })
        .pipe(timeout(SEND_TIMEOUT_MS)),
    );
    return this.mapMessage(response.message);
  }

  private mapMessages(messages: ApiChatMessage[] | null | undefined): ChatMessage[] {
    return Array.isArray(messages) ? messages.map((message) => this.mapMessage(message)) : [];
  }

  private mapMessage(message: ApiChatMessage): ChatMessage {
    return {
      id: message.id,
      sessionId: message.sessionId,
      role: message.role === 'user' ? 'user' : 'bot',
      content: message.content ?? '',
      timestamp: message.createdAt || message.timestamp || new Date().toISOString(),
      actions: message.actions,
      receipt: message.receipt ?? null,
      receiptExpenseId: message.receiptExpenseId ?? null,
    };
  }

  private localMessage(sessionId: string, role: 'user' | 'bot', content: string): ChatMessage {
    return {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sessionId,
      role,
      content,
      timestamp: new Date().toISOString(),
    };
  }

  private pickDefinedChanges(changes: ReceiptSaveChanges): ReceiptSaveChanges {
    const body: Record<string, unknown> = {};
    for (const key of ['amount', 'currency', 'category', 'date', 'note'] as const) {
      if (changes[key] !== undefined) {
        body[key] = changes[key];
      }
    }
    return body as ReceiptSaveChanges;
  }

  private loadErrorMessage(error: unknown): string {
    if (isTransientNetworkError(error)) return inAppLanguage(TRANSIENT_NETWORK_MESSAGE);
    if (error instanceof HttpErrorResponse && error.status === 401) return this.i18n.t('Your session expired. Please sign in again.');
    return this.i18n.t('We could not load your conversation.');
  }

  private receiptUploadErrorMessage(error: unknown): string {
    if (error instanceof Error && error.name === 'TimeoutError') {
      return this.i18n.t('Reading your receipt took too long. Please try again.');
    }
    if (isTransientNetworkError(error)) return inAppLanguage(TRANSIENT_NETWORK_MESSAGE);

    if (error instanceof HttpErrorResponse) {
      if (error.status === 413) return this.i18n.t('That photo is too large. Please use one under 5 MB.');
      if (error.status === 400) return this.i18n.t('We could not use that photo. Please choose a JPG, PNG, WEBP or GIF image.');
      if (error.status === 404) return this.i18n.t('This conversation was not found. Please reopen the chat and try again.');
      if (error.status === 401) return this.i18n.t('Your session expired. Please sign in again.');
    }

    return this.i18n.t('We could not read your receipt right now. Please try again.');
  }

  private receiptSaveErrorMessage(error: unknown): string {
    if (isTransientNetworkError(error)) return inAppLanguage(TRANSIENT_NETWORK_MESSAGE);

    if (error instanceof HttpErrorResponse) {
      if (error.status === 409) return this.i18n.t('This receipt is already saved as an expense.');
      if (error.status === 404) return this.i18n.t('We could not find this receipt anymore.');
      if (error.status === 400) return this.i18n.t('Some receipt details look invalid. Please check them and try again.');
      if (error.status === 401) return this.i18n.t('Your session expired. Please sign in again.');
    }

    return this.i18n.t('We could not save this expense. Please try again.');
  }
}
