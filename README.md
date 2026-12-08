# Jangora App

Personal finance app built with Ionic, Angular and Capacitor.

Author: Engr. Wankie

## What you need

- Node.js 20 or newer
- npm
- The Jangora backend (NestJS) running on `http://localhost:3000`
- Internet access (sign-in uses Firebase)

## First time

```bash
npm install
```

## Run the app

```bash
npm start
```

The app opens at `http://localhost:4200` and talks to the backend at `http://localhost:3000`.
To use another backend address, change `apiBaseUrl` in `src/environments/environment.ts`.

### Good to know

- Screens whose backend endpoints are not built yet show an error message until the backend adds them.
- Fingerprint / Face ID unlock only works on a phone.

## Other commands

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run lint` | Checks the code style |
| `npm run build` | Builds the app for release (output in `www/`) |
