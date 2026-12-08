import { CommonModule, Location } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addCircleOutline,
  addOutline,
  cameraOutline,
  chevronBackOutline,
  closeOutline,
  documentOutline,
  menuOutline,
  personOutline,
  sendOutline,
  sparklesOutline,
  trashOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';

import { ChatMessage, ChatService, ChatSession, SuggestedPrompt } from '../../core/services/chat.service';

const INITIAL_HISTORY_LIMIT = 6;

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonButtons,
    IonContent,
    IonHeader,
    IonIcon,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
  templateUrl: './chat.page.html',
  styleUrls: ['./chat.page.scss'],
})
export class ChatPage implements OnInit, OnDestroy {
  private readonly chatService = inject(ChatService);
  private readonly location = inject(Location);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly alertController = inject(AlertController);

  @ViewChild(IonContent) private ionContent?: IonContent;
  @ViewChild('composerInput') private composerInput?: ElementRef<HTMLInputElement>;
  @ViewChild('fileInput') private fileInput?: ElementRef<HTMLInputElement>;
  @ViewChild('cameraInput') private cameraInput?: ElementRef<HTMLInputElement>;

  readonly suggestedPrompts: SuggestedPrompt[] = this.chatService.suggestedPrompts;

  messages: ChatMessage[] = [];
  sessions: ChatSession[] = [];
  activeSessionId = '';
  isTyping = false;
  isMenuOpen = false;
  isLoading = true;
  errorMessage = '';
  draft = '';
  historyLimit = INITIAL_HISTORY_LIMIT;

  private messagesSubscription?: Subscription;
  private typingSubscription?: Subscription;
  private sessionsSubscription?: Subscription;
  private activeSessionSubscription?: Subscription;

  constructor() {
    addIcons({
      addCircleOutline,
      addOutline,
      cameraOutline,
      chevronBackOutline,
      closeOutline,
      documentOutline,
      menuOutline,
      personOutline,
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
      header: 'Delete this chat?',
      message: 'This cannot be undone.',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { text: 'Delete', role: 'destructive', handler: () => void this.confirmDeleteSession(sessionId) },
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
    const sheet = await this.actionSheetController.create({
      header: 'Add to your message',
      buttons: [
        { text: 'Add a file', icon: 'document-outline', handler: () => this.fileInput?.nativeElement.click() },
        { text: 'Take a photo', icon: 'camera-outline', handler: () => this.cameraInput?.nativeElement.click() },
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  onFileChosen(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (file) {
      void this.chatService.attachFile(file);
    }
  }

  formatTime(timestamp: string): string {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(timestamp));
  }

  formatSessionDate(timestamp: string): string {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  }

  private scrollToLatest(): void {
    setTimeout(() => {
      void this.ionContent?.scrollToBottom(200);
    }, 60);
  }
}
