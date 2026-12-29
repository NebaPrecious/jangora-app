import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { logoApple, logoFacebook, logoGoogle } from 'ionicons/icons';

import { SocialProvider } from '../../../core/auth/auth.service';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';

/** Google / Apple / Facebook sign-in buttons shared by the login and register pages. */
@Component({
  selector: 'app-social-login',
  standalone: true,
  imports: [CommonModule, IonIcon, IonSpinner, TranslatePipe],
  templateUrl: './social-login.component.html',
  styleUrls: ['./social-login.component.scss'],
})
export class SocialLoginComponent {
  /** Provider currently signing in (shows a spinner and disables the buttons). */
  @Input() busy: SocialProvider | null = null;
  @Output() readonly selectProvider = new EventEmitter<SocialProvider>();

  constructor() {
    addIcons({ logoApple, logoFacebook, logoGoogle });
  }

  choose(provider: SocialProvider): void {
    if (!this.busy) {
      this.selectProvider.emit(provider);
    }
  }
}
