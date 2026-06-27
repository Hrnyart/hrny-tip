# TIP landing with Stripe Checkout

This is a small landing page for tips. The browser shows the page and amount window, while `server.js` creates a Stripe Checkout Session safely on the server.

## Setup

1. Copy `.env.example` to `.env`.
2. Put your Stripe secret key into `.env`:

```bash
STRIPE_SECRET_KEY=sk_test_...
PUBLIC_BASE_URL=http://127.0.0.1:4242
HOST=127.0.0.1
CURRENCY=eur
```

3. Start the site:

```bash
cd /Users/ilagureev/Documents/Codex/2026-06-27/z/outputs/tip-landing
node server.js
```

4. Open `http://127.0.0.1:4242`.

For a live site, set `PUBLIC_BASE_URL` to the real domain, for example `https://your-domain.com`, and use your live Stripe secret key only on the server.
