import { HttpErrorResponse } from '@angular/common/http';

import { appLanguage } from '../i18n/locale';
import { FR } from '../i18n/translations.fr';

/** English text (the dictionary key). Show it through `inAppLanguage()` or `| t`. */
export const TRANSIENT_NETWORK_MESSAGE = "We couldn't connect to the Jangora server. Check your internet connection and try again.";
const SESSION_EXPIRED_MESSAGE = 'Your session expired. Please sign in again.';
const DEFAULT_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Translates an English message into the app's current language, for plain functions that cannot inject
 * I18nService. A text with no French entry (or one that is already translated) is returned unchanged.
 */
export function inAppLanguage(text: string): string {
  return appLanguage() === 'fr' ? (FR[text] ?? text) : text;
}

export function isTransientNetworkError(error: unknown): boolean {
  if (error instanceof HttpErrorResponse) {
    return error.status === 0 || error.status === 503 || error.status === 504;
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return (
      ['network', 'timeout', 'timeouterror', 'timed out', 'etimedout', 'temporarily unavailable', "couldn't connect"].some((text) =>
        message.includes(text),
      ) || message === inAppLanguage(TRANSIENT_NETWORK_MESSAGE).toLowerCase()
    );
  }

  return false;
}

/**
 * Messages are translated when the error is created. Callers pass their fallback in English (it is looked up
 * in the French dictionary, so it needs an entry there) or already translated (then it is kept as it is).
 */
export function toFriendlyNetworkError(error: unknown, fallbackMessage = DEFAULT_ERROR_MESSAGE): Error {
  if (isTransientNetworkError(error)) {
    return new Error(inAppLanguage(TRANSIENT_NETWORK_MESSAGE));
  }

  if (error instanceof HttpErrorResponse && error.status === 401) {
    return new Error(inAppLanguage(SESSION_EXPIRED_MESSAGE));
  }

  return new Error(inAppLanguage(fallbackMessage));
}

/**
 * For API calls: the backend writes its 400/404/409 messages for people, but in English only, so they are shown
 * when the app is in English and replaced by the (translated) fallback otherwise. Network problems, expired
 * sessions and server crashes always get our own wording instead of technical text.
 */
export function toFriendlyApiError(error: unknown, fallbackMessage = DEFAULT_ERROR_MESSAGE): Error {
  if (isTransientNetworkError(error)) {
    return new Error(inAppLanguage(TRANSIENT_NETWORK_MESSAGE));
  }

  if (error instanceof HttpErrorResponse) {
    if (error.status === 401) {
      return new Error(inAppLanguage(SESSION_EXPIRED_MESSAGE));
    }

    const backendMessage = typeof error.error?.message === 'string' ? error.error.message.trim() : '';
    if ([400, 404, 409].includes(error.status) && backendMessage && appLanguage() === 'en') {
      return new Error(backendMessage);
    }
  }

  return new Error(inAppLanguage(fallbackMessage));
}

export async function retryTransient<T>(operation: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (!isTransientNetworkError(error) || attempt === maxRetries) {
        break;
      }

      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
    }
  }

  throw lastError;
}
