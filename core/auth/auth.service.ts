import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import {
  AuthProvider,
  EmailAuthProvider,
  FacebookAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  User,
  UserCredential,
  applyActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  verifyPasswordResetCode,
} from 'firebase/auth';
import { BehaviorSubject } from 'rxjs';
import { auth } from '../firebase/firebase.config';

export type SocialProvider = 'google' | 'apple' | 'facebook';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly authStateSubject = new BehaviorSubject<User | null>(null);
  readonly authState$ = this.authStateSubject.asObservable();

  private authReadyResolver: (() => void) | null = null;
  private readonly authReadyPromise = new Promise<void>((resolve) => {
    this.authReadyResolver = resolve;
  });

  constructor() {
    const handleUser = (user: User | null) => {
      this.authStateSubject.next(user);
      if (this.authReadyResolver) {
        this.authReadyResolver();
        this.authReadyResolver = null;
      }
    };

    onAuthStateChanged(auth, handleUser);
  }

  async register(email: string, password: string) {
    return createUserWithEmailAndPassword(auth, email, password);
  }

  async login(email: string, password: string) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  async loginWithGoogle() {
    return this.loginWithProvider('google');
  }

  /**
   * Social sign-in. In the browser this uses a Firebase popup. Inside the native
   * Android/iOS app popups don't work, so the Capacitor Firebase plugin opens the
   * native sign-in sheet and we pass its credential to the Firebase JS SDK.
   */
  async loginWithProvider(provider: SocialProvider): Promise<UserCredential | { user: User }> {
    if (Capacitor.isNativePlatform()) {
      return this.loginWithNativeProvider(provider);
    }

    return signInWithPopup(auth, this.createWebProvider(provider));
  }

  async logout() {
    return signOut(auth);
  }

  async sendVerificationEmail(): Promise<void> {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('No authenticated user found.');
    }

    await sendEmailVerification(user);
  }

  async reloadUser(): Promise<User | null> {
    const user = auth.currentUser;
    if (!user) {
      return null;
    }

    await user.reload();
    this.authStateSubject.next(auth.currentUser);
    return auth.currentUser;
  }

  async checkEmailVerified(): Promise<boolean> {
    const user = await this.reloadUser();
    return user?.emailVerified ?? false;
  }

  async sendPasswordReset(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email);
  }

  /** Completes an email verification link (mode=verifyEmail). */
  async applyEmailVerificationCode(code: string): Promise<void> {
    await applyActionCode(auth, code);
  }

  /** Checks a password reset link and returns the account email it belongs to. */
  async verifyPasswordResetLink(code: string): Promise<string> {
    return verifyPasswordResetCode(auth, code);
  }

  async completePasswordReset(code: string, newPassword: string): Promise<void> {
    await confirmPasswordReset(auth, code, newPassword);
  }

  /** Re-authenticates with the current password, then sets a new one. */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const user = auth.currentUser;
    if (!user?.email) {
      throw new Error('No authenticated user found.');
    }

    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await updatePassword(user, newPassword);
  }

  /** True when the signed-in account uses email + password (not only a social provider). */
  hasPasswordProvider(): boolean {
    const user = this.getCurrentUser();
    return !!user?.providerData?.some((provider) => provider?.providerId === 'password');
  }

  async updateCurrentUserProfile(displayName: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('No authenticated user found.');
    }

    await updateProfile(user, { displayName });
    await user.getIdToken(true);
    this.authStateSubject.next(auth.currentUser);
  }

  getCurrentUser(): User | null {
    return auth.currentUser;
  }

  async getIdToken(): Promise<string | null> {
    const user = this.getCurrentUser();
    return user ? user.getIdToken() : null;
  }

  async waitForAuthReady(): Promise<User | null> {
    await this.authReadyPromise;
    return this.authStateSubject.getValue();
  }

  async isAuthenticated(): Promise<boolean> {
    return !!(await this.waitForAuthReady());
  }

  private createWebProvider(provider: SocialProvider): AuthProvider {
    switch (provider) {
      case 'apple': {
        const apple = new OAuthProvider('apple.com');
        apple.addScope('email');
        apple.addScope('name');
        return apple;
      }
      case 'facebook': {
        const facebook = new FacebookAuthProvider();
        facebook.addScope('email');
        return facebook;
      }
      default: {
        const google = new GoogleAuthProvider();
        google.setCustomParameters({ prompt: 'select_account' });
        return google;
      }
    }
  }

  private async loginWithNativeProvider(provider: SocialProvider): Promise<UserCredential> {
    // Loaded lazily so the web bundle doesn't pay for the native plugin.
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');

    switch (provider) {
      case 'apple': {
        const result = await FirebaseAuthentication.signInWithApple({ skipNativeAuth: true });
        const credential = new OAuthProvider('apple.com').credential({
          idToken: result.credential?.idToken,
          rawNonce: result.credential?.nonce,
        });
        return signInWithCredential(auth, credential);
      }
      case 'facebook': {
        const result = await FirebaseAuthentication.signInWithFacebook({ skipNativeAuth: true });
        return signInWithCredential(auth, FacebookAuthProvider.credential(result.credential?.accessToken ?? ''));
      }
      default: {
        const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
        return signInWithCredential(auth, GoogleAuthProvider.credential(result.credential?.idToken));
      }
    }
  }
}
