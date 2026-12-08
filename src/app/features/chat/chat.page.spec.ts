import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ActionSheetController, AlertController, ToastController } from '@ionic/angular/standalone';
import { BehaviorSubject } from 'rxjs';

import { ChatMessage, ChatReceipt, ChatService, ChatSession } from '../../core/services/chat.service';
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
  const isReadingReceiptSubject = new BehaviorSubject<boolean>(false);

  const chatService = {
    suggestedPrompts: [{ label: 'Ways to save more', prompt: 'How can I save more money?' }],
    messages$: messagesSubject.asObservable(),
    sessions$: sessionsSubject.asObservable(),
    activeSessionId$: activeSessionIdSubject.asObservable(),
    isTyping$: isTypingSubject.asObservable(),
    isReadingReceipt$: isReadingReceiptSubject.asObservable(),
    initialize: jasmine.createSpy('initialize').and.resolveTo(undefined),
    sendMessage: jasmine.createSpy('sendMessage').and.resolveTo(undefined),
    scanReceipt: jasmine.createSpy('scanReceipt').and.resolveTo(undefined),
    saveReceipt: jasmine.createSpy('saveReceipt').and.resolveTo({ id: 'expense-1' }),
    startNewChat: jasmine.createSpy('startNewChat').and.resolveTo(undefined),
    openSession: jasmine.createSpy('openSession').and.resolveTo(undefined),
    deleteSession: jasmine.createSpy('deleteSession').and.resolveTo(undefined),
  };
  const location = { back: jasmine.createSpy('back') };
  const toastController = {
    create: jasmine.createSpy('create').and.callFake(() =>
      Promise.resolve({ present: jasmine.createSpy('present').and.resolveTo(undefined) }),
    ),
  };
  const actionSheetController = {
    create: jasmine.createSpy('create').and.callFake(() =>
      Promise.resolve({ present: jasmine.createSpy('present').and.resolveTo(undefined) }),
    ),
  };
  let router: Router;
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
    isReadingReceiptSubject.next(false);
    chatService.initialize.calls.reset();
    chatService.initialize.and.resolveTo(undefined);
    chatService.sendMessage.calls.reset();
    chatService.scanReceipt.calls.reset();
    chatService.scanReceipt.and.resolveTo(undefined);
    chatService.saveReceipt.calls.reset();
    chatService.saveReceipt.and.resolveTo({ id: 'expense-1' });
    toastController.create.calls.reset();
    actionSheetController.create.calls.reset();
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
        { provide: ToastController, useValue: toastController },
        { provide: ActionSheetController, useValue: actionSheetController },
        provideRouter([]),
      ],
    }).compileComponents();

    router = TestBed.inject(Router);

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

  describe('receipt scanning', () => {
    function chooseFile(file: File): Promise<void> {
      const input = document.createElement('input');
      input.type = 'file';
      Object.defineProperty(input, 'files', { value: [file] });
      return component.onReceiptChosen({ target: input } as unknown as Event);
    }

    function lastToastMessage(): string {
      return toastController.create.calls.mostRecent().args[0].message;
    }

    it('offers to take or choose a photo', async () => {
      await component.openAttachmentOptions();

      const options = actionSheetController.create.calls.mostRecent().args[0];
      expect(options.buttons.map((button: { text: string }) => button.text)).toEqual(['Take a photo', 'Choose a photo', 'Cancel']);
    });

    it('does not open the photo options while the assistant is busy', async () => {
      isTypingSubject.next(true);

      await component.openAttachmentOptions();

      expect(actionSheetController.create).not.toHaveBeenCalled();
    });

    it('uploads a valid receipt photo', async () => {
      const file = new File(['data'], 'receipt.png', { type: 'image/png' });

      await chooseFile(file);

      expect(chatService.scanReceipt).toHaveBeenCalledWith(file);
      expect(toastController.create).not.toHaveBeenCalled();
    });

    it('shows a friendly toast instead of uploading an unsupported file', async () => {
      await chooseFile(new File(['data'], 'receipt.pdf', { type: 'application/pdf' }));

      expect(chatService.scanReceipt).not.toHaveBeenCalled();
      expect(lastToastMessage()).toContain('JPG, PNG, WEBP or GIF');
    });

    it('shows a friendly toast instead of uploading a photo over 5 MB', async () => {
      const file = new File(['data'], 'receipt.jpg', { type: 'image/jpeg' });
      Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 });

      await chooseFile(file);

      expect(chatService.scanReceipt).not.toHaveBeenCalled();
      expect(lastToastMessage()).toContain('under 5 MB');
    });

    it('shows a toast when the upload fails', async () => {
      chatService.scanReceipt.and.rejectWith(new Error('We could not read your receipt right now. Please try again.'));

      await chooseFile(new File(['data'], 'receipt.jpg', { type: 'image/jpeg' }));

      expect(lastToastMessage()).toBe('We could not read your receipt right now. Please try again.');
    });

    it('says it is reading the receipt while the upload is in progress', () => {
      messagesSubject.next([greeting, { ...greeting, id: 'u1', role: 'user', content: 'Sent a receipt photo' }]);
      isTypingSubject.next(true);
      isReadingReceiptSubject.next(true);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('.typing-label')?.textContent).toContain('Reading your receipt');
    });
  });

  describe('receipt confirm card', () => {
    const receipt: ChatReceipt = { amount: '4500.00', currency: 'XAF', category: 'Food', date: '2026-12-01', note: 'Chez Wou' };
    const userPhoto: ChatMessage = { ...greeting, id: 'u1', role: 'user', content: 'Sent a receipt photo' };
    const receiptMessage: ChatMessage = {
      ...greeting,
      id: 'bot-receipt',
      content: 'Here is what I read.',
      receipt,
      receiptExpenseId: null,
    };

    function card(): HTMLElement {
      return fixture.nativeElement.querySelector('.receipt-card');
    }

    function buttonNamed(name: string): HTMLButtonElement {
      const buttons = Array.from(card().querySelectorAll('button')) as HTMLButtonElement[];
      return buttons.find((button) => button.textContent?.trim() === name) as HTMLButtonElement;
    }

    beforeEach(() => {
      messagesSubject.next([greeting, userPhoto, receiptMessage]);
      fixture.detectChanges();
    });

    it('shows the amount, category, date and note with Save expense and Edit buttons', () => {
      const text = card().textContent || '';

      expect(text).toContain(`XAF ${(4500).toLocaleString()}`);
      expect(text).toContain('Food');
      expect(text).toContain('Chez Wou');
      expect(text).toContain(component.formatReceiptDate('2026-12-01'));
      expect((card().querySelector('.category-badge ion-icon') as HTMLElement & { name?: string }).name).toBe('fast-food-outline');
      expect(buttonNamed('Save expense')).toBeTruthy();
      expect(buttonNamed('Edit')).toBeTruthy();
    });

    it('formats the receipt date as a local calendar day', () => {
      const expected = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(
        new Date(2026, 11, 1),
      );
      expect(component.formatReceiptDate('2026-12-01')).toBe(expected);
    });

    it('saves only when Save expense is tapped, disabling the buttons while saving', async () => {
      expect(chatService.saveReceipt).not.toHaveBeenCalled();

      let resolveSave: (value: unknown) => void = () => undefined;
      chatService.saveReceipt.and.returnValue(new Promise((resolve) => (resolveSave = resolve)));

      buttonNamed('Save expense').click();
      fixture.detectChanges();

      expect(chatService.saveReceipt).toHaveBeenCalledWith('session-1', 'bot-receipt');
      expect(buttonNamed('Saving...').disabled).toBeTrue();
      expect(buttonNamed('Edit').disabled).toBeTrue();

      resolveSave({ id: 'expense-1' });
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.isSavingReceipt('bot-receipt')).toBeFalse();
    });

    it('ignores a second tap while the first save is still running', async () => {
      chatService.saveReceipt.and.returnValue(new Promise(() => undefined));

      void component.saveReceipt(receiptMessage);
      void component.saveReceipt(receiptMessage);

      expect(chatService.saveReceipt).toHaveBeenCalledTimes(1);
    });

    it('shows a friendly toast and keeps the buttons if saving fails', async () => {
      chatService.saveReceipt.and.rejectWith(new Error('We could not save this expense. Please try again.'));

      await component.saveReceipt(receiptMessage);
      fixture.detectChanges();

      expect(toastController.create.calls.mostRecent().args[0].message).toBe('We could not save this expense. Please try again.');
      expect(buttonNamed('Save expense').disabled).toBeFalse();
    });

    it('shows the saved state with a View link once the receipt is linked to an expense', () => {
      messagesSubject.next([greeting, userPhoto, { ...receiptMessage, receiptExpenseId: 'expense-1' }]);
      fixture.detectChanges();

      expect(card().textContent).toContain('Saved as an expense');
      expect(card().querySelectorAll('button').length).toBe(0);
      const link = card().querySelector('a') as HTMLAnchorElement;
      expect(link.textContent?.trim()).toBe('View');
      expect(link.getAttribute('href')).toBe('/expenses/expense-1');
    });

    it('opens the expense form prefilled from the receipt when Edit is tapped', () => {
      const navigate = spyOn(router, 'navigate').and.resolveTo(true);

      buttonNamed('Edit').click();

      expect(navigate).toHaveBeenCalledWith(['/expenses/add'], {
        queryParams: {
          amount: '4500.00',
          currency: 'XAF',
          category: 'Food',
          date: '2026-12-01',
          note: 'Chez Wou',
          receiptSessionId: 'session-1',
          receiptMessageId: 'bot-receipt',
        },
      });
      expect(chatService.saveReceipt).not.toHaveBeenCalled();
    });

    it('does not render a card for messages without a receipt', () => {
      messagesSubject.next([greeting, userPhoto, { ...receiptMessage, receipt: null }]);
      fixture.detectChanges();

      expect(card()).toBeNull();
    });
  });

  it('tracks the typing indicator from the service', () => {
    isTypingSubject.next(true);
    expect(component.isTyping).toBeTrue();

    isTypingSubject.next(false);
    expect(component.isTyping).toBeFalse();
  });
});
