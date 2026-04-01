# Election Polling Frontend

A real, production-style operations UI for the Election Polling backend.

## Features

- Officer registration (`POST /api/auth/register`)
- Officer login with JWT token storage (`POST /api/auth/login`)
- Protected profile fetch (`GET /api/auth/profile`)
- Result batch submission (`POST /results/submit`)
- Authenticated logout (`GET /api/auth/logout`)

## Tech

- React 18 + Vite
- Axios for API calls
- Custom responsive UI (no template boilerplate)

## Run

```bash
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` by default.

## Backend integration

- Dev proxy is already configured in `vite.config.js` to forward:
  - `/api` -> `http://localhost:3000`
  - `/results` -> `http://localhost:3000`
- Keep backend running on port `3000`.

If your backend uses another URL, create a `.env` file:

```env
VITE_API_BASE_URL=http://localhost:3000
```

