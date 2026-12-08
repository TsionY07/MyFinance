# MyFinance

MyFinance is a personal finance app for managing accounts, transactions, budgets, savings goals, and reports.

## Stack

- Frontend: React and Vite
- API: Node.js and Express
- Database: PostgreSQL

## Run locally

Create a PostgreSQL database, then configure `server/.env` using `server/.env.example`.

In one terminal:

```powershell
cd server
npm install
npm run dev
```

In another terminal:

```powershell
cd client
npm install
npm run dev
```

The API runs on port 5000 and the Vite development server proxies `/api` requests to it.
