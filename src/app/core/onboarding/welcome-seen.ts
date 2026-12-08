/** Set once the welcome tour has been seen, so later launches go straight to sign in. */
export const WELCOME_SEEN_KEY = 'welcomeSeen';

export function hasSeenWelcome(): boolean {
  try {
    return localStorage.getItem(WELCOME_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(WELCOME_SEEN_KEY, 'true');
  } catch {
    // Storage unavailable: the tour simply shows again next launch.
  }
}
