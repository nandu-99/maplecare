# First Visit Readiness

A coordination workspace for home-care agencies. The office can see who’s covering a first visit, whether that caregiver has acknowledged the **current** briefing, and whether the visit has started.

**[Live app](https://maplecare-delta.vercel.app/)** · [Guided demo](https://maplecare-delta.vercel.app/demo) · [Sign in](https://maplecare-delta.vercel.app/sign-in)

The project ships with fictional data, a public walkthrough, and separate office and caregiver views. The walkthrough runs without an account. The signed-in workspace uses PostgreSQL and keeps changes between sessions.

| Experience | What to try |
| --- | --- |
| [Public walkthrough](https://maplecare-delta.vercel.app/demo) | Save an acknowledgment offline, publish a revised briefing, and see the earlier response get rejected. |
| [Office workspace](https://maplecare-delta.vercel.app/office/visits) | Choose **Pat** under **Demo credentials**, then select **Take a tour** for a walkthrough of the queue, filters, and visit details. |
| [Caregiver workspace](https://maplecare-delta.vercel.app/sign-in) | Sign in as **Maya** or **Jordan** in a separate browser profile. Open an assigned visit to read and acknowledge the current briefing. |

## System architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
        Office["Office workspace"]
        Caregiver["Caregiver workspace"]
        Local[("IndexedDB<br/>Pending acknowledgment")]
        Demo["Public guided demo<br/>In-page state"]
        Caregiver --- Local
    end

    subgraph Web["Next.js web service"]
        App["Pages and authenticated API"]
        Rules["Handoff rules and reports"]
        Assistant["Briefing suggestions"]
        App --> Rules
        App --> Assistant
    end

    DB[("PostgreSQL<br/>Sessions, visits, versions,<br/>activity, jobs and issues")]
    Provider["OpenAI<br/>Optional demo adapter"]

    Office --> App
    Caregiver --> App
    App -->|"Serves the demo"| Demo
    Rules <-->|"Drizzle transactions and due jobs"| DB
    App -->|"Sessions and roles"| DB
    Assistant -.->|"Approved fictional notes"| Provider
```

[System details and sequence diagrams](docs/architecture.md) show the offline acknowledgment, provider event ordering, and on-demand job processing. The app uses Next.js, TypeScript, Better Auth, Drizzle, and PostgreSQL. The interface uses Tailwind, Base UI, and React DayPicker.

## Run locally

Use Node.js 22 or later, pnpm 10.30.3, and either Docker Compose or an existing PostgreSQL database.

```sh
pnpm install --frozen-lockfile
cp .env.example .env
docker compose up -d --wait
```

In `.env`, set `BETTER_AUTH_SECRET` to a generated secret and `DEMO_PASSWORD` to a local demo password of at least 12 characters. Set `ENABLE_DEMO_LOGIN=true` to show the **Demo credentials** picker and `ENABLE_SIMULATOR=true` to expose the office simulator. The default assistant uses local fixtures.

```sh
pnpm db:migrate
pnpm db:seed
pnpm exec tsx scripts/seed-demo-cases.ts
pnpm dev
```

Open [the sign-in page](http://localhost:3000/sign-in). Choose **Pat**, **Maya**, or **Jordan** under **Demo credentials** to fill both fields, then select **Sign in**. The seed creates four accounts, all using your configured demo password. Use separate browser profiles to test both sides of the same visit.

| Account | Role |
| --- | --- |
| `dana@maplecare.example` | Agency admin |
| `pat@maplecare.example` | Office coordinator |
| `maya@maplecare.example` | Caregiver |
| `jordan@maplecare.example` | Caregiver |

The expanded seed adds cases for missing coverage, a missing briefing, an open question, a revised briefing, and a visit that started before acknowledgment. Rerunning the seed preserves existing passwords and cases.

### Why Docker is here

Compose starts **PostgreSQL 16** with a known local address at `127.0.0.1:5439`, waits for it to respond, and stores its data in a named volume. That gives contributors the same database version and connection settings without installing PostgreSQL by hand. Stopping and starting the container keeps the local data. The web app runs with pnpm.

If you already have PostgreSQL, point `DATABASE_URL` to it and skip Compose. A hosted deployment can use managed PostgreSQL.

## Deploy the portfolio demo

| Component | Command or service |
| --- | --- |
| Web app | Build with `pnpm build` and run with `pnpm start`. |
| Database | Use PostgreSQL and apply `pnpm db:migrate` as a release step. Seed a demo database with fictional records. |

Set `DATABASE_URL`, `BETTER_AUTH_URL` (the public HTTPS origin), and `BETTER_AUTH_SECRET` on the web service. Enable `ENABLE_DEMO_LOGIN` only on a fictional demo deployment. When enabled, the sign-in page publishes the configured `DEMO_PASSWORD` for the seeded demo accounts. The optional OpenAI adapter uses approved fictional notes. See [the environment template](.env.example).

The demo runs with the web app and PostgreSQL. For reminder, follow-up, and cutoff demonstrations, use **Run due jobs** in the signed-in simulator. The action processes eligible jobs for the open visit and records simulated outcomes in PostgreSQL. Jobs scheduled for later remain queued until processed.

## Verification

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Set `DATABASE_TEST_URL` to a migrated disposable database to include the PostgreSQL integration tests. Run browser tests against a separate database with the **base seed only**. The tests mutate Eleanor’s visit and expect the initial queue. To include the simulator test, set `ENABLE_SIMULATOR=true` in both the app and Playwright environments.

```sh
pnpm exec playwright install chromium
PLAYWRIGHT_BASE_URL=http://localhost:3000 DEMO_PASSWORD='<the password used to seed the test database>' pnpm test:e2e
```

Run `pnpm eval:briefing` to evaluate the citation checks on eight held-out fictional cases. In that fixture run, validation reduced unsupported suggestions from **4 to 0** and improved correct review flags from **11/12 to 12/12**. Withholding unverifiable citations raised expected details missed from **2 to 3**. These figures describe fixture behavior.
