# Global Fex Agency - Backend

Express.js server for payment processing and order management.

## Setup

```bash
npm install
```

## Environment Variables

Copy `.env.example` to `.env` and configure:
- `BASE_URL` - Your Render service URL for PayHero callbacks
- `PAYHERO_AUTH` - PayHero authentication credentials
- `SMTP_*` - Optional email configuration

## Run

**Development**:
```bash
npm run dev
```

**Production**:
```bash
npm start
```

## API Endpoints

- `GET /api/health` - Health check
- `POST /api/stkpush` - Initiate M-Pesa payment
- `GET /api/order-status?reference=XXX` - Check payment status
- `POST /api/payhero/callback` - PayHero webhook receiver
- `POST /api/mock-confirm` - Test endpoint

## Deployment

Deploy to Render using `render.yaml` configuration. See parent directory `DEPLOY.md` for instructions.
