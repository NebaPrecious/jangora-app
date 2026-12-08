import { Injectable } from '@angular/core';
import {
  EmailAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
} from 'firebase/auth';
import { BehaviorSubject } from 'rxjs';
import { auth } from '../firebase/firebase.config';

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
    onAuthStateChanged(auth, (user) => {
      this.authStateSubject.next(user);
      if (this.authReadyResolver) {
        this.authReadyResolver();
        this.authReadyResolver = null;
      }
    });
  }

  async register(email: string, password: string) {
    return createUserWithEmailAndPassword(auth, email, password);
  }

  async login(email: string, password: string) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  async loginWithGoogle() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return signInWithPopup(auth, provider);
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

  async updateCurrentUserProfile(displayName: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('No authenticated user found.');
    }

    await updateProfile(user, { displayName });
    await user.getIdToken(true);
    this.authStateSubject.next(auth.currentUser);
  }

  /**
   * True when the signed-in user can sign in with an email and password
   * (Google-only accounts have no password to change).
   */
  hasPasswordSignIn(): boolean {
    const user = auth.currentUser;
    return !!user?.providerData.some((provider) => provider?.providerId === EmailAuthProvider.PROVIDER_ID);
  }

  /**
   * Re-authenticates with the current password, then sets the new one.
   * Firebase errors (e.g. auth/wrong-password) are rethrown unchanged so the
   * caller can map them to a friendly message.
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const user = auth.currentUser;
    if (!user?.email) {
      throw new Error('No authenticated user found.');
    }

    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
  }

  /**
   * Re-authenticates with the current password, then asks Firebase to send a verification link to the
   * new address. The email only changes once the link is tapped. Firebase errors are rethrown unchanged.
   */
  async changeEmail(currentPassword: string, newEmail: string): Promise<void> {
    const user = auth.currentUser;
    if (!user?.email) {
      throw new Error('No authenticated user found.');
    }

    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await verifyBeforeUpdateEmail(user, newEmail.trim());
  }

  /** Gets a new ID token so it carries the account's latest email (after a verified email change). */
  async refreshIdToken(): Promise<void> {
    const user = auth.currentUser;
    if (user) {
      await user.getIdToken(true);
    }
  }

  getCurrentUser(): User | null {
    return auth.currentUser;
  }

  async getIdToken(): Promise<string | null> {
    const user = auth.currentUser;
    return user ? user.getIdToken() : null;
  }

  async waitForAuthReady(): Promise<User | null> {
    await this.authReadyPromise;
    return this.authStateSubject.getValue();
  }

  async isAuthenticated(): Promise<boolean> {
    return !!(await this.waitForAuthReady());
  }
}
