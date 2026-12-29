import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';

import { I18nService } from '../i18n/i18n.service';

export type BiometricKind = 'fingerprint' | 'face' | 'biometrics';

/**
 * Fingerprint / Face ID through @capgo/capacitor-native-biometric.
 * Only available inside the Android/iOS app on devices with biometrics enrolled.
 */
@Injectable({
  providedIn: 'root',
})
export class BiometricService {
  private readonly i18n = inject(I18nService);
  private cached: { available: boolean; kind: BiometricKind } | null = null;

  async check(): Promise<{ available: boolean; kind: BiometricKind }> {
    if (this.cached) return this.cached;
    if (!Capacitor.isNativePlatform()) {
      return (this.cached = { available: false, kind: 'biometrics' });
    }
    try {
      const { NativeBiometric, BiometryType } = await import('@capgo/capacitor-native-biometric');
      const result = await NativeBiometric.isAvailable({ useFallback: false });
      const type = result.biometryType;
      const kind: BiometricKind =
        type === BiometryType.FACE_ID || type === BiometryType.FACE_AUTHENTICATION
          ? 'face'
          : type === BiometryType.TOUCH_ID || type === BiometryType.FINGERPRINT
            ? 'fingerprint'
            : 'biometrics';
      return (this.cached = { available: result.isAvailable, kind });
    } catch {
      return (this.cached = { available: false, kind: 'biometrics' });
    }
  }

  async verify(reason: string): Promise<boolean> {
    try {
      const { NativeBiometric } = await import('@capgo/capacitor-native-biometric');
      // Callers may pass the English text; translating an already translated text leaves it as it is.
      const text = this.i18n.t(reason);
      await NativeBiometric.verifyIdentity({
        reason: text,
        title: this.i18n.t('Unlock Jangora'),
        subtitle: text,
        negativeButtonText: this.i18n.t('Use PIN'),
      });
      return true;
    } catch {
      return false;
    }
  }

  label(kind: BiometricKind): string {
    return kind === 'face' ? 'Face ID' : kind === 'fingerprint' ? this.i18n.t('Fingerprint') : this.i18n.t('Biometrics');
  }
}
