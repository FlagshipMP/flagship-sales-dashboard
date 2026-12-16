# Flagship Sales Dashboard

One live view of 2027 sales pacing, the New Business pipeline and who owes the next step. Next.js on Vercel, Supabase for data, sign-in and live updates. HubSpot is the source of truth.

- What it does: [docs/PRD.md](docs/PRD.md)
- How it's being built: [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md)
- First-time setup: [docs/SETUP.md](docs/SETUP.md)

## Run it locally

```bash
cp .env.example .env.local   # then fill in the two Supabase values
npm install
npm run dev                  # http://localhost:3000
```

Database tables live in `supabase/migrations/`, run in order.
