import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../api/api.config';
import { TRANSIENT_NETWORK_MESSAGE } from '../errors/network-error.util';
import { ChatService, MAX_RECEIPT_BYTES, ReceiptSavedEvent, validateReceiptFile } from './chat.service';
import { ExpensesService } from './expenses.service';

const tick = () => new Promise((resolve) => setTimeout(resolve));

const session = (id = 'session-1') => ({ id, title: 'New chat', createdAt: '2026-12-25T08:00:00.000Z', updatedAt: '2026-12-25T08:00:00.000Z' });
const apiMessage = (overrides: Record<string, unknown> = {}) => ({
  id: 'message-1',
  sessionId: 'session-1',
  role: 'bot',
  content: 'Hi there',
  createdAt: '2026-12-25T08:00:00.000Z',
  receipt: null,
  receiptExpenseId: null,
  ...overrides,
});

describe('ChatService', () => {
  let service: ChatService;
  let httpMock: HttpTestingController;
  const expensesService = { requestRefresh: jasmine.createSpy('requestRefresh') };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ExpensesService, useValue: expensesService }],
    });

    service = TestBed.inject(ChatService);
    httpMock = TestBed.inject(HttpTestingController);
    expensesService.requestRefresh.calls.reset();
  });

  afterEach(() => {
    httpMock.verify();
  });

  /** Loads the conversation of an existing session so later calls have a session id. */
  async function openExistingSession(): Promise<void> {
    const promise = service.getHistory();
    httpMock.expectOne(`${API_BASE_URL}/chat/sessions`).flush([session()]);
    await tick();
    httpMock.expectOne(`${API_BASE_URL}/chat/sessions/session-1`).flush({ session: session(), messages: [apiMessage()] });
    await promise;
  }

  it('opens the most recent session and maps createdAt to timestamp', async () => {
    const promise = service.getHistory();
    httpMock.expectOne(`${API_BASE_URL}/chat/sessions`).flush([session('latest'), session('older')]);
    await tick();
    httpMock
      .expectOne(`${API_BASE_URL}/chat/sessions/latest`)
      .flush({ session: session('latest'), messages: [apiMessage({ sessionId: 'latest' })] });

    const messages = await promise;

    expect(service.activeSessionId).toBe('latest');
    expect(messages[0].timestamp).toBe('2026-12-25T08:00:00.000Z');
    expect(messages[0].role).toBe('bot');
  });

  it('creates a session when the user has none', async () => {
    const promise = service.getHistory();
    httpMock.expectOne(`${API_BASE_URL}/chat/sessions`).flush([]);
    await tick();
    const create = httpMock.expectOne(`${API_BASE_URL}/chat/sessions`);
    expect(create.request.method).toBe('POST');
    create.flush({ session: session('fresh'), messages: [apiMessage({ sessionId: 'fresh' })] });

    const messages = await promise;

    expect(service.activeSessionId).toBe('fresh');
    expect(messages.length).toBe(1);
  });

  it('shows a friendly message when the conversation cannot load', async () => {
    const promise = service.getHistory();
    httpMock.expectOne(`${API_BASE_URL}/chat/sessions`).flush({ message: 'internal stack' }, { status: 500, statusText: 'Error' });

    await expectAsync(promise).toBeRejectedWithError('We could not load your conversation.');
  });

  it('sends a message to the session and returns both messages', async () => {
    await openExistingSession();

    const promise = service.send('  How much did I spend?  ');
    await tick();
    const request = httpMock.expectOne(`${API_BASE_URL}/chat/sessions/session-1/messages`);
    expect(request.request.body).toEqual({ content: 'How much did I spend?' });
    request.flush({ message: apiMessage({ id: 'reply', content: 'You spent 5000 XAF.' }), session: session() });

    const { userMessage, botMessage } = await promise;

    expect(userMessage.role).toBe('user');
    expect(userMessage.content).toBe('How much did I spend?');
    expect(botMessage.id).toBe('reply');
    expect(botMessage.timestamp).toBeTruthy();
  });

  it('starts a fresh session and retries once when the session is gone', async () => {
    await openExistingSession();

    const promise = service.send('Hello');
    await tick();
    httpMock.expectOne(`${API_BASE_URL}/chat/sessions/session-1/messages`).flush({}, { status: 404, statusText: 'Not Found' });
    await tick();
    httpMock.expectOne(`${API_BASE_URL}/chat/sessions`).flush({ session: session('session-2'), messages: [] });
    await tick();
    httpMock
      .expectOne(`${API_BASE_URL}/chat/sessions/session-2/messages`)
      .flush({ message: apiMessage({ id: 'reply', sessionId: 'session-2' }), session: session('session-2') });

    const { botMessage } = await promise;
    expect(botMessage.sessionId).toBe('session-2');
    expect(service.activeSessionId).toBe('session-2');
  });

  it('never shows raw backend text when sending fails', async () => {
    await openExistingSession();

    const promise = service.send('Hello');
    await tick();
    httpMock
      .expectOne(`${API_BASE_URL}/chat/sessions/session-1/messages`)
      .flush({ message: 'Message must be 2000 characters or fewer.' }, { status: 400, statusText: 'Bad Request' });

    await expectAsync(promise).toBeRejectedWithError("Jangora couldn't reply just now. Please try again.");
  });

  it('clears the chat by deleting the session and starting a fresh one', async () => {
    await openExistingSession();

    const promise = service.clearHistory();
    const del = httpMock.expectOne(`${API_BASE_URL}/chat/sessions/session-1`);
    expect(del.request.method).toBe('DELETE');
    del.flush({ message: 'Chat session deleted successfully.' });
    await tick();
    httpMock.expectOne(`${API_BASE_URL}/chat/sessions`).flush({ session: session('session-2'), messages: [apiMessage({ sessionId: 'session-2' })] });

    const messages = await promise;
    expect(messages.length).toBe(1);
    expect(service.activeSessionId).toBe('session-2');
  });

  it('reports a friendly error when clearing fails', async () => {
    await openExistingSession();

    const promise = service.clearHistory();
    httpMock.expectOne(`${API_BASE_URL}/chat/sessions/session-1`).flush({}, { status: 500, statusText: 'Error' });

    await expectAsync(promise).toBeRejectedWithError('We could not clear your conversation. Please try again.');
  });

  describe('receipts', () => {
    const photo = () => new Blob(['img'], { type: 'image/jpeg' });

    it('validates file type and size before uploading', () => {
      expect(validateReceiptFile(new Blob(['x'], { type: 'application/pdf' }))).toContain('JPG, PNG, WEBP or GIF');
      expect(validateReceiptFile({ type: 'image/png', size: MAX_RECEIPT_BYTES + 1 } as Blob)).toContain('under 5 MB');
      expect(validateReceiptFile(new Blob([], { type: 'image/png' }))).toContain('empty');
      expect(validateReceiptFile(photo())).toBeNull();
    });

    it('uploads the photo as multipart field "image"', async () => {
      await openExistingSession();

      const promise = service.scanReceipt(photo(), 'receipt.jpg');
      await tick();
      const request = httpMock.expectOne(`${API_BASE_URL}/chat/sessions/session-1/receipt`);
      expect(request.request.body instanceof FormData).toBeTrue();
      expect((request.request.body as FormData).has('image')).toBeTrue();
      request.flush({
        userMessage: apiMessage({ id: 'u', role: 'user', content: 'Sent a receipt photo' }),
        message: apiMessage({
          id: 'b',
          receipt: { amount: '4500.00', currency: 'XAF', category: 'Food & Drinks', date: '2026-12-24', note: 'Market' },
        }),
        session: session(),
      });

      const { userMessage, botMessage } = await promise;
      expect(userMessage.role).toBe('user');
      expect(botMessage.receipt?.amount).toBe('4500.00');
    });

    for (const [status, text] of [
      [413, 'That photo is too large. Please use one under 5 MB.'],
      [400, 'We could not use that photo. Please choose a JPG, PNG, WEBP or GIF image.'],
      [500, 'We could not read your receipt right now. Please try again.'],
    ] as const) {
      it(`maps upload status ${status} to friendly text`, async () => {
        await openExistingSession();

        const promise = service.scanReceipt(photo());
        await tick();
        httpMock
          .expectOne(`${API_BASE_URL}/chat/sessions/session-1/receipt`)
          .flush({ message: 'raw' }, { status, statusText: 'Error' });

        await expectAsync(promise).toBeRejectedWithError(text);
      });
    }

    it('maps network failures to the connection message', async () => {
      await openExistingSession();

      const promise = service.scanReceipt(photo());
      await tick();
      httpMock.expectOne(`${API_BASE_URL}/chat/sessions/session-1/receipt`).error(new ProgressEvent('error'), { status: 0 });

      await expectAsync(promise).toBeRejectedWithError(TRANSIENT_NETWORK_MESSAGE);
    });

    it('saves a receipt with only the given overrides and announces it', async () => {
      const events: ReceiptSavedEvent[] = [];
      service.receiptSaved$.subscribe((event) => events.push(event));

      const promise = service.saveReceipt('session-1', 'b', { amount: '5000', note: undefined });
      const request = httpMock.expectOne(`${API_BASE_URL}/chat/sessions/session-1/messages/b/receipt/save`);
      expect(request.request.body).toEqual({ amount: '5000' });
      request.flush({ message: apiMessage({ id: 'b', receiptExpenseId: 'expense-9' }), expense: { id: 'expense-9' } });

      await promise;
      expect(events).toEqual([{ sessionId: 'session-1', messageId: 'b', expenseId: 'expense-9' }]);
      expect(expensesService.requestRefresh).toHaveBeenCalled();
    });

    it('maps 409 to "already saved" and picks up the saved expense', async () => {
      const events: ReceiptSavedEvent[] = [];
      service.receiptSaved$.subscribe((event) => events.push(event));

      const promise = service.saveReceipt('session-1', 'b');
      httpMock
        .expectOne(`${API_BASE_URL}/chat/sessions/session-1/messages/b/receipt/save`)
        .flush({}, { status: 409, statusText: 'Conflict' });

      await expectAsync(promise).toBeRejectedWithError('This receipt is already saved as an expense.');
      httpMock
        .expectOne(`${API_BASE_URL}/chat/sessions/session-1`)
        .flush({ session: session(), messages: [apiMessage({ id: 'b', receiptExpenseId: 'expense-1' })] });
      await tick();

      expect(events[0]?.expenseId).toBe('expense-1');
    });

    it('maps 404 on save to friendly text', async () => {
      const promise = service.saveReceipt('session-1', 'b');
      httpMock
        .expectOne(`${API_BASE_URL}/chat/sessions/session-1/messages/b/receipt/save`)
        .flush({}, { status: 404, statusText: 'Not Found' });

      await expectAsync(promise).toBeRejectedWithError('We could not find this receipt anymore.');
    });
  });
});
