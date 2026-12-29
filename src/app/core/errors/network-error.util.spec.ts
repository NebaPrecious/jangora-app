import { HttpErrorResponse } from '@angular/common/http';

import { appLanguage, setAppLocale } from '../i18n/locale';
import { TRANSIENT_NETWORK_MESSAGE, inAppLanguage, isTransientNetworkError, toFriendlyApiError, toFriendlyNetworkError } from './network-error.util';

describe('network error messages', () => {
  const initialLanguage = appLanguage();
  const conflict = new HttpErrorResponse({ status: 409, error: { message: 'You already have a goal with this name.' } });
  const offline = new HttpErrorResponse({ status: 0 });
  const expired = new HttpErrorResponse({ status: 401 });

  afterEach(() => setAppLocale(initialLanguage));

  describe('in English', () => {
    beforeEach(() => setAppLocale('en'));

    it('shows the backend message for 400/404/409', () => {
      expect(toFriendlyApiError(conflict, 'We could not save this goal.').message).toBe('You already have a goal with this name.');
    });

    it('uses our own wording for network problems and expired sessions', () => {
      expect(toFriendlyApiError(offline).message).toBe(TRANSIENT_NETWORK_MESSAGE);
      expect(toFriendlyNetworkError(expired).message).toBe('Your session expired. Please sign in again.');
      expect(toFriendlyNetworkError(new Error('boom')).message).toBe('Something went wrong. Please try again.');
    });
  });

  describe('in French', () => {
    beforeEach(() => setAppLocale('fr'));

    it('replaces the English-only backend message with the translated fallback', () => {
      expect(toFriendlyApiError(conflict, 'Your session expired. Please sign in again.').message).toBe(
        'Votre session a expiré. Veuillez vous reconnecter.',
      );
      expect(toFriendlyApiError(conflict).message).toBe('Un problème est survenu. Veuillez réessayer.');
    });

    it('translates the network and session messages', () => {
      expect(toFriendlyApiError(offline).message).toBe(inAppLanguage(TRANSIENT_NETWORK_MESSAGE));
      expect(toFriendlyApiError(offline).message).not.toBe(TRANSIENT_NETWORK_MESSAGE);
      expect(toFriendlyNetworkError(expired).message).toBe('Votre session a expiré. Veuillez vous reconnecter.');
    });

    it('keeps a fallback that has no entry or is already translated', () => {
      expect(toFriendlyNetworkError(new Error('boom'), 'Déjà traduit.').message).toBe('Déjà traduit.');
    });

    it('still recognises its own translated network message as a network problem', () => {
      expect(isTransientNetworkError(new Error(inAppLanguage(TRANSIENT_NETWORK_MESSAGE)))).toBeTrue();
    });
  });
});
