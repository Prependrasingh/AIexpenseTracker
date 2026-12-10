# FinSight — AI Expense Tracker

An expense manager built with React + Vite, Express, Neon/PostgreSQL, JWT authentication and optional Google Gemini spending insights.

## Features
- Register, sign in and sign out
- Dashboard with balance, monthly income/expense, spending categories and trends
- Create, browse, edit, search and delete income/expense transactions
- Create and track category budgets
- View and add categories
- Generate and view Gemini monthly summaries, savings tips and budget alerts

## Requirements
- Node.js 20.19+ (Vite 8 needs Node 20.19+ or 22.12+)
- npm
- PostgreSQL / Neon database
- Optional Gemini API key for AI features

## Quick start

### Database and API
```sh
cd backend
cp .env.example .env
npm ci
npm run migrate
npm run dev
```
Edit `backend/.env` with your actual database URL and a strong `JWT_SECRET` before starting. For Neon, set `DATABASE_SSL=true`; for a local non-TLS PostgreSQL database, leave it false.

### Frontend
Open a second terminal:
```sh
cd frontend
cp .env.example .env
npm ci
npm run dev
```
Visit http://localhost:5173, register, and start recording expenses.

For Windows PowerShell, copy an example environment file with `Copy-Item .env.example .env` instead of `cp`.

## API overview
All routes except registration and login require `Authorization: Bearer <token>`.

| Resource | Endpoints |
| --- | --- |
| Auth | POST /api/auth/register, POST /api/auth/login, GET /api/auth/me |
| Transactions | GET/POST /api/transactions, GET/PUT/DELETE /api/transactions/:id, POST /api/transactions/analyze |
| Categories | GET/POST /api/categories, PUT/DELETE /api/categories/:id |
| Budgets | GET/POST /api/budgets, PUT/DELETE /api/budgets/:id, POST /api/budgets/analyze |
| Dashboard | GET /api/dashboard/summary, /category-breakdown, /monthly-trend |
| Insights | GET /api/insights, POST /api/insights/generate |

## Deployment
Deploy `backend` as a Node web service and `frontend` as a static Vite build. Set `VITE_API_URL` to the backend origin during frontend build. Configure `FRONTEND_ORIGIN` for the deployed frontend. Do not add `.env` files to Git. Always use HTTPS in production.

## Caveats
- AI insight generation requires `GEMINI_API_KEY` and a supported Gemini model.
- The client uses sessionStorage for JWT sessions: signing out or closing the browser session removes the token.
- The transaction listing currently requests up to 200 recent records; API-side pagination is needed for very large histories.
- `npm run migrate:reset` **deletes all tables and data**. Do not use on production.
- Removing a category deletes its related transactions and budgets because of the current schema's cascading foreign keys. Back up important data and be cautious with category deletion.
- Backend and database integration should be tested in a configured environment before production use.
