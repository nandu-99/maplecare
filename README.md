# First Visit Readiness

### A home-care handoff workspace

**[Live app](https://maplecare-delta.vercel.app/)** · `Next.js` · `PostgreSQL`

See who’s assigned to a first visit, whether they’ve read the current briefing, and whether the visit has started.

## Try it

| Experience | What to try |
| --- | --- |
| [Guided demo](https://maplecare-delta.vercel.app/demo) | Queue an offline acknowledgment, publish a new briefing, and send the earlier response. |
| [Office dashboard](https://maplecare-delta.vercel.app/office/visits) | Choose **Pat** under **Demo credentials**, then select **Take a tour**. |
| [Caregiver workspace](https://maplecare-delta.vercel.app/sign-in) | Choose **Maya** or **Jordan** in a separate browser profile. Open an assigned visit and acknowledge the briefing. |

The demo uses fictional accounts and visits.

## How a handoff works

```text
Assign a caregiver → Publish briefing → Caregiver acknowledges the current version
                                                ↓
                                  Office sees the visit is ready
```

If the assignment or briefing changes before an offline response syncs, the visit needs a fresh acknowledgment. Attendance is tracked separately.

## Architecture

```mermaid
flowchart LR
    Browser["Office and caregiver browsers"] --> App["Next.js app and API"]
    Browser --- Offline[("IndexedDB · Caregiver offline queue")]
    App <--> DB[("PostgreSQL")]
```

[System architecture and sequence diagrams](docs/architecture.md#system-overview) · [Deployment](docs/architecture.md#deployment) · [Tests and evaluation](docs/architecture.md#verification)

## Technology

Next.js, TypeScript, PostgreSQL, Drizzle, Better Auth, Tailwind CSS, and Driver.js. Hosted on Vercel with Neon PostgreSQL.

## Run locally

Use Node.js 22+, pnpm 10.30.3, and PostgreSQL. Compose provides a local database.

```sh
pnpm install --frozen-lockfile
cp .env.example .env
docker compose up -d --wait
```

In `.env`, set a generated `BETTER_AUTH_SECRET`, a `DEMO_PASSWORD` of at least 12 characters, and `ENABLE_DEMO_LOGIN=true`. If you already have PostgreSQL, set `DATABASE_URL` and skip Compose.

```sh
pnpm db:migrate
pnpm db:seed
pnpm exec tsx scripts/seed-demo-cases.ts
pnpm dev
```

Open [localhost:3000](http://localhost:3000/).
