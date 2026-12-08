import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { TranslatePipe } from '../../../core/i18n/translate.pipe';
import { hasSeenWelcome } from '../../../core/onboarding/welcome-seen';

@Component({
  selector: 'app-splash',
  templateUrl: './splash.page.html',
  styleUrls: ['./splash.page.scss'],
  imports: [TranslatePipe, IonContent],
})
export class SplashPage implements OnInit {

  constructor(
    private router: Router
  ) {}

  ngOnInit() {

    setTimeout(() => {

      this.router.navigateByUrl(hasSeenWelcome() ? '/login' : '/welcome');

    }, 3000);

  }
}
