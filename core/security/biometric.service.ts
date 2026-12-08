import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

export type BiometricKind = 'fingerprint' | 'face' | 'biometrics';

/**
 * Fingerprint / Face ID through @capgo/capacitor-native-biometric.
 * Only available inside the Android/iOS app on devices with biometrics enrolled.
 */
@Injectable({
  providedIn: 'root',
})
export class BiometricService {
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
      await NativeBiometric.verifyIdentity({ reason, title: 'Unlock Jangora', subtitle: reason, negativeButtonText: 'Use PIN' });
      return true;
    } catch {
      return false;
    }
  }

  label(kind: BiometricKind): string {
    return kind === 'face' ? 'Face ID' : kind === 'fingerprint' ? 'Fingerprint' : 'Biometrics';
  }
}
