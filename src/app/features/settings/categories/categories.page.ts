import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addCircleOutline, lockClosedOutline, trashOutline } from 'ionicons/icons';

import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { CategoryInfo, isDefaultCategory } from '../../../core/models/categories';
import { CategoriesService } from '../../../core/services/categories.service';
import { FeedbackService } from '../../../core/services/feedback.service';
import { openAddCategory } from '../../../shared/components/add-category/add-category.component';

/** Manage expense categories: the 7 built-in ones plus the user's own. */
@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar, TranslatePipe],
  template: `
    <ion-header class="ion-no-border app-toolbar">
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/home"></ion-back-button></ion-buttons>
        <ion-title>{{ 'Categories' | t }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="app-page">
      <main class="app-page-container no-tabs">
        <p class="intro">{{ 'Create categories that fit your life - school fees, church, family support - and use them for expenses and budgets.' | t }}</p>

        <ion-button class="app-cta" expand="block" (click)="add()">
          <ion-icon slot="start" name="add-circle-outline" aria-hidden="true"></ion-icon>
          {{ 'Add category' | t }}
        </ion-button>

        <div class="app-section-title"><h2>{{ 'Your categories' | t }}</h2></div>
        <section class="app-card list" *ngIf="custom.length; else none">
          <div class="row" *ngFor="let item of custom">
            <span class="app-icon-tile" [style.color]="item.color" [style.background]="item.color + '22'"><ion-icon [name]="item.icon" aria-hidden="true"></ion-icon></span>
            <strong>{{ item.id }}</strong>
            <button type="button" class="delete" [attr.aria-label]="'Delete {name}' | t: { name: item.id }" (click)="remove(item)">
              <ion-icon name="trash-outline" aria-hidden="true"></ion-icon>
            </button>
          </div>
        </section>
        <ng-template #none><p class="muted">{{ "You haven't added any yet." | t }}</p></ng-template>

        <div class="app-section-title"><h2>{{ 'Built-in' | t }}</h2></div>
        <section class="app-card list">
          <div class="row" *ngFor="let item of builtIn">
            <span class="app-icon-tile"><ion-icon [name]="item.icon" aria-hidden="true"></ion-icon></span>
            <strong>{{ item.id | t }}</strong>
            <ion-icon class="lock" name="lock-closed-outline" [attr.aria-label]="'Built-in' | t"></ion-icon>
          </div>
        </section>
      </main>
    </ion-content>
  `,
  styles: [
    `
      .intro {
        margin: 4px 2px 14px;
        color: var(--app-text-body);
        line-height: 1.5;
      }
      .list {
        padding: 4px 14px;
      }
      .row {
        min-height: 60px;
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .row + .row {
        border-top: 1px solid var(--app-glass-border);
      }
      .row strong {
        flex: 1;
      }
      .delete {
        width: 44px;
        height: 44px;
        border: 0;
        border-radius: 12px;
        background: rgba(var(--ion-color-danger-rgb), 0.14);
        color: #b3372d;
        font-size: 19px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .lock {
        color: var(--app-text-muted);
      }
      .muted {
        margin: 0 2px;
        color: var(--app-text-body);
      }
    `,
  ],
})
export class CategoriesPage implements OnInit {
  private readonly categoriesService = inject(CategoriesService);
  private readonly modalController = inject(ModalController);
  private readonly alertController = inject(AlertController);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly feedbackService = inject(FeedbackService);
  private readonly i18n = inject(I18nService);

  builtIn: CategoryInfo[] = [];
  custom: CategoryInfo[] = [];

  constructor() {
    addIcons({ addCircleOutline, lockClosedOutline, trashOutline });
  }

  async ngOnInit(): Promise<void> {
    this.split(await this.categoriesService.load(true));
  }

  async add(): Promise<void> {
    const created = await openAddCategory(this.modalController);
    if (created) {
      this.split(this.categoriesService.all);
      await this.feedbackService.success(this.i18n.t('"{name}" added', { name: created }));
    }
  }

  async remove(item: CategoryInfo): Promise<void> {
    const alert = await this.alertController.create({
      header: this.i18n.t('Delete "{name}"?', { name: item.id }),
      message: this.i18n.t('Past expenses keep this name. You just won\'t see it when adding new ones.'),
      buttons: [
        { text: this.i18n.t('Cancel'), role: 'cancel' },
        { text: this.i18n.t('Delete'), role: 'destructive' },
      ],
    });
    await alert.present();
    // Work after the alert closes (inside Angular's zone) so the list updates right away.
    const { role } = await alert.onDidDismiss();
    if (role !== 'destructive') return;
    try {
      await this.categoriesService.remove(item);
      this.split(this.categoriesService.all);
      this.changeDetector.detectChanges();
      await this.feedbackService.success(this.i18n.t('"{name}" deleted', { name: item.id }));
    } catch {
      await this.feedbackService.error(this.i18n.t('Could not delete this category.'));
    }
  }

  private split(list: CategoryInfo[]): void {
    this.builtIn = list.filter((item) => isDefaultCategory(item.id));
    this.custom = list.filter((item) => !isDefaultCategory(item.id));
  }
}
