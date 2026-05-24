# Global Fex Agency — Cloudflare Pages Ready

This project is now configured for Cloudflare Pages static hosting with Cloudflare Pages Functions for the payment API.

## What was added
- `functions/api/stkpush.js` — handles STK push requests
- `functions/api/order-status.js` — returns payment status for polling
- `functions/api/payhero-callback.js` — receives PayHero webhook callbacks
- `functions/common.js` — shared helpers for KV storage and optional email sending
- `wrangler.toml` — Cloudflare config with KV namespace binding
- `package.json` updated with `wrangler` scripts for local dev and deploy

## Deployment steps
1. Install Wrangler locally:
   ```bash
   npm install
   ```
2. Set your Cloudflare account values in `wrangler.toml`:
   - `account_id`
   - `PENDING_PAYMENTS` KV namespace `id`
3. Add environment variables in Cloudflare Pages or Wrangler:
   - `BASE_URL` = your Pages URL, e.g. `https://your-site.pages.dev`
   - `PAYHERO_AUTH` = your PayHero Basic auth header
   - `SENDGRID_API_KEY` = optional for email notifications
   - `FROM_EMAIL` = sender address for notification email
4. Run locally:
   ```bash
   npm run dev
   ```
5. Deploy to Cloudflare Pages:
   ```bash
   npm run deploy
   ```

## Important notes
- `Node.js` and `sendEmail.js` are no longer required for Cloudflare deployment.
- The payment backend now uses Cloudflare KV storage, so you must create a KV namespace and bind it in `wrangler.toml`.
- If email notifications are required, configure SendGrid credentials.
