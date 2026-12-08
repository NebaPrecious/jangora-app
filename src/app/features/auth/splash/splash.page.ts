import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';
import { BrandLogoComponent } from '../../../shared/components/brand-logo/brand-logo.component';

@Component({
  selector: 'app-splash',
  templateUrl: './splash.page.html',
  styleUrls: ['./splash.page.scss'],
  imports: [IonContent, BrandLogoComponent],
})
export class SplashPage implements OnInit {

  constructor(
    private router: Router
  ) {}

  ngOnInit() {

    setTimeout(() => {

      this.router.navigateByUrl('/welcome');

    }, 3000);

  }
}