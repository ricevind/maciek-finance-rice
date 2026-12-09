---
covers:
  - worker/auth/**
  - worker/me/**
  - app/api/accessSession.ts
  - app/api/me.api.ts
---

# Sign-in

Cloudflare Access signs people in; the Worker verifies the Access token and finds or creates the user.

## Rules

- Every route after `/api/health` verifies `Cf-Access-Jwt-Assertion` (issuer and audience).
- An email owned by another account is never linked to a new identity; the request gets 409.
- A 401 or redirect from Access reloads the page once per 30 s.

## Code

- `worker/auth/access.ts`: token check and dev bypass.
- `worker/auth/current-user.ts`: identity to `userId`.
- `app/api/accessSession.ts`: `fetchThroughAccess` for the API client.
