# BALANCIO

BALANCIO is an installable personal finance tracker. Enter income and expenses, set monthly and category budgets, track savings, and compare spending across months. Home shows monthly cash flow and a separate total for assigned accounts. Transfers move money between tracked accounts without changing income or spending.

## Using the app

- **Home** shows recent entries, upcoming bills and a forecast based on the current month's pace. The daily estimate divides the remaining budget by the days left, including today.
- **Add** opens an editable draft. Type a description such as “spent 250 on dinner yesterday”, paste a payment SMS, or dictate with a supported browser. Quick entry parses text locally. Check the date, currency and category before saving. Speech recognition depends on the browser's transcription service.
- **Analytics** supports cross-month search, category review, tags, merchants and undo. **Reports** includes comparisons, trends, a yearly breakdown and browser printing.
- **Settings** includes categories, monthly overrides, savings contributions, loan estimates, shared expenses, imports, data export and privacy controls. CSV dates use YYYY-MM-DD. JSON restore merges missing personal records belonging to the signed-in account. Existing preferences and balances take priority. Restored goals start with an opening balance. Export receipt images and group records separately if needed.
- **Chat** sends the question, recent conversation, monthly category totals, categories, budgets and savings goals through a Supabase Edge Function to OpenRouter after the user agrees. The function limits requests to 30 per user per UTC day. Its summary covers the current UTC month through today and the preceding eleven months.

## Local setup

1. Install Node.js 22 and npm. Run `npm ci`. The project includes Bun for its unit tests.
2. Copy `.env.example` to `.env` for a new checkout. Use the same Supabase project for `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_SUPABASE_PROJECT_ID`.
3. Use a development Supabase project with Auth, Storage and pg_cron. Review the migrations in [supabase/migrations](supabase/migrations) against the target schema, including any pre-existing chat table and policies. Back up existing data before upgrading. For a local Supabase CLI stack, `supabase start` initializes the services. Apply pending local migrations with `supabase migration up --local`.
4. Enable email sign-in. Allow the site root and `/reset` as auth redirect URLs. Google sign-in and anonymous demo sessions require their respective Auth providers. Anonymous accounts receive sample data through a database trigger.
5. Configure `OPENROUTER_API_KEY` as a function secret. The Edge Functions also use the Supabase runtime URL and anonymous key. Account deletion uses the runtime service role key exclusively on the server. Deploy both `spending-chat` and `delete-account` to the configured project for hosted use.
6. Run `npm run dev` and open http://localhost:8080. Serve production builds from `dist/` over HTTPS with SPA fallback to `index.html`, including direct visits to `/reset` and `/reports`.

## Architecture

React, TypeScript and Vite provide the client. Tailwind and Radix components handle the interface. Recharts renders reports. TanStack Query caches per-user Supabase reads and refreshes related views after writes. PostgreSQL row policies control access. Group data uses membership policies. The receipt bucket is private.

The service worker caches the built application and fonts. IndexedDB holds previously loaded ledger months and pending additions by user. Pending entries sync after reconnecting with stable IDs. Other writes require a connection. Reminders run when Home opens and follow the device time zone. Scheduled transactions and monthly goal transfers run through pg_cron at 00:05 and 00:10 UTC respectively. These are bookkeeping entries only.

## Verification

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Run [isolation.sql](supabase/tests/isolation.sql) against a disposable migrated database to check account separation. The script rolls back its fixtures. Test provider sign-in, reset links, receipt uploads, reminders, offline reconnect and scheduled jobs in a configured staging environment.

See [the roadmap](yash-finance-roadmap.md) for acceptance scenarios and remaining work.
