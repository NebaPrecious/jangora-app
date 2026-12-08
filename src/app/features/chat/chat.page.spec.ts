import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AlertController } from '@ionic/angular/standalone';
import { BehaviorSubject } from 'rxjs';

import { ChatMessage, ChatService, ChatSession } from '../../core/services/chat.service';
import { ChatPage } from './chat.page';

describe('ChatPage', () => {
  let component: ChatPage;
  let fixture: ComponentFixture<ChatPage>;

  const greeting: ChatMessage = {
    id: 'greeting',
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

  const messagesSubject = new BehaviorSubject<ChatMessage[]>([greeting]);
  const sessionsSubject = new BehaviorSubject<ChatSession[]>([session]);
  const activeSessionIdSubject = new BehaviorSubject<string>('session-1');
  const isTypingSubject = new BehaviorSubject<boolean>(false);

  const chatService = {
    suggestedPrompts: [{ label: 'Ways to save more', prompt: 'How can I save more money?' }],
    messages$: messagesSubject.asObservable(),
    sessions$: sessionsSubject.asObservable(),
    activeSessionId$: activeSessionIdSubject.asObservable(),
    isTyping$: isTypingSubject.asObservable(),
    initialize: jasmine.createSpy('initialize').and.resolveTo(undefined),
    sendMessage: jasmine.createSpy('sendMessage').and.resolveTo(undefined),
    attachFile: jasmine.createSpy('attachFile').and.resolveTo(undefined),
    startNewChat: jasmine.createSpy('startNewChat').and.resolveTo(undefined),
    openSession: jasmine.createSpy('openSession').and.resolveTo(undefined),
    deleteSession: jasmine.createSpy('deleteSession').and.resolveTo(undefined),
  };
  const location = { back: jasmine.createSpy('back') };
  const alertController = {
    create: jasmine.createSpy('create').and.callFake((options: { buttons: Array<{ text: string; handler?: () => void }> }) =>
      Promise.resolve({
        present: jasmine.createSpy('present').and.resolveTo(undefined),
        buttons: options.buttons,
      }),
    ),
  };

  beforeEach(async () => {
    messagesSubject.next([greeting]);
    sessionsSubject.next([session]);
    activeSessionIdSubject.next('session-1');
    isTypingSubject.next(false);
    chatService.initialize.calls.reset();
    chatService.initialize.and.resolveTo(undefined);
    chatService.sendMessage.calls.reset();
    chatService.attachFile.calls.reset();
    chatService.startNewChat.calls.reset();
    chatService.openSession.calls.reset();
    chatService.deleteSession.calls.reset();
    location.back.calls.reset();
    alertController.create.calls.reset();

    await TestBed.configureTestingModule({
      imports: [ChatPage],
      providers: [
        { provide: ChatService, useValue: chatService },
        { provide: Location, useValue: location },
        { provide: AlertController, useValue: alertController },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChatPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('initializes the assistant and shows the greeting once loaded', () => {
    expect(chatService.initialize).toHaveBeenCalled();
    expect(component.isLoading).toBeFalse();
    expect(component.errorMessage).toBe('');
    expect(component.messages).toEqual([greeting]);
  });

  it('shows an error state and allows retrying when the assistant fails to load', async () => {
    chatService.initialize.and.rejectWith(new Error('Backend unreachable.'));

    await component.loadInitialData();

    expect(component.isLoading).toBeFalse();
    expect(component.errorMessage).toBe('Backend unreachable.');

    chatService.initialize.and.resolveTo(undefined);
    await component.loadInitialData();

    expect(component.errorMessage).toBe('');
  });

  it('shows suggested prompts until the conversation has started', () => {
    expect(component.showSuggestions).toBeTrue();

    messagesSubject.next([greeting, { ...greeting, id: 'u1', role: 'user', content: 'Hi' }]);
    expect(component.showSuggestions).toBeFalse();
  });

  it('goes back to the page the assistant was opened from', () => {
    component.goBack();
    expect(location.back).toHaveBeenCalled();
  });

  it('sends the typed draft and clears the input', async () => {
    component.draft = 'How can I save more money?';

    await component.send();

    expect(chatService.sendMessage).toHaveBeenCalledWith('How can I save more money?');
    expect(component.draft).toBe('');
  });

  it('does not send an empty draft', async () => {
    component.draft = '   ';

    await component.send();

    expect(chatService.sendMessage).not.toHaveBeenCalled();
  });

  it('sends a suggestion prompt when tapped', () => {
    component.useSuggestion({ label: 'Ways to save more', prompt: 'How can I save more money?' });

    expect(chatService.sendMessage).toHaveBeenCalledWith('How can I save more money?');
  });

  it('starts a new chat and closes the side menu', async () => {
    component.isMenuOpen = true;

    await component.startNewChat();

    expect(chatService.startNewChat).toHaveBeenCalled();
    expect(component.isMenuOpen).toBeFalse();
  });

  it('surfaces an error if starting a new chat fails', async () => {
    chatService.startNewChat.and.rejectWith(new Error('Could not start a new chat.'));

    await component.startNewChat();

    expect(component.errorMessage).toBe('Could not start a new chat.');
  });

  it('opens a previous session from the menu and closes it', async () => {
    component.isMenuOpen = true;

    await component.openSession('session-2');

    expect(chatService.openSession).toHaveBeenCalledWith('session-2');
    expect(component.isMenuOpen).toBeFalse();
  });

  it('resets the history limit each time the menu is opened', () => {
    component.historyLimit = 20;

    component.openMenu();

    expect(component.isMenuOpen).toBeTrue();
    expect(component.historyLimit).toBe(6);
  });

  it('only shows the first page of chat history until Show more is tapped', () => {
    const manySessions = Array.from({ length: 9 }, (_, index) => ({
      id: `session-${index}`,
      userId: 'user-id',
      title: `Chat ${index}`,
      createdAt: '2026-07-22T08:00:00.000Z',
      updatedAt: '2026-07-22T08:00:00.000Z',
    }));
    sessionsSubject.next(manySessions);

    expect(component.visibleSessions.length).toBe(6);
    expect(component.hasMoreSessions).toBeTrue();

    component.showMoreSessions();

    expect(component.visibleSessions.length).toBe(9);
    expect(component.hasMoreSessions).toBeFalse();
  });

  it('confirms before deleting a chat and only deletes when confirmed', async () => {
    await component.deleteSession('session-1');

    expect(alertController.create).toHaveBeenCalled();
    const options = alertController.create.calls.mostRecent().args[0];
    const deleteButton = options.buttons.find((button: { text: string }) => button.text === 'Delete');

    expect(chatService.deleteSession).not.toHaveBeenCalled();
    deleteButton.handler();
    expect(chatService.deleteSession).toHaveBeenCalledWith('session-1');
  });

  it('attaches a chosen file', () => {
    const file = new File(['data'], 'receipt.png', { type: 'image/png' });
    const input = document.createElement('input');
    input.type = 'file';
    Object.defineProperty(input, 'files', { value: [file] });

    component.onFileChosen({ target: input } as unknown as Event);

    expect(chatService.attachFile).toHaveBeenCalledWith(file);
  });

  it('tracks the typing indicator from the service', () => {
    isTypingSubject.next(true);
    expect(component.isTyping).toBeTrue();

    isTypingSubject.next(false);
    expect(component.isTyping).toBeFalse();
  });
});
