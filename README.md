# Book2Today

**Discover. Connect. Book.**

An AI-powered appointment marketplace for customers and independent service providers, covering home services, automotive, education and pet care.

- Live application: https://book2-today.vercel.app/
- API health: https://book2today.onrender.com/api/health
- Source: https://github.com/Peace1of1/Book2Today

## Features

- Customer/provider registration, login, logout and protected dashboards.
- Public active service listings with category filters, details, prices and durations.
- Provider profiles, service management and weekly availability.
- Appointment requests, confirmation, rejection, cancellation and completion.
- AI Service Assistant recommending real active marketplace listings.
- Responsive React interface, persistent MongoDB data and role/ownership checks.

## Stack and architecture

React, Vite, React Router; Node.js 24, Express 5, Mongoose, MongoDB Atlas; Argon2, JWT, Helmet, CORS, express-rate-limit; OpenAI Responses API; Node test runner and Supertest. Vercel hosts the frontend; Render hosts the API.

```text
Browser (React) -> Express REST API -> MongoDB Atlas
                         |
                         +-> OpenAI (server-side recommendations)
```

`frontend/` contains the UI; `backend/src/` contains routes, controllers, middleware, services and models; `backend/tests/` contains automated tests.

## Local setup

Prerequisites: Node.js 24.x, npm, MongoDB Atlas connection and an OpenAI API key for AI recommendations.

```bash
git clone https://github.com/Peace1of1/Book2Today.git
cd Book2Today/backend
npm ci
cp .env.example .env
```

Configure `backend/.env` privately:

| Variable | Purpose |
|---|---|
| PORT | 5000 locally |
| NODE_ENV | development locally; production on Render |
| MONGODB_URI | MongoDB connection URI |
| JWT_SECRET | Random secret of at least 64 characters |
| JWT_EXPIRES_IN | 30m |
| CLIENT_URL | http://localhost:5173 locally; exact Vercel origin in production |
| OPENAI_API_KEY | Server-only OpenAI key |
| OPENAI_MODEL | gpt-5.4-mini (requires account access) |

Generate a secret privately with `node -e 'console.log(require("node:crypto").randomBytes(64).toString("hex"))'`. Never commit secrets or share their output.

Start backend: `npm run dev` (or `npm start`). In a second terminal:

```bash
cd Book2Today/frontend
npm ci
printf 'VITE_API_URL=/api\n' > .env.local
npm run dev
```

Open the Vite local URL (normally http://localhost:5173). The development proxy forwards `/api` to the backend on port 5000.

## Booking rules

Pending requests reserve 15-minute slots and expire after 24 hours or at appointment start, whichever comes first. Expiry is evaluated during booking operations. Providers confirm or reject requests. Customers may cancel pending requests and confirmed appointments at least 24 hours before start. Rejection, cancellation and expiry release reservations. Completion requires the appointment to have ended. MongoDB transactions and a unique provider/slot index prevent double booking. Times are stored in UTC; weekly availability uses the provider timezone.

## AI feature

Authenticated customers describe a service need. The API validates the query, retrieves up to 50 recent active listings and requests structured service IDs from OpenAI. It filters unknown/duplicate IDs, re-fetches active records and returns up to five real listings. AI does not book appointments or guarantee availability. Avoid sensitive information in queries. Recommendations are probabilistic and catalog-limited.

## API overview

| Endpoint | Purpose |
|---|---|
| /api/auth/register, /login, /me (under /api/auth) | Authentication |
| /api/providers/profile | Own provider profile |
| /api/services | Public listings and provider management |
| /api/availability | Weekly hours |
| /api/bookings | Appointment lifecycle |
| /api/ai/recommendations | Customer AI recommendations |
| /api/health | Database readiness |

## Testing

```bash
cd backend
npm test
```

From the repository root, frontend checks: `cd frontend && npm run lint && npm run build`.

Final reported results (December 17, 2026): 102 backend automated tests passed; 10 Atlas booking integrity checks passed; 16 production acceptance checks passed. The Atlas integration test's temporary database cleanup required manual action because the application user lacked dropDatabase permission. These checks are not a security certification.

## Deployment

Render: backend root, Node 24, `npm ci`, `npm start`, health path `/api/health`. Set backend environment variables securely. Vercel: frontend root, `npm ci`, `npm run build`, output `dist`, Node 24, SPA rewrite. Set `VITE_API_URL=https://book2today.onrender.com/api`. Set Render `CLIENT_URL=https://book2-today.vercel.app` without trailing slash. Never expose server credentials as VITE variables.

## AI-assisted development

AI assisted planning, code drafting, debugging, test design and documentation. The developer reviewed changes, ran tests, investigated failures and owned engineering decisions.

## Limitations

MVP excludes payments, messaging, reviews and dedicated rescheduling. Free hosting may cold-start; rate limits are in memory; AI costs require monitoring. Review Atlas network restrictions and secret management before broader rollout.
