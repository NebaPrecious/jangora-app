import { CommonModule, Location } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  ActionSheetController,
  AlertController,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  addOutline,
  bagHandleOutline,
  cameraOutline,
  carOutline,
  checkmarkCircleOutline,
  chevronBackOutline,
  closeOutline,
  ellipsisHorizontalOutline,
  fastFoodOutline,
  filmOutline,
  heartOutline,
  imageOutline,
  menuOutline,
  personOutline,
  receiptOutline,
  sendOutline,
  sparklesOutline,
  trashOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import {
  ChatMessage,
  ChatReceipt,
  ChatService,
  ChatSession,
  SuggestedPrompt,
  validateReceiptFile,
} from '../../core/services/chat.service';
import { categoryBackground, categoryColor, categoryIcon } from '../../shared/category-meta';
import { appLocale } from '../../core/i18n/locale';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { I18nService } from '../../core/i18n/i18n.service';

const INITIAL_HISTORY_LIMIT = 6;

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [
    TranslatePipe,
    CommonModule,
    FormsModule,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonTitle,
    IonToolbar,
    RouterLink,
  ],
  templateUrl: './chat.page.html',
  styleUrls: ['./chat.page.scss'],
})
export class ChatPage implements OnInit, OnDestroy {
  private readonly chatService = inject(ChatService);
  private readonly location = inject(Location);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);

  @ViewChild(IonContent) private ionContent?: IonContent;
  @ViewChild('composerInput') private composerInput?: ElementRef<HTMLInputElement>;
  @ViewChild('photoInput') private photoInput?: ElementRef<HTMLInputElement>;
  @ViewChild('cameraInput') private cameraInput?: ElementRef<HTMLInputElement>;

  readonly suggestedPrompts: SuggestedPrompt[] = this.chatService.suggestedPrompts;

  messages: ChatMessage[] = [];
  sessions: ChatSession[] = [];
  activeSessionId = '';
  isTyping = false;
  isReadingReceipt = false;
  /** Ids of receipt messages whose "Save expense" request is in flight. */
  savingReceiptIds = new Set<string>();
  isMenuOpen = false;
  isLoading = true;
  errorMessage = '';
  draft = '';
  historyLimit = INITIAL_HISTORY_LIMIT;

  private messagesSubscription?: Subscription;
  private typingSubscription?: Subscription;
  private readingReceiptSubscription?: Subscription;
  private sessionsSubscription?: Subscription;
  private activeSessionSubscription?: Subscription;

  constructor() {
    addIcons({
      addCircleOutline,
      addOutline,
      bagHandleOutline,
      cameraOutline,
      carOutline,
      checkmarkCircleOutline,
      chevronBackOutline,
      closeOutline,
      ellipsisHorizontalOutline,
      fastFoodOutline,
      filmOutline,
      heartOutline,
      imageOutline,
      menuOutline,
      personOutline,
      receiptOutline,
      sendOutline,
      sparklesOutline,
      trashOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    this.messagesSubscription = this.chatService.messages$.subscribe((messages) => {
      this.messages = messages;
      this.scrollToLatest();
    });

    this.typingSubscription = this.chatService.isTyping$.subscribe((isTyping) => {
      this.isTyping = isTyping;
      this.scrollToLatest();
    });

    this.readingReceiptSubscription = this.chatService.isReadingReceipt$.subscribe((isReading) => {
      this.isReadingReceipt = isReading;
    });

    this.sessionsSubscription = this.chatService.sessions$.subscribe((sessions) => {
      this.sessions = sessions;
    });

    this.activeSessionSubscription = this.chatService.activeSessionId$.subscribe((id) => {
      this.activeSessionId = id;
    });

    await this.loadInitialData();
  }

  async loadInitialData(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      await this.chatService.initialize();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load the assistant.';
    } finally {
      this.isLoading = false;
    }
  }

  ngOnDestroy(): void {
    this.messagesSubscription?.unsubscribe();
    this.typingSubscription?.unsubscribe();
    this.readingReceiptSubscription?.unsubscribe();
    this.sessionsSubscription?.unsubscribe();
    this.activeSessionSubscription?.unsubscribe();
  }

  get showSuggestions(): boolean {
    return this.messages.length <= 1 && !this.isTyping;
  }

  get visibleSessions(): ChatSession[] {
    return this.sessions.slice(0, this.historyLimit);
  }

  get hasMoreSessions(): boolean {
    return this.sessions.length > this.historyLimit;
  }

  goBack(): void {
    this.location.back();
  }

  async startNewChat(): Promise<void> {
    this.isMenuOpen = false;

    try {
      await this.chatService.startNewChat();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not start a new chat.';
    }
  }

  openMenu(): void {
    this.historyLimit = INITIAL_HISTORY_LIMIT;
    this.isMenuOpen = true;
  }

  closeMenu(): void {
    this.isMenuOpen = false;
  }

  showMoreSessions(): void {
    this.historyLimit = this.sessions.length;
  }

  async openSession(sessionId: string): Promise<void> {
    this.isMenuOpen = false;

    try {
      await this.chatService.openSession(sessionId);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load that chat.';
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    const alert = await this.alertController.create({
      header: this.i18n.t('Delete this chat?'),
      message: this.i18n.t('This cannot be undone.'),
      buttons: [
        { text: this.i18n.t('Cancel'), role: 'cancel' },
        { text: this.i18n.t('Delete'), role: 'destructive', handler: () => void this.confirmDeleteSession(sessionId) },
      ],
    });
    await alert.present();
  }

  private async confirmDeleteSession(sessionId: string): Promise<void> {
    try {
      await this.chatService.deleteSession(sessionId);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not delete this chat.';
    }
  }

  async send(): Promise<void> {
    const text = this.draft.trim();
    if (!text || this.isTyping) return;

    this.draft = '';
    await this.chatService.sendMessage(text);
    this.composerInput?.nativeElement.focus();
  }

  useSuggestion(prompt: SuggestedPrompt): void {
    void this.chatService.sendMessage(prompt.prompt);
  }

  async openAttachmentOptions(): Promise<void> {
    if (this.isTyping) return;

    const sheet = await this.actionSheetController.create({
      header: this.i18n.t('Scan a receipt'),
      buttons: [
        { text: this.i18n.t('Take a photo'), icon: 'camera-outline', handler: () => this.cameraInput?.nativeElement.click() },
        { text: this.i18n.t('Choose a photo'), icon: 'image-outline', handler: () => this.photoInput?.nativeElement.click() },
        { text: this.i18n.t('Cancel'), role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  async onReceiptChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file) return;

    const invalidReason = validateReceiptFile(file);
    if (invalidReason) {
      await this.showToast(this.i18n.t(invalidReason));
      return;
    }

    try {
      await this.chatService.scanReceipt(file);
    } catch (error) {
      await this.showToast(
        this.i18n.t(error instanceof Error ? error.message : 'We could not read your receipt right now. Please try again.'),
      );
    }
  }

  isSavingReceipt(messageId: string): boolean {
    return this.savingReceiptIds.has(messageId);
  }

  async saveReceipt(message: ChatMessage): Promise<void> {
    if (!message.receipt || message.receiptExpenseId || this.isSavingReceipt(message.id)) return;

    this.savingReceiptIds.add(message.id);

    try {
      await this.chatService.saveReceipt(message.sessionId, message.id);
    } catch (error) {
      await this.showToast(
        this.i18n.t(error instanceof Error ? error.message : 'We could not save this expense. Please try again.'),
      );
    } finally {
      this.savingReceiptIds.delete(message.id);
    }
  }

  editReceipt(message: ChatMessage): void {
    const receipt = message.receipt;
    if (!receipt || message.receiptExpenseId || this.isSavingReceipt(message.id)) return;

    const queryParams: Record<string, string> = {
      amount: receipt.amount,
      currency: receipt.currency,
      category: receipt.category,
      date: receipt.date,
      receiptSessionId: message.sessionId,
      receiptMessageId: message.id,
    };

    if (receipt.note) {
      queryParams['note'] = receipt.note;
    }

    void this.router.navigate(['/expenses/add'], { queryParams });
  }

  formatMoney(amount: string | number, currency: string): string {
    return `${currency} ${Number(amount || 0).toLocaleString(appLocale())}`;
  }

  /** Formats a receipt's YYYY-MM-DD date as that calendar day in the user's own time zone. */
  formatReceiptDate(date: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
    if (!match) return date || 'Not available';

    const localDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return new Intl.DateTimeFormat(appLocale(), { month: 'short', day: 'numeric', year: 'numeric' }).format(localDate);
  }

  receiptIcon(receipt: ChatReceipt): string {
    return categoryIcon(receipt.category);
  }

  receiptColor(receipt: ChatReceipt): string {
    return categoryColor(receipt.category);
  }

  receiptBackground(receipt: ChatReceipt): string {
    return categoryBackground(receipt.category);
  }

  formatTime(timestamp: string): string {
    return new Intl.DateTimeFormat(appLocale(), { hour: 'numeric', minute: '2-digit' }).format(new Date(timestamp));
  }

  formatSessionDate(timestamp: string): string {
    return new Intl.DateTimeFormat(appLocale(), {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2600,
      position: 'top',
      color: 'danger',
    });
    await toast.present();
  }

  private scrollToLatest(): void {
    setTimeout(() => {
      void this.ionContent?.scrollToBottom(200);
    }, 60);
  }
}
