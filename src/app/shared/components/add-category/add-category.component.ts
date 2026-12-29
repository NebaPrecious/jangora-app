import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon, IonSpinner, ModalController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';

import { CUSTOM_CATEGORY_ICONS } from '../../../core/models/categories';
import { CategoriesService } from '../../../core/services/categories.service';
import { I18nService } from '../../../core/i18n/i18n.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/** Modal: name + icon for a new expense category. Dismisses with the new category name. */
@Component({
  selector: 'app-add-category',
  standalone: true,
  imports: [CommonModule, FormsModule, IonButton, IonContent, IonIcon, IonSpinner, TranslatePipe],
  template: `
    <ion-content class="add-category">
      <div class="body">
        <header>
          <h2>{{ 'New category' | t }}</h2>
          <button type="button" class="close" [attr.aria-label]="'Close' | t" (click)="close()"><ion-icon name="close-outline" aria-hidden="true"></ion-icon></button>
        </header>

        <div class="preview" aria-hidden="true">
          <span class="app-icon-tile tile-lg"><ion-icon [name]="icon"></ion-icon></span>
          <strong>{{ name.trim() || ('Category name' | t) }}</strong>
        </div>

        <label class="label" for="category-name">{{ 'Name' | t }}</label>
        <input
          id="category-name"
          class="name"
          maxlength="24"
          [placeholder]="'e.g. School fees, Church, Family support' | t"
          [(ngModel)]="name"
          (keydown.enter)="save()" />

        <p class="label">{{ 'Icon' | t }}</p>
        <div class="icons" role="radiogroup" [attr.aria-label]="'Icon' | t">
          <button
            type="button"
            role="radio"
            *ngFor="let item of icons"
            [class.selected]="icon === item"
            [attr.aria-checked]="icon === item"
            [attr.aria-label]="item.replace('-outline', '')"
            (click)="icon = item">
            <ion-icon [name]="item" aria-hidden="true"></ion-icon>
          </button>
        </div>

        <p *ngIf="error" class="app-form-error" role="alert">{{ error }}</p>

        <ion-button class="app-cta" expand="block" [disabled]="saving" (click)="save()">
          <ion-spinner *ngIf="saving" name="crescent"></ion-spinner>
          <span *ngIf="!saving">{{ 'Create category' | t }}</span>
        </ion-button>
      </div>
    </ion-content>
  `,
  styles: [
    `
      .add-category {
        --background: var(--app-glass-bg-strong);
      }
      .body {
        padding: 20px 18px calc(24px + env(safe-area-inset-bottom));
        color: var(--app-text-heading);
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      h2 {
        margin: 0;
        font-size: 22px;
        font-weight: 900;
      }
      .close {
        width: 44px;
        height: 44px;
        border: 0;
        border-radius: 14px;
        background: var(--app-surface-muted);
        color: var(--app-text-heading);
        font-size: 22px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .preview {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 16px 0;
        padding: 14px;
        border-radius: 18px;
        background: var(--app-surface-muted);
      }
      .preview strong {
        font-size: 17px;
      }
      .label {
        display: block;
        margin: 14px 0 8px;
        color: var(--app-text-caption);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .name {
        width: 100%;
        min-height: 52px;
        padding: 0 14px;
        border-radius: 14px;
        border: 1.5px solid var(--app-glass-border);
        background: var(--app-glass-bg-strong);
        color: var(--app-text-heading);
        font: inherit;
        font-size: 16px;
        outline: 0;
      }
      .name:focus {
        border-color: var(--ion-color-primary);
      }
      .icons {
        display: grid;
        grid-template-columns: repeat(8, 1fr);
        gap: 6px;
        margin-bottom: 16px;
      }
      .icons button {
        aspect-ratio: 1;
        min-height: 40px;
        border-radius: 12px;
        border: 1.5px solid transparent;
        background: var(--app-surface-muted);
        color: var(--app-text-body);
        font-size: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .icons button.selected {
        border-color: var(--ion-color-primary);
        background: rgba(var(--ion-color-primary-rgb), 0.14);
        color: var(--ion-color-secondary);
      }
    `,
  ],
})
export class AddCategoryComponent {
  private readonly modalController = inject(ModalController);
  private readonly categoriesService = inject(CategoriesService);
  private readonly i18n = inject(I18nService);

  readonly icons = CUSTOM_CATEGORY_ICONS;
  name = '';
  icon = CUSTOM_CATEGORY_ICONS[0];
  saving = false;
  error = '';

  constructor() {
    addIcons({ closeOutline });
  }

  async save(): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    this.error = '';
    try {
      const category = await this.categoriesService.create(this.name, this.icon);
      await this.modalController.dismiss(category.id, 'created');
    } catch (error) {
      this.error = error instanceof Error ? this.i18n.t(error.message) : this.i18n.t('Could not create the category.');
    } finally {
      this.saving = false;
    }
  }

  close(): void {
    void this.modalController.dismiss(null, 'cancel');
  }
}

/** Opens the "New category" sheet and returns the created name, or null. */
export async function openAddCategory(modalController: ModalController): Promise<string | null> {
  const modal = await modalController.create({
    component: AddCategoryComponent,
    breakpoints: [0, 1],
    initialBreakpoint: 1,
    handle: true,
    cssClass: 'app-sheet',
  });
  await modal.present();
  const { data, role } = await modal.onWillDismiss<string>();
  return role === 'created' ? data ?? null : null;
}
