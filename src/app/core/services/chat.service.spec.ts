import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, fakeAsync, flush, tick } from '@angular/core/testing';

import { ChatMessage, ChatService, ChatSession } from './chat.service';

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

  it('attaches a file locally and explains that attachments are not read yet', fakeAsync(() => {
    let messages: ChatMessage[] = [];
    service.messages$.subscribe((value) => (messages = value));

    service.initialize();
    completeInitialize();

    const file = new File(['data'], 'receipt.png', { type: 'image/png' });
    service.attachFile(file);
    flush();

    expect(messages[1]).toEqual(jasmine.objectContaining({ role: 'user', content: '📎 receipt.png' }));
    expect(messages[2]).toEqual(jasmine.objectContaining({ role: 'bot' }));
    expect(messages[2].content.toLowerCase()).toContain('attachment');

    httpMock.expectNone('http://localhost:3000/chat/sessions/session-1/messages');
  }));
});
