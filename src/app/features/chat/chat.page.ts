import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertController, IonContent, IonIcon, IonSkeletonText } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowUp, chatbubblesOutline, sparkles, trashOutline } from 'ionicons/icons';

import { ChatAction, ChatMessage, ChatService } from '../../core/services/chat.service';
import { DashboardTabsComponent } from '../../shared/components/dashboard-tabs/dashboard-tabs.component';

/** AI financial assistant (doc 2.7). Starts rule-based on the backend; the UI is ready for the AI version. */
@Component({
  selector: 'app-chat',
  standalone: true,
  templateUrl: './chat.page.html',
  styleUrls: ['./chat.page.scss'],
  imports: [CommonModule, FormsModule, IonContent, IonIcon, IonSkeletonText, DashboardTabsComponent],
})
export class ChatPage implements OnInit {
  @ViewChild(IonContent) content?: IonContent;

  private readonly chatService = inject(ChatService);
  private readonly router = inject(Router);
  private readonly alertController = inject(AlertController);

  messages: ChatMessage[] = [];
  draft = '';
  loading = true;
  sending = false;
  errorMessage = '';

  readonly suggestions = [
    'How much did I spend on food this month?',
    'Am I on track with my budget?',
    'How can I save more?',
    'What is compound interest?',
    'How much did I pay with MoMo?',
  ];

  constructor() {
    addIcons({ arrowUp, chatbubblesOutline, sparkles, trashOutline });
  }

  async ngOnInit(): Promise<void> {
    try {
      this.messages = await this.chatService.getHistory();
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'We could not load your conversation.';
    } finally {
      this.loading = false;
      this.scrollToBottom(0);
    }
  }

  async send(text = this.draft): Promise<void> {
    const content = text.trim();
    if (!content || this.sending) return;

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
        {
          text: 'Clear',
          role: 'destructive',
          handler: () => {
            void this.chatService.clearHistory().then(() => (this.messages = []));
          },
        },
      ],
    });
    await alert.present();
  }

  timeLabel(iso: string): string {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  }

  trackById(_: number, message: ChatMessage): string {
    return message.id;
  }

  private scrollToBottom(duration = 250): void {
    setTimeout(() => void this.content?.scrollToBottom(duration), 30);
  }
}
