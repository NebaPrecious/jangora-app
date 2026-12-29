import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { ActionSheetController } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cameraOutline, imagesOutline, trashOutline } from 'ionicons/icons';

import { inAppLanguage } from '../errors/network-error.util';
import { I18nService } from '../i18n/i18n.service';
import { ApiAuthService } from './api-auth.service';
import { FeedbackService } from './feedback.service';
import { UserStateService } from './user-state.service';

const PHOTO_SIZE = 320;

/** "Add profile picture": take or pick a photo, crop it square, upload it. */
@Injectable({
  providedIn: 'root',
})
export class ProfilePhotoService {
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly apiAuthService = inject(ApiAuthService);
  private readonly userStateService = inject(UserStateService);
  private readonly feedbackService = inject(FeedbackService);
  private readonly i18n = inject(I18nService);

  constructor() {
    addIcons({ cameraOutline, imagesOutline, trashOutline });
  }

  /** Shows Take photo / Choose from gallery / Remove and applies the choice. */
  async changePhoto(): Promise<void> {
    const hasPhoto = !!this.userStateService.getUser()?.profileImageUrl;
    // The picker is opened inside the button handler: browsers only allow opening
    // a file chooser during the user's tap.
    let picked: Promise<string | null> | null = null;
    let remove = false;

    const sheet = await this.actionSheetController.create({
      header: this.i18n.t(hasPhoto ? 'Change profile picture' : 'Add profile picture'),
      buttons: [
        { text: this.i18n.t('Take photo'), icon: 'camera-outline', handler: () => void (picked = this.pick('camera')) },
        { text: this.i18n.t('Choose from gallery'), icon: 'images-outline', handler: () => void (picked = this.pick('gallery')) },
        ...(hasPhoto
          ? [{ text: this.i18n.t('Remove photo'), icon: 'trash-outline', role: 'destructive', handler: () => void (remove = true) }]
          : []),
        { text: this.i18n.t('Cancel'), role: 'cancel' },
      ],
    });
    await sheet.present();
    await sheet.onWillDismiss();

    try {
      if (remove) {
        this.userStateService.setUser(await this.apiAuthService.removeProfilePhoto());
        await this.feedbackService.success(this.i18n.t('Profile picture removed'));
        return;
      }
      if (picked) {
        const raw = await picked;
        if (!raw) return;
        const image = await cropToSquare(raw, PHOTO_SIZE);
        this.userStateService.setUser(await this.apiAuthService.uploadProfilePhoto(image));
        await this.feedbackService.success(this.i18n.t('Profile picture updated'));
      }
    } catch (error) {
      await this.feedbackService.error(error instanceof Error ? error.message : this.i18n.t('Could not update your photo.'));
    }
  }

  private async pick(source: 'camera' | 'gallery'): Promise<string | null> {
    if (Capacitor.isNativePlatform()) {
      const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
      try {
        const photo = await Camera.getPhoto({
          resultType: CameraResultType.DataUrl,
          source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
          quality: 85,
          width: 1024,
          correctOrientation: true,
        });
        return photo.dataUrl ?? null;
      } catch {
        return null; // user cancelled
      }
    }
    return pickFileInBrowser(source === 'camera');
  }
}

/** Opens the browser file picker; on phones `capture` opens the front camera. */
function pickFileInBrowser(useCamera: boolean): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (useCamera) input.setAttribute('capture', 'user');
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      if (file.size > 15 * 1024 * 1024) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    };
    input.click();
  });
}

/** Centre-crops an image to a square JPEG so avatars look the same everywhere. */
export function cropToSquare(dataUrl: string, size: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      if (!context) return reject(new Error(inAppLanguage('Could not process this image.')));
      context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    image.onerror = () => reject(new Error(inAppLanguage('That file is not a supported image.')));
    image.src = dataUrl;
  });
}
