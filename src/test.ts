// This file is required by karma.conf.js and loads recursively all the .spec and framework files

import 'zone.js/testing';
import { getTestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting
} from '@angular/platform-browser-dynamic/testing';

// First, initialize the Angular testing environment.
getTestBed().initTestEnvironment(
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting(),
);

// Every test starts in English: tests that switch the app to French must not leak into the next one
// (the language is remembered in localStorage and the number/date locale is module-level state).
import { setAppLocale } from './app/core/i18n/locale';
import { LANGUAGE_STORAGE_KEY } from './app/core/i18n/i18n.service';

beforeEach(() => {
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  setAppLocale('en');
  document.documentElement.lang = 'en';
});
