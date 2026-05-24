# Global Fex Agency — Render + Cloudflare Deployment

This project is configured for **backend deployment on Render** and **frontend deployment on Cloudflare Pages**.

## Architecture

- **Backend**: Node.js + Express on Render
- **Frontend**: Static HTML + JavaScript on Cloudflare Pages
- **Payment API**: PayHero integration for STK push
- **Email**: Optional SMTP notifications

## Backend Deployment (Render)

### Prerequisites
- GitHub account with the code pushed to a repository
- Render account

### Setup steps

1. **Create a Render web service**:
   - Go to [render.com](https://render.com)
   - Click "New +" → "Web Service"
   - Select your GitHub repository
   - Render will automatically detect `render.yaml` and use it for configuration

2. **Configure Environment Variables**:
   Set these in Render dashboard under the service settings:
   - `BASE_URL` = your Render service URL (e.g., `https://global-fex-agency-backend.onrender.com`)
   - `PAYHERO_AUTH` = your PayHero Basic auth header
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL` = (optional) for email notifications

3. **Deploy**:
   - Push to GitHub: changes automatically trigger deployment on Render

### Testing the backend
- Visit `https://your-backend.onrender.com/api/health` to verify it's running

## Frontend Deployment (Cloudflare Pages)

### Prerequisites
- Cloudflare account
- Static site files ready

### Setup steps

1. **Push frontend to GitHub**:
   ```bash
   git push origin main
   ```

2. **Deploy on Cloudflare Pages**:
   - Go to [pages.cloudflare.com](https://pages.cloudflare.com)
   - Click "Create a project" → "Connect to Git"
   - Select your repository
   - Build settings:
     - **Build command**: (leave empty for static files)
     - **Build output directory**: `.`
   - **Add environment variable**:
     - Key: `BACKEND_URL`
     - Value: `https://your-backend.onrender.com`
   - Click "Deploy"

3. **Verify deployment**:
   - Visit your Cloudflare Pages URL
   - Test the payment flow (should connect to Render backend)

## Local Development

### Run backend locally
```bash
npm install
PAYHERO_AUTH="your-auth-here" npm start
```

### Run frontend + backend together
1. Start backend: `npm start` (runs on port 3000)
2. In another terminal: `npm run dev:frontend` (runs frontend locally)
3. Visit `http://localhost:8787`

## Environment Variables

See `.env.example` for all available configuration options.

### Critical for STK Push
- `PAYHERO_AUTH`: Base64 encoded PayHero credentials
- `BASE_URL`: Your Render service URL (for PayHero callbacks)

### Optional for Email
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL`: For payment confirmation emails

## Troubleshooting

### STK Push failing
- Verify `PAYHERO_AUTH` is set correctly
- Check `BASE_URL` matches your deployed URL
- Visit `/api/health` to confirm backend is running

### Email not working
- Set all SMTP variables (or leave blank to skip emails)
- Check email logs in Render dashboard

### Frontend not connecting to backend
- Verify `BACKEND_URL` is set in Cloudflare Pages environment
- Check browser console for CORS errors
- Ensure backend is running and accessible

## Files

- `server.js` — Express backend
- `sendEmail.js` — Email notification handler
- `index.html` — Frontend entry point
- `index.js` — Frontend payment logic
- `index.css` — Frontend styles
- `render.yaml` — Render deployment config
- `.env.example` — Environment variables reference
- `package.json` — Dependencies and scripts
