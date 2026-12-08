import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { isBackendApiUrl } from '../api/api.config';

/** The device's time zone name (e.g. "Africa/Douala"), or null if the browser cannot tell. */
function deviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

export const firebaseAuthInterceptor: HttpInterceptorFn = (request, next) => {
  if (!isBackendApiUrl(request.url)) {
    return next(request);
  }

  const authService = inject(AuthService);
  // Lets the server work out "this month" and "today" in the user's own time zone.
  const timeZone = deviceTimeZone();

  return from(authService.waitForAuthReady()).pipe(
    switchMap((firebaseUser) => from(firebaseUser ? firebaseUser.getIdToken() : Promise.resolve(null))),
    switchMap((idToken) => {
      const setHeaders: Record<string, string> = {};

      if (timeZone) {
        setHeaders['X-Timezone'] = timeZone;
      }

      if (idToken) {
        setHeaders['Authorization'] = `Bearer ${idToken}`;
      }

      return next(Object.keys(setHeaders).length ? request.clone({ setHeaders }) : request);
    }),
  );
};
