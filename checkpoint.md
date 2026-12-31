# BALANCIO development checkpoint

The baseline is Git commit `f516135`. UI work is deferred until both phases are complete.

## Phase 1 — Stabilize the database (completed 31 December 2026)

- [x] Back up production privately and verify the backup before writes.
- [x] Match the restored migration history to the repository. Account for the manually applied ledger changes.
- [x] Rehearse the upgrade on a disposable database and test a fresh installation.
- [x] Apply the missing schema, functions, receipt policies and scheduled jobs.
- [x] Restore the original email identities after verifying each user's ID and email. Preserve Google identities, credentials and existing sessions.
- [x] Verify row ownership, transaction integrity, identity links, migration history and the REST fields used by the app.
- [x] Keep legacy records with unknown owners unchanged until ownership can be established.

### Production verification

- Applied 14 December migrations to `balancio-production`. All 18 versions now match and the final dry run reported no pending migrations. Three January filenames were aligned with the restored timestamps after comparing their SQL.
- Restored 15 original email identities. Both Google identities remain intact. All 16 users have at least one identity. The credential comparison found no changes.
- All 187 transactions matched across every pre-upgrade column. Category, chat, existing preference and goal values also matched. Legacy owner counts are unchanged.
- Verified row-level security on all 13 public tables, the private receipts bucket and its policy, the goal opening balance and both active cron jobs. Recurring entries run at 00:05 UTC and goal funding at 00:10 UTC. The first scheduled runs have yet to be observed.
- Five zero-row REST checks returned HTTP 200, including the previously failing budget and transaction selections. Authenticated app behavior remains in Phase 2.
- Rehearsed both a clean install and a populated upgrade on disposable PostgreSQL 17.12 instances using local Auth and Storage fixtures. Both passed [isolation.sql](supabase/tests/isolation.sql) and [phase1.sql](supabase/tests/phase1.sql). Run these fixture tests only on disposable databases.
- Stored checksummed pre-upgrade SQL exports outside the repository in the owner's Documents folder. They cover the application schema, migration history, database roles, and application, Auth and Storage data. The backup excludes hosted service configuration and secrets. There were no stored receipt objects.

## Phase 2 — Verify and repair core functionality

- [ ] Verify email and Google sign-in, password recovery, device lock and account separation.
- [ ] Test transaction creation, editing, deletion, undo, currency conversion and budget warnings.
- [ ] Check offline retries and prevent duplicate recurring schedules or postings.
- [ ] Test the spending assistant end to end. Handle failed requests, duplicate retries, quota use and question recognition.
- [ ] Verify accounts, transfers, savings schedules, imports, receipt access, groups and JSON backup and restore.
- [ ] Refresh database types, add integration coverage and run lint, typecheck, unit tests and the production build.

## Baseline

The original backup has 15 users, 15 email identities and 187 transactions. The first production review found 16 users, two Google identities and no email identities. Two transactions, 36 categories and six settings rows already lacked an owner in the backup. Keep backup files and credentials out of Git.
