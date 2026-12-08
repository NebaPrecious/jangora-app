import { Injectable, inject } from '@angular/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { ToastController } from '@ionic/angular/standalone';

/** Toasts + haptic taps in one place, so pages give consistent feedback. */
@Injectable({
  providedIn: 'root',
})
export class FeedbackService {
  private readonly toastController = inject(ToastController);

  async success(message: string): Promise<void> {
    void this.vibrate('success');
    await this.toast(message, 'success', 'checkmark-circle-outline');
  }

  async error(message: string): Promise<void> {
    void this.vibrate('error');
    await this.toast(message, 'danger', 'alert-circle-outline');
  }

  async tap(): Promise<void> {
    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch {
      // Haptics not available (e.g. desktop browser).
    }
  }

  async vibrate(kind: 'success' | 'error' | 'celebrate'): Promise<void> {
    try {
      await Haptics.notification({ type: kind === 'error' ? NotificationType.Error : NotificationType.Success });
    } catch {
      // Haptics not available.
    }
  }

  private async toast(message: string, color: string, icon: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      color,
      icon,
      duration: 2600,
      position: 'top',
      cssClass: 'app-toast',
    });
    await toast.present();
  }
}
