import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';

import { ChatMessage, ChatReceipt, ChatService, ChatSession, validateReceiptFile } from './chat.service';

describe('ChatService', () => {
  let service: ChatService;
  let httpMock: HttpTestingController;

  const greeting: ChatMessage = {
    id: 'greeting-id',
    sessionId: 'session-1',
    role: 'bot',
    content: 'Hi there.',
    createdAt: '2026-07-22T08:00:00.000Z',
  };

  const session: ChatSession = {
    id: 'session-1',
    userId: 'user-id',
    title: 'New chat',
    createdAt: '2026-07-22T08:00:00.000Z',
    updatedAt: '2026-07-22T08:00:00.000Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(ChatService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  /** Flushes the two requests `initialize()` always makes when a session already exists. */
  function completeInitialize(): void {
    httpMock.expectOne('http://localhost:3000/chat/sessions').flush([session]);
    tick();
    httpMock.expectOne('http://localhost:3000/chat/sessions/session-1').flush({ session, messages: [greeting] });
    tick();
  }

  it('loads existing sessions and opens the most recent one', fakeAsync(() => {
    let sessions: ChatSession[] = [];
    let messages: ChatMessage[] = [];
    service.sessions$.subscribe((value) => (sessions = value));
    service.messages$.subscribe((value) => (messages = value));

    service.initialize();
    completeInitialize();

    expect(sessions).toEqual([session]);
    expect(messages).toEqual([greeting]);
    expect(service.activeSessionId).toBe('session-1');
  }));

  it('starts a brand new chat when the user has no sessions yet', fakeAsync(() => {
    let messages: ChatMessage[] = [];
    service.messages$.subscribe((value) => (messages = value));

    service.initialize();
    httpMock.expectOne('http://localhost:3000/chat/sessions').flush([]);
    tick();

    const createRequest = httpMock.expectOne('http://localhost:3000/chat/sessions');
    expect(createRequest.request.method).toBe('POST');
    createRequest.flush({ session, messages: [greeting] });
    tick();

    expect(messages).toEqual([greeting]);
    expect(service.activeSessionId).toBe('session-1');
  }));

  it('only initializes once, reusing already-loaded state on later calls', fakeAsync(() => {
    service.initialize();
    completeInitialize();

    service.initialize();
    tick();

    httpMock.expectNone('http://localhost:3000/chat/sessions');
    expect(service.activeSessionId).toBe('session-1');
  }));

  it('shows the new user message right away, then appends the real reply from the API', fakeAsync(() => {
    let messages: ChatMessage[] = [];
    let isTyping = false;
    service.messages$.subscribe((value) => (messages = value));
    service.isTyping$.subscribe((value) => (isTyping = value));

    service.initialize();
    completeInitialize();

    service.sendMessage('How much did I spend this month?');
    tick();

    expect(messages.length).toBe(2);
    expect(messages[1]).toEqual(jasmine.objectContaining({ role: 'user', content: 'How much did I spend this month?' }));
    expect(isTyping).toBeTrue();

    const request = httpMock.expectOne('http://localhost:3000/chat/sessions/session-1/messages');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ content: 'How much did I spend this month?' });

    const botMessage: ChatMessage = { ...greeting, id: 'bot-2', content: 'You spent 1500 this month.' };
    const updatedSession = { ...session, title: 'How much did I spend this month?' };
    request.flush({ message: botMessage, session: updatedSession });
    tick();

    expect(messages.length).toBe(3);
    expect(messages[2]).toEqual(botMessage);
    expect(isTyping).toBeFalse();
  }));

  it('shows a friendly local message if sending fails, without losing the conversation', fakeAsync(() => {
    let messages: ChatMessage[] = [];
    service.messages$.subscribe((value) => (messages = value));

    service.initialize();
    completeInitialize();

    service.sendMessage('Hello');
    tick();

    const request = httpMock.expectOne('http://localhost:3000/chat/sessions/session-1/messages');
    request.flush({ message: 'Server exploded' }, { status: 500, statusText: 'Server Error' });
    tick();

    expect(messages[messages.length - 1].role).toBe('bot');
    expect(messages[messages.length - 1].content).toContain('Server exploded');
  }));

  it('does not start a duplicate chat while the current one is still empty', fakeAsync(() => {
    service.initialize();
    completeInitialize();

    service.startNewChat();
    tick();

    httpMock.expectNone('http://localhost:3000/chat/sessions');
    expect(service.activeSessionId).toBe('session-1');
  }));

  it('deletes a chat and switches to another one if the active chat was removed', fakeAsync(() => {
    const secondSession: ChatSession = { ...session, id: 'session-2', title: 'Second chat' };

    service.initialize();
    httpMock.expectOne('http://localhost:3000/chat/sessions').flush([session, secondSession]);
    tick();
    httpMock.expectOne('http://localhost:3000/chat/sessions/session-1').flush({ session, messages: [greeting] });
    tick();

    service.deleteSession('session-1');
    tick();

    const deleteRequest = httpMock.expectOne('http://localhost:3000/chat/sessions/session-1');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush({ message: 'Chat session deleted successfully.' });
    tick();

    const reopenRequest = httpMock.expectOne('http://localhost:3000/chat/sessions/session-2');
    reopenRequest.flush({ session: secondSession, messages: [{ ...greeting, id: 'g2', sessionId: 'session-2' }] });
    tick();

    expect(service.activeSessionId).toBe('session-2');
    expect(service.sessions).toEqual([secondSession]);
  }));

  describe('receipts', () => {
    const receipt: ChatReceipt = {
      amount: '4500.00',
      currency: 'XAF',
      category: 'Food',
      date: '2026-12-01',
      note: 'Chez Wou',
    };

    const userMessage: ChatMessage = {
      id: 'user-receipt',
      sessionId: 'session-1',
      role: 'user',
      content: 'Sent a receipt photo',
      createdAt: '2026-12-01T09:00:00.000Z',
      receipt: null,
      receiptExpenseId: null,
    };

    const receiptMessage: ChatMessage = {
      id: 'bot-receipt',
      sessionId: 'session-1',
      role: 'bot',
      content: 'Here is what I read from your receipt.',
      createdAt: '2026-12-01T09:00:01.000Z',
      receipt,
      receiptExpenseId: null,
    };

    function photo(type = 'image/jpeg', size?: number): File {
      const file = new File(['receipt-bytes'], 'receipt.jpg', { type });
      if (size !== undefined) {
        Object.defineProperty(file, 'size', { value: size });
      }
      return file;
    }

    it('rejects unsupported or oversized files before uploading', () => {
      expect(validateReceiptFile(photo('application/pdf'))).toContain('JPG, PNG, WEBP or GIF');
      expect(validateReceiptFile(photo('image/png', 5 * 1024 * 1024 + 1))).toContain('under 5 MB');
      expect(validateReceiptFile(photo('image/webp'))).toBeNull();
    });

    it('uploads the photo as multipart "image", showing the user message and reading state until the reply arrives', fakeAsync(() => {
      let messages: ChatMessage[] = [];
      let isTyping = false;
      let isReading = false;
      service.messages$.subscribe((value) => (messages = value));
      service.isTyping$.subscribe((value) => (isTyping = value));
      service.isReadingReceipt$.subscribe((value) => (isReading = value));

      service.initialize();
      completeInitialize();

      const file = photo();
      service.scanReceipt(file);
      tick();

      expect(messages.length).toBe(2);
      expect(messages[1]).toEqual(jasmine.objectContaining({ role: 'user', content: 'Sent a receipt photo' }));
      expect(isTyping).toBeTrue();
      expect(isReading).toBeTrue();

      const request = httpMock.expectOne('http://localhost:3000/chat/sessions/session-1/receipt');
      expect(request.request.method).toBe('POST');
      expect(request.request.body instanceof FormData).toBeTrue();
      const body = request.request.body as FormData;
      expect(body.get('image') instanceof File).toBeTrue();
      const fieldNames: string[] = [];
      body.forEach((_value, key) => fieldNames.push(key));
      expect(fieldNames).toEqual(['image']);

      request.flush({ userMessage, message: receiptMessage, session: { ...session, title: 'Receipt' } });
      tick();

      expect(messages).toEqual([greeting, userMessage, receiptMessage]);
      expect(isTyping).toBeFalse();
      expect(isReading).toBeFalse();
      expect(service.sessions[0].title).toBe('Receipt');
    }));

    it('starts a chat first when none is open yet', fakeAsync(() => {
      let messages: ChatMessage[] = [];
      service.messages$.subscribe((value) => (messages = value));

      service.scanReceipt(photo());
      tick();

      const createRequest = httpMock.expectOne('http://localhost:3000/chat/sessions');
      expect(createRequest.request.method).toBe('POST');
      createRequest.flush({ session, messages: [greeting] });
      tick();

      const uploadRequest = httpMock.expectOne('http://localhost:3000/chat/sessions/session-1/receipt');
      uploadRequest.flush({ userMessage, message: receiptMessage, session });
      tick();

      expect(service.activeSessionId).toBe('session-1');
      expect(messages).toEqual([greeting, userMessage, receiptMessage]);
    }));

    it('removes the optimistic message and throws a friendly error when the upload fails', fakeAsync(() => {
      let messages: ChatMessage[] = [];
      let isTyping = true;
      let error: Error | undefined;
      service.messages$.subscribe((value) => (messages = value));
      service.isTyping$.subscribe((value) => (isTyping = value));

      service.initialize();
      completeInitialize();

      service.scanReceipt(photo()).catch((caught: Error) => (error = caught));
      tick();

      httpMock
        .expectOne('http://localhost:3000/chat/sessions/session-1/receipt')
        .flush({ message: 'PayloadTooLargeException: File too large' }, { status: 413, statusText: 'Payload Too Large' });
      tick();

      expect(messages).toEqual([greeting]);
      expect(isTyping).toBeFalse();
      expect(error?.message).toBe('That photo is too large. Please use one under 5 MB.');
    }));

    it('never surfaces raw backend errors from a failed upload', fakeAsync(() => {
      let error: Error | undefined;

      service.initialize();
      completeInitialize();

      service.scanReceipt(photo()).catch((caught: Error) => (error = caught));
      tick();

      httpMock
        .expectOne('http://localhost:3000/chat/sessions/session-1/receipt')
        .flush({ message: 'TypeError: cannot read property buffer' }, { status: 500, statusText: 'Server Error' });
      tick();

      expect(error?.message).toBe('We could not read your receipt right now. Please try again.');
    }));

    it('does not upload an invalid file', fakeAsync(() => {
      let error: Error | undefined;

      service.initialize();
      completeInitialize();

      service.scanReceipt(photo('text/plain')).catch((caught: Error) => (error = caught));
      tick();

      httpMock.expectNone('http://localhost:3000/chat/sessions/session-1/receipt');
      expect(error?.message).toContain('JPG, PNG, WEBP or GIF');
    }));

    it('saves a receipt with only the provided overrides and flips the message to saved', fakeAsync(() => {
      let messages: ChatMessage[] = [];
      let savedExpenseId = '';
      service.messages$.subscribe((value) => (messages = value));

      service.initialize();
      httpMock.expectOne('http://localhost:3000/chat/sessions').flush([session]);
      tick();
      httpMock
        .expectOne('http://localhost:3000/chat/sessions/session-1')
        .flush({ session, messages: [greeting, userMessage, receiptMessage] });
      tick();

      service
        .saveReceipt('session-1', 'bot-receipt', { amount: '5000', note: undefined })
        .then((expense) => (savedExpenseId = expense.id));
      tick();

      const request = httpMock.expectOne('http://localhost:3000/chat/sessions/session-1/messages/bot-receipt/receipt/save');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ amount: '5000' });

      request.flush({ message: { ...receiptMessage, receiptExpenseId: 'expense-1' }, expense: { id: 'expense-1' } });
      tick();

      expect(savedExpenseId).toBe('expense-1');
      expect(messages[2].receiptExpenseId).toBe('expense-1');
      expect(messages[2].receipt).toEqual(receipt);
    }));

    it('sends an empty body when saving the receipt as read', fakeAsync(() => {
      service.saveReceipt('session-1', 'bot-receipt');
      tick();

      const request = httpMock.expectOne('http://localhost:3000/chat/sessions/session-1/messages/bot-receipt/receipt/save');
      expect(request.request.body).toEqual({});
      request.flush({ message: { ...receiptMessage, receiptExpenseId: 'expense-1' }, expense: { id: 'expense-1' } });
      tick();
    }));

    it('explains a receipt that was already saved and reloads the chat to show it', fakeAsync(() => {
      let error: Error | undefined;
      let messages: ChatMessage[] = [];
      service.messages$.subscribe((value) => (messages = value));

      service.initialize();
      httpMock.expectOne('http://localhost:3000/chat/sessions').flush([session]);
      tick();
      httpMock.expectOne('http://localhost:3000/chat/sessions/session-1').flush({ session, messages: [greeting, receiptMessage] });
      tick();

      service.saveReceipt('session-1', 'bot-receipt').catch((caught: Error) => (error = caught));
      tick();

      httpMock
        .expectOne('http://localhost:3000/chat/sessions/session-1/messages/bot-receipt/receipt/save')
        .flush({ message: 'This receipt has already been saved.' }, { status: 409, statusText: 'Conflict' });
      tick();

      expect(error?.message).toBe('This receipt is already saved as an expense.');

      httpMock
        .expectOne('http://localhost:3000/chat/sessions/session-1')
        .flush({ session, messages: [greeting, { ...receiptMessage, receiptExpenseId: 'expense-9' }] });
      tick();

      expect(messages[1].receiptExpenseId).toBe('expense-9');
    }));
  });
});
