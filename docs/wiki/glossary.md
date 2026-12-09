# General glossary

- **Worker** · `worker/` — the one Cloudflare Worker; serves the app's static assets and `/api`. [→](architecture.md)
- **D1** · `DB` — Cloudflare's SQLite database `maciek-finance-rice-db`. [→](platform/database.md)
- **Access** · Cloudflare Access — the sign-in in front of the Worker; every route after health verifies its token. [→](platform/auth.md)
- **Amount** · minor units — money as an integer of grosze or cents. [→](design/components.md#rules)
