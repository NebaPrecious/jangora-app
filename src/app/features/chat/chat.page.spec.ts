import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ActionSheetController, AlertController } from '@ionic/angular/standalone';
import { Subject } from 'rxjs';

import { I18nService, LANGUAGE_STORAGE_KEY } from '../../core/i18n/i18n.service';
import { ChatMessage, ChatService, ReceiptSavedEvent } from '../../core/services/chat.service';
import { previewServiceProviders } from '../../testing/test-doubles';
import { ChatPage } from './chat.page';

const greeting: ChatMessage = {
  id: 'greeting',
  sessionId: 'session-1',
  role: 'bot',
  content: 'Hi, I am your Jangora AI assistant.',
  timestamp: '2026-12-25T08:00:00.000Z',
};

const receiptMessage: ChatMessage = {
  id: 'receipt-msg',
  sessionId: 'session-1',
  role: 'bot',
  content: 'I read your receipt.',
  timestamp: '2026-12-25T08:01:00.000Z',
  receipt: { amount: '4500.00', currency: 'XAF', category: 'Food & Drinks', date: '2026-12-24', note: 'Market' },
  receiptExpenseId: null,
};

describe('ChatPage', () => {
  let component: ChatPage;
  let fixture: ComponentFixture<ChatPage>;
  let receiptSaved: Subject<ReceiptSavedEvent>;
  let chatService: jasmine.SpyObj<ChatService> & { receiptSaved$: Subject<ReceiptSavedEvent> };
  const alertController = {
    create: jasmine.createSpy('create').and.callFake(async (options: { buttons: { handler?: () => void }[] }) => {
      options.buttons[1].handler?.();
      return { present: jasmine.createSpy('present').and.resolveTo(undefined) };
    }),
  };

  async function createPage(history: ChatMessage[] | Error = [greeting]): Promise<void> {
    receiptSaved = new Subject<ReceiptSavedEvent>();
    chatService = Object.assign(
      jasmine.createSpyObj<ChatService>('ChatService', ['getHistory', 'send', 'clearHistory', 'scanReceipt', 'saveReceipt']),
      { receiptSaved$: receiptSaved },
    );
    if (history instanceof Error) {
      chatService.getHistory.and.rejectWith(history);
    } else {
      chatService.getHistory.and.resolveTo(history);
    }

    await TestBed.configureTestingModule({
      imports: [ChatPage],
      providers: [
        ...previewServiceProviders,
        provideRouter([]),
        { provide: ChatService, useValue: chatService },
        { provide: AlertController, useValue: alertController },
        { provide: ActionSheetController, useValue: { create: jasmine.createSpy('create') } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChatPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('shows the welcome card until the user has sent something', async () => {
    await createPage();

    expect(component.hasConversation).toBeFalse();
    expect(fixture.nativeElement.querySelector('.welcome')).not.toBeNull();
  });

  it('shows a friendly error and does not crash when loading fails', async () => {
    await createPage(new Error('We could not load your conversation.'));

    expect(component.errorMessage).toBe('We could not load your conversation.');
    expect(component.loading).toBeFalse();
  });

  it('never throws on missing or invalid timestamps', async () => {
    await createPage();

    expect(component.timeLabel(undefined)).toBe('');
    expect(component.timeLabel('not a date')).toBe('');
    expect(component.timeLabel('2026-12-25T08:00:00.000Z')).not.toBe('');
  });

  describe('in French', () => {
    let savedLanguage: string | null;

    beforeEach(() => {
      savedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    });

    afterEach(() => {
      TestBed.inject(I18nService).setLanguage('en');
      if (savedLanguage === null) localStorage.removeItem(LANGUAGE_STORAGE_KEY);
      else localStorage.setItem(LANGUAGE_STORAGE_KEY, savedLanguage);
    });

    it('shows suggestion chips in French and sends the French question to the AI', async () => {
      await createPage();
      TestBed.inject(I18nService).setLanguage('fr');
      fixture.detectChanges();
      chatService.send.and.resolveTo({
        userMessage: { ...greeting, id: 'u1', role: 'user', content: 'Comment épargner davantage ?' },
        botMessage: { ...greeting, id: 'b1', content: 'Voici quelques idées.' },
      });

      const chips = Array.from(fixture.nativeElement.querySelectorAll('.welcome .suggestion') as NodeListOf<HTMLElement>).map((chip) => chip.textContent?.trim());
      expect(chips).toContain('Comment épargner davantage ?');

      await component.sendSuggestion('How can I save more?');

      expect(chatService.send).toHaveBeenCalledWith('Comment épargner davantage ?');
    });

    it('translates only the app\'s own receipt line, never real message content', async () => {
      await createPage();
      TestBed.inject(I18nService).setLanguage('fr');

      expect(component.messageText({ ...greeting, role: 'user', content: 'Sent a receipt photo' })).toBe('Photo de reçu envoyée');
      expect(component.messageText({ ...greeting, role: 'bot', content: 'How can I save more?' })).toBe('How can I save more?');
    });
  });

  it('sends a message and shows the reply', async () => {
    await createPage();
    const userMessage: ChatMessage = { ...greeting, id: 'u1', role: 'user', content: 'Hello' };
    const botMessage: ChatMessage = { ...greeting, id: 'b1', content: 'Hi!' };
    chatService.send.and.resolveTo({ userMessage, botMessage });

    await component.send('Hello');

    expect(component.messages.map((message) => message.id)).toEqual(['greeting', 'u1', 'b1']);
    expect(component.sending).toBeFalse();
  });

  it('restores the draft when sending fails', async () => {
    await createPage();
    chatService.send.and.rejectWith(new Error("Jangora couldn't reply just now. Please try again."));

    await component.send('Hello');

    expect(component.draft).toBe('Hello');
    expect(component.messages.length).toBe(1);
    expect(component.errorMessage).toContain("couldn't reply");
  });

  it('clears the chat into a fresh conversation', async () => {
    await createPage([greeting, { ...greeting, id: 'u1', role: 'user', content: 'Hello' }]);
    chatService.clearHistory.and.resolveTo([{ ...greeting, id: 'greeting-2', sessionId: 'session-2' }]);

    await component.confirmClear();

    expect(component.messages.map((message) => message.id)).toEqual(['greeting-2']);
  });

  it('keeps the conversation and shows an error when clearing fails', async () => {
    await createPage([greeting, { ...greeting, id: 'u1', role: 'user', content: 'Hello' }]);
    chatService.clearHistory.and.rejectWith(new Error('We could not clear your conversation. Please try again.'));

    await component.confirmClear();

    expect(component.messages.length).toBe(2);
    expect(component.errorMessage).toContain('could not clear');
    expect(component.clearing).toBeFalse();
  });

  it('rejects an unsupported file without uploading', async () => {
    await createPage();

    await component.uploadReceipt(new Blob(['x'], { type: 'application/pdf' }), 'doc.pdf');

    expect(chatService.scanReceipt).not.toHaveBeenCalled();
    expect(component.errorMessage).toContain('JPG, PNG, WEBP or GIF');
  });

  it('uploads a receipt and shows the confirm card', async () => {
    await createPage();
    const userMessage: ChatMessage = { ...greeting, id: 'u1', role: 'user', content: 'Sent a receipt photo' };
    chatService.scanReceipt.and.resolveTo({ userMessage, botMessage: receiptMessage });

    await component.uploadReceipt(new Blob(['img'], { type: 'image/jpeg' }), 'receipt.jpg');
    fixture.detectChanges();

    expect(component.readingReceipt).toBeFalse();
    const card: HTMLElement = fixture.nativeElement.querySelector('.receipt-card');
    expect(card.textContent).toContain('Food & Drinks');
    expect(card.textContent).toContain('Save expense');
  });

  it('removes the pending message and shows friendly text when the upload fails', async () => {
    await createPage();
    chatService.scanReceipt.and.rejectWith(new Error('That photo is too large. Please use one under 5 MB.'));

    await component.uploadReceipt(new Blob(['img'], { type: 'image/jpeg' }), 'receipt.jpg');

    expect(component.messages.length).toBe(1);
    expect(component.errorMessage).toContain('under 5 MB');
  });

  it('saves a receipt and flips the card to Saved with a link to the expense', async () => {
    await createPage([greeting, { ...greeting, id: 'u1', role: 'user', content: 'Sent a receipt photo' }, receiptMessage]);
    chatService.saveReceipt.and.callFake(async (sessionId, messageId) => {
      receiptSaved.next({ sessionId, messageId, expenseId: 'expense-9' });
      return { id: 'expense-9' } as never;
    });

    await component.saveReceipt(component.messages[2]);
    fixture.detectChanges();

    expect(chatService.saveReceipt).toHaveBeenCalledWith('session-1', 'receipt-msg');
    const saved: HTMLElement = fixture.nativeElement.querySelector('.receipt-saved');
    expect(saved.textContent).toContain('Saved');
    expect(saved.querySelector('a')?.getAttribute('href')).toBe('/expenses/expense-9');
  });

  it('shows the friendly error when saving a receipt fails', async () => {
    await createPage([greeting, receiptMessage]);
    chatService.saveReceipt.and.rejectWith(new Error('This receipt is already saved as an expense.'));

    await component.saveReceipt(receiptMessage);

    expect(component.errorMessage).toBe('This receipt is already saved as an expense.');
    expect(component.isSavingReceipt(receiptMessage.id)).toBeFalse();
  });

  it('opens the expense form prefilled in receipt mode', async () => {
    await createPage([greeting, receiptMessage]);
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    component.editReceipt(receiptMessage);

    expect(navigate).toHaveBeenCalledWith(['/expenses/add'], {
      queryParams: {
        receiptSessionId: 'session-1',
        receiptMessageId: 'receipt-msg',
        amount: '4500.00',
        currency: 'XAF',
        category: 'Food & Drinks',
        date: '2026-12-24',
        note: 'Market',
      },
    });
  });
});
