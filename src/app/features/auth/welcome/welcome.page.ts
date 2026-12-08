import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavigationFocusService } from '../../../core/services/navigation-focus.service';

import {
  IonContent,
  IonButton,
  IonIcon
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline } from 'ionicons/icons';

@Component({
  selector: 'app-welcome',
  templateUrl: './welcome.page.html',
  styleUrls: ['./welcome.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonContent,
    IonButton,
    IonIcon
  ]
})
export class WelcomePage {
  isNavigating = false;

  constructor(
    private router: Router,
    private readonly navigationFocusService: NavigationFocusService,
  ) {
    addIcons({ shieldCheckmarkOutline });
  }

  async goToGoal() {
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    await this.router.navigateByUrl('/goal');
    this.isNavigating = false;
  }

  async goToLogin() {
    if (this.isNavigating) return;
    this.isNavigating = true;
    this.navigationFocusService.blurActiveElement();
    await this.router.navigateByUrl('/login');
    this.isNavigating = false;
  }

}
