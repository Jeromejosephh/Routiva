# Routiva

A free gym routine tracker that's as quick as typing your workout into Notes.

**Live:** https://routiva.app

<p>
  <img src="public/screens/today-4.jpg" alt="Today's workout" width="240" />
  <img src="public/screens/progress-4.jpg" alt="Progress chart for one exercise" width="240" />
  <img src="public/screens/routine-4.jpg" alt="Routine setup" width="240" />
</p>

## What it does

- **No sign-up needed to try it:** log a workout first, and it's kept if you make an account.
- **Any routine:** build your own, start from a template, paste one from your notes, or just log today.
- **Quick logging:** last time's weight, sets and reps are filled in. Tap the circle if it was the same, or tap the row to change it.
- **What to try next:** set a rep range like 6–8, and Routiva suggests one more rep each time, then more weight once you hit the top on every set.
- **Every set counts:** log the same numbers for all sets, or different ones for each.
- **Rest timer** with a sound after each exercise, and a summary with your records at the end.
- **Progress:** best weight and estimated one-rep max for each exercise, plus workouts and volume a week, and the last 4 weeks in plain words.
- **History:** every workout by date, which you can edit or delete.
- **Leagues:** weekly points for training and beating your own bests, with friends by invite link or in the public league.
- **Works without signal:** open today's workout and log it, and it saves when you're back online.
- **kg or lb**, with a weight step for each exercise.
- **Works on your phone:** add it to your Home Screen and sign in with Google or a code from your email.
- **Your data:** export workouts as CSV or everything as JSON.

## Built with

Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Prisma, PostgreSQL (Neon), NextAuth, Resend, Vitest and Vercel.

## How it works

- **Local dates:** each workout is saved under the user's own calendar date, not UTC.
- **Plans and logs are separate:** changing a routine never changes past workouts.
- **Patchy signal:** changes to an open workout are kept on the device and retried until they save. A service worker (`public/sw.js`) keeps a copy of today's page, so it opens without a connection.
- **Pasted notes** are read on the device by plain rules (`src/lib/read-notes.ts`), with no AI, and nothing saves until it has been checked.
- **Weights** are stored in kg and shown in kg or lb.

## Run it yourself

You need Node.js 20 or newer, pnpm and a PostgreSQL database.

```bash
git clone https://github.com/Jeromejosephh/Routiva
cd Routiva
pnpm install
cp .env.example .env
```

Fill in `.env`, then:

```bash
pnpm prisma migrate dev
pnpm dev
```

The app runs at http://localhost:3000.

| Variable | What it's for |
| --- | --- |
| `DATABASE_URL` | PostgreSQL address |
| `NEXTAUTH_SECRET` | Signs the login cookie |
| `NEXTAUTH_URL` | The site's address |
| `RESEND_API_KEY` | Sends the sign-in email |
| `EMAIL_FROM` | The sender, e.g. `Routiva <login@yourdomain.com>` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional: sign in with Google. Without them there's no Google button |
| `REPORT_EMAIL` | Optional: where reported usernames are sent. Without it there's no report button |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional: rate limiting |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional: error reports, see [SENTRY_SETUP.md](docs/SENTRY_SETUP.md) |

## Checks

```bash
pnpm lint
pnpm type-check
pnpm test:ci
pnpm build
```

## Deploying

Vercel deploys `main`. A live build runs any new database migrations first, and stops if one fails. Preview builds never touch the database.

## License

MIT
