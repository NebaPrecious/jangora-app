import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { ActionSheetController, AlertController, IonContent, IonIcon, IonSkeletonText, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowUp,
  cameraOutline,
  chatbubblesOutline,
  checkmarkCircleOutline,
  imageOutline,
  receiptOutline,
  sparkles,
  trashOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { categoryInfo } from '../../core/models/categories';
import {
  ChatAction,
  ChatMessage,
  ChatReceipt,
  ChatService,
  ReceiptSavedEvent,
  validateReceiptFile,
} from '../../core/services/chat.service';
import { DashboardTabsComponent } from '../../shared/components/dashboard-tabs/dashboard-tabs.component';

/** AI financial assistant (doc 2.7): one ongoing conversation with Jangora AI, plus receipt scanning. */
@Component({
  selector: 'app-chat',
  standalone: true,
  templateUrl: './chat.page.html',
  styleUrls: ['./chat.page.scss'],
  imports: [CommonModule, FormsModule, RouterLink, IonContent, IonIcon, IonSkeletonText, IonSpinner, DashboardTabsComponent],
})
export class ChatPage implements OnInit, OnDestroy {
  @ViewChild(IonContent) content?: IonContent;
  @ViewChild('photoInput') photoInput?: ElementRef<HTMLInputElement>;
  @ViewChild('cameraInput') cameraInput?: ElementRef<HTMLInputElement>;

  private readonly chatService = inject(ChatService);
  private readonly router = inject(Router);
  private readonly alertController = inject(AlertController);
  private readonly actionSheetController = inject(ActionSheetController);

  messages: ChatMessage[] = [];
  draft = '';
  loading = true;
  sending = false;
  /** True while a receipt photo is uploaded and read, so the typing indicator can say so. */
  readingReceipt = false;
  clearing = false;
  errorMessage = '';
  /** Ids of receipt messages whose "Save expense" request is in flight. */
  savingReceiptIds = new Set<string>();

  readonly suggestions = [
    'How much did I spend on food this month?',
    'Am I on track with my budget?',
    'How can I save more?',
    'What is compound interest?',
    'How much did I pay with MoMo?',
  ];

  private receiptSavedSubscription?: Subscription;

  constructor() {
    addIcons({ arrowUp, cameraOutline, chatbubblesOutline, checkmarkCircleOutline, imageOutline, receiptOutline, sparkles, trashOutline });
  }

  /** The conversation has started once the user sent something (the backend greeting alone does not count). */
  get hasConversation(): boolean {
    return this.messages.some((message) => message.role === 'user');
  }

  get busy(): boolean {
    return this.sending || this.clearing;
  }

  async ngOnInit(): Promise<void> {
    this.receiptSavedSubscription = this.chatService.receiptSaved$.subscribe((event) => this.markReceiptSaved(event));

    try {
      this.messages = await this.chatService.getHistory();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your conversation.';
    } finally {
      this.loading = false;
      this.scrollToBottom(0);
    }
  }

  ngOnDestroy(): void {
    this.receiptSavedSubscription?.unsubscribe();
  }

  async send(text = this.draft): Promise<void> {
    const content = text.trim();
    if (!content || this.busy) return;

    this.errorMessage = '';
    this.draft = '';
    this.sending = true;
    // Show the user's message right away.
    const pending: ChatMessage = { id: `pending-${Date.now()}`, sessionId: '', role: 'user', content, timestamp: new Date().toISOString() };
    this.messages = [...this.messages, pending];
    this.scrollToBottom();

    try {
      const { userMessage, botMessage } = await this.chatService.send(content);
      this.messages = [...this.messages.filter((item) => item !== pending), userMessage, botMessage];
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : "Jangora couldn't reply just now.";
      this.messages = this.messages.filter((item) => item !== pending);
      this.draft = content;
    } finally {
      this.sending = false;
      this.scrollToBottom();
    }
  }

  onEnter(event: Event): void {
    const keyboardEvent = event as KeyboardEvent;
    if (!keyboardEvent.shiftKey) {
      keyboardEvent.preventDefault();
      void this.send();
    }
  }

  openAction(action: ChatAction): void {
    void this.router.navigateByUrl(action.route);
  }

  async clear(): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Clear conversation?',
      message: 'This removes your chat history with Jangora.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Clear', role: 'destructive', handler: () => void this.confirmClear() },
      ],
    });
    await alert.present();
  }

  async confirmClear(): Promise<void> {
    if (this.busy) return;

    this.clearing = true;
    this.errorMessage = '';

    try {
      this.messages = await this.chatService.clearHistory();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not clear your conversation. Please try again.';
    } finally {
      this.clearing = false;
    }
  }

  /* ---------- Receipt scanning ---------- */

  async openReceiptOptions(): Promise<void> {
    if (this.busy) return;

    const sheet = await this.actionSheetController.create({
      header: 'Scan a receipt',
      buttons: [
        { text: 'Take a photo', icon: 'camera-outline', handler: () => void this.pickReceipt('camera') },
        { text: 'Choose a photo', icon: 'image-outline', handler: () => void this.pickReceipt('gallery') },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  async pickReceipt(source: 'camera' | 'gallery'): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      (source === 'camera' ? this.cameraInput : this.photoInput)?.nativeElement.click();
      return;
    }

    try {
      const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
      const photo = await Camera.getPhoto({
        resultType: CameraResultType.DataUrl,
        source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
        quality: 80,
        width: 1600,
        correctOrientation: true,
      });
      if (!photo.dataUrl) return;
      const blob = await (await fetch(photo.dataUrl)).blob();
      await this.uploadReceipt(blob, `receipt.${photo.format || 'jpeg'}`);
    } catch {
      // The user closed the camera or photo picker; nothing to do.
    }
  }

  async onReceiptChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    await this.uploadReceipt(file, file.name || 'receipt');
  }

  async uploadReceipt(file: Blob, fileName: string): Promise<void> {
    if (this.busy) return;

    const invalidReason = validateReceiptFile(file);
    if (invalidReason) {
      this.errorMessage = invalidReason;
      return;
    }

    this.errorMessage = '';
    this.sending = true;
    this.readingReceipt = true;
    const pending: ChatMessage = {
      id: `pending-${Date.now()}`,
      sessionId: '',
      role: 'user',
      content: 'Sent a receipt photo',
      timestamp: new Date().toISOString(),
    };
    this.messages = [...this.messages, pending];
    this.scrollToBottom();

    try {
      const { userMessage, botMessage } = await this.chatService.scanReceipt(file, fileName);
      this.messages = [...this.messages.filter((item) => item !== pending), userMessage, botMessage];
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not read your receipt right now. Please try again.';
      this.messages = this.messages.filter((item) => item !== pending);
    } finally {
      this.sending = false;
      this.readingReceipt = false;
      this.scrollToBottom();
    }
  }

  isSavingReceipt(messageId: string): boolean {
    return this.savingReceiptIds.has(messageId);
  }

  async saveReceipt(message: ChatMessage): Promise<void> {
    if (!message.receipt || message.receiptExpenseId || this.isSavingReceipt(message.id)) return;

    this.errorMessage = '';
    this.savingReceiptIds.add(message.id);

    try {
      await this.chatService.saveReceipt(message.sessionId, message.id);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not save this expense. Please try again.';
    } finally {
      this.savingReceiptIds.delete(message.id);
    }
  }

  /** Opens the expense form prefilled with the receipt; it saves through the receipt endpoint and comes back here. */
  editReceipt(message: ChatMessage): void {
    const receipt = message.receipt;
    if (!receipt || message.receiptExpenseId || this.isSavingReceipt(message.id)) return;

    const queryParams: Record<string, string> = {
      receiptSessionId: message.sessionId,
      receiptMessageId: message.id,
      amount: receipt.amount,
      currency: receipt.currency,
      category: receipt.category,
      date: receipt.date,
    };
    if (receipt.note) {
      queryParams['note'] = receipt.note;
    }

    void this.router.navigate(['/expenses/add'], { queryParams });
  }

  receiptIcon(receipt: ChatReceipt): string {
    return categoryInfo(receipt.category).icon;
  }

  formatMoney(amount: string | number, currency: string): string {
    return `${currency} ${Number(amount || 0).toLocaleString()}`;
  }

  /** Formats a receipt's YYYY-MM-DD as that calendar day, without time-zone shifts. */
  formatReceiptDate(date: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
    if (!match) return date || 'Not available';

    const localDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(localDate);
  }

  /** Short time for a bubble; empty when the timestamp is missing or invalid (never throws). */
  timeLabel(iso: string | null | undefined): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
  }

  trackById(_: number, message: ChatMessage): string {
    return message.id;
  }

  private markReceiptSaved(event: ReceiptSavedEvent): void {
    if (!event.expenseId) return;
    this.messages = this.messages.map((message) =>
      message.id === event.messageId ? { ...message, receiptExpenseId: event.expenseId } : message,
    );
  }

  private scrollToBottom(duration = 250): void {
    setTimeout(() => void this.content?.scrollToBottom(duration), 30);
  }
}
