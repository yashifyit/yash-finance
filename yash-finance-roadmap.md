# BALANCIO (yash-finance) — Fixes and feature roadmap

Reviewed against source commit `ea0f2ba`. The baseline table records behavior present in the repository. Deployment state and the hosted database were outside this review. The first release should let someone enter an expense, see the same amount everywhere, and recover confidently if a save fails.

## Implementation notes · 29 December 2026

Checked items have local implementations. The acceptance scenarios still apply when validating a hosted release. The setup and service dependencies are in [README.md](README.md).

- **A3.6** needs an inventory and a verified backup of the hosted pre-login data. The application continues to populate legacy device IDs.
- **A4.3** has local branding and build changes. Hosted deployment, sharing previews, live links and device installation remain unverified.
- **B1 and B19** use the same on-device text parser with an editable draft. Browser dictation availability varies. Sending quick-entry text to a model requires explicit approval.
- **B3, B4 and B9** include subscription suggestions, merchant suggestions based on prior entries, and chat follow-ups. Full schedule editing, configurable merchant rules and links from answers to matching transactions remain open.
- **B7 and B14** include account-scoped backup merge, an account deletion function and private receipt controls. Validate live storage policies, account removal and interrupted uploads in staging. JSON restore preserves current settings and treats restored goal amounts as opening balances.
- **B10, B15 and B17** include explicit monthly carry-forward, device-time reminders when Home opens, and password reauthentication for email accounts. Background delivery, timezone overrides and identity linking need further work.
- **B18, B21, B24 and B25** have partial coverage. Review sensitive inputs, group departure behavior, remaining English text, keyboard focus, zoom and screen-reader navigation.

## How to use this with Lovable

Use one unchecked item or one named stage per prompt. Give Lovable the item ID, the user outcome, the relevant files, and the acceptance check. Review the resulting change and try the check before taking the next item. S, M and L indicate relative scope. They are estimates for implementation and verification together.

For changes involving personal data, specify who owns each record and which actions the feature needs. Review the migration against both an empty database and a populated one. For budget projections, keep the calculation in a pure `src/lib` helper. For failed reads, use the shared error state and expose retry through the data hook.

## Part A — Current product

### Behaviors already present

Keep the original IDs for reference. These make good release checks when touching the corresponding screens.

| ID | Implemented behavior | Where to check |
|---|---|---|
| A1.1 | Reports uses the signed-in user, one six-month range query, and income and expense bars. Remaining accuracy work is A1.8. | [Reports](src/pages/ReportsPage.tsx) |
| A1.2 | The Analytics month picker feeds the selected month into the donut. | [Analytics](src/pages/AnalyticsPage.tsx), [donut](src/components/SpendingDonut.tsx) |
| A1.3 | Startup applies the cached or system theme before React renders. The root then syncs the signed-in user's preference. | [Startup](index.html), [theme sync](src/components/ThemeSync.tsx) |
| A1.4 | The CSV builder quotes cells, escapes embedded quotes and handles leading formula markers. Settings offers three export ranges. Check completeness under A1.10. | [CSV builder](src/lib/csv.ts), [Settings](src/pages/SettingsPage.tsx) |
| A1.5 | Home labels the figure “This Month's Balance” and shows income and expenses separately. | [Balance card](src/components/BalanceCard.tsx) |
| A2.1–A2.3 | Category, goal and recurring-item deletions ask for confirmation. Transactions offer five-second undo. Users can edit categories and goals, withdraw savings and see goal progress. | [Settings](src/pages/SettingsPage.tsx), [goals](src/components/SavingsGoalsSection.tsx), [transaction sheet](src/components/AddTransactionSheet.tsx) |
| A2.4–A2.5 | The selected month's ledger supports note/category search and type/category filters. Expense entry shows non-blocking projected budget warnings and excludes the original row during edits. | [Filters](src/lib/transactionFilters.ts), [budget warnings](src/lib/budgetWarnings.ts) |
| A2.7 | The root catches render errors. Home, Analytics and Reports expose query failures with Retry. Extend this pattern to Settings under A2.9. | [Root](src/main.tsx), [shared error state](src/components/ErrorState.tsx) |

### Ledger and reporting fixes

- [x] **A1.6 Save a budget deliberately (S).** Settings currently writes on every keystroke, clearing the input stores zero, and Home interprets zero as 50,000. Keep a local draft with Save and Cancel. Give zero one visible meaning across the app, “No monthly budget set.” A blank draft should offer a clear-budget action. **Check:** editing 5,000 to 7,500 makes one write on Save. Cancel preserves 5,000. Clearing removes progress and projections. A failed save keeps the draft available to retry. [Settings](src/pages/SettingsPage.tsx), [balance card](src/components/BalanceCard.tsx)
- [x] **A1.7 Keep existing recurring items manageable (S).** Until B3 ships, retain the list and delete action for users with schedules. Hide the empty section for users who have none. The current sheet creates ordinary transactions and the repository contains no due-date processor. [Recurring hook](src/hooks/useRecurringTransactions.ts)
- [x] **A1.8 Make report periods and totals agree (M).** Transaction changes refresh the monthly ledger, while the comparison and trend use separate cache keys. Refresh affected reports on add, edit, delete and undo. Anchor the trend to the selected month and label its date range. Show “No prior income” or “No prior expenses” when that comparison has a zero denominator. **Check:** move an expense from January to February. Both months, the comparison, and the six-month chart agree immediately. Include a month with spending and zero income. [Report queries](src/pages/ReportsPage.tsx), [transaction mutations](src/hooks/useTransactions.ts)
- [x] **A1.9 Account for every category in the donut (S).** The center includes all spending while the slices include only the largest six groups. Keep the largest categories and group the remainder into a labeled slice. Keep uncategorized spending identifiable in the breakdown. **Check:** with eight categories and an uncategorized expense, the legend adds up to the center total. [Spending donut](src/components/SpendingDonut.tsx)
- [x] **A1.10 Make exports and totals complete for long histories (M).** The ledger, report and export reads assume one response holds every matching row. Use stable pagination or database aggregates as appropriate. Bound the “This month” and “Last 3 months” exports at the end of the selected period. **Check:** use a dataset larger than one response page, with multiple entries on one date and a future-month entry. The CSV has the expected distinct rows and totals, including after opening notes containing commas, quotes or line breaks. [Settings](src/pages/SettingsPage.tsx), [ledger](src/hooks/useTransactions.ts), [Reports](src/pages/ReportsPage.tsx)

### Experience fixes

- [x] **A2.6 Consistent amounts (S).** Format money using the user's locale and the chosen currency's precision. Preserve fractional amounts in balances and screen-reader labels. Until B16, explain in Settings that changing currency changes the display unit and leaves stored amounts untouched. **Check:** ₹1,234.50, a fractional USD expense, and a JPY entry display consistently from entry through Reports.
- [ ] **A2.8 Account recovery (M).** Add a password reset request, return link, new-password screen and show-password control. Support expired links and offer resend. Show the sign-up confirmation message appropriate to the actual session. Apply the configured password policy to registration and reset while preserving sign-in for existing users. **Check:** finish a reset on mobile and sign in with the new password.
- [ ] **A2.9 Honest save and load feedback (M).** Profile currently announces success before Supabase confirms it. Goals and recurring queries can render an empty list on failure. Confirm saves after acknowledgement, retain failed drafts, and show Retry in the affected Settings section. **Check:** a failed profile write preserves the input. A failed goals read offers Retry and a successful empty read offers “Create a goal.” [Profile](src/components/UserProfileSection.tsx), [goals hook](src/hooks/useSavingsGoals.ts)
- [x] **A2.10 Preserve simultaneous goal contributions (M).** The hook calculates an absolute balance from its cached value. Apply contributions and withdrawals atomically and update completion in the same operation. **Check:** starting at 500, deposits of 100 and 200 from separate tabs leave 800. Competing withdrawals cannot overdraw the goal. [Savings mutations](src/hooks/useSavingsGoals.ts)

### Data ownership and assistant reliability

- [x] **A3.1 Reproduce chat history from migrations (S/M).** Match the schema used by the widget and generated types. Specify ownership, allowed roles, timestamps, an ordered history index and the required user-scoped row policies. Compare with any deployed table before applying. **Check:** both a fresh setup and an existing conversation support save, reload and clear. Verify that a second account only sees its own messages. [Types](src/integrations/supabase/types.ts), [migrations](supabase/migrations)
- [x] **A3.2 Environment setup (S).** The repository tracks `.env`. Document the three public Supabase client variables in an empty example, ignore local environment files and preserve developers' local copies when removing the tracked file. Document the OpenRouter secret as an Edge Function setting.
- [x] **A3.3 Predictable assistant usage (M).** Enforce a server-owned per-user allowance and a response-length limit. Show when the allowance resets, distinguish it from a temporary provider outage, and keep the user's question available. **Check:** simultaneous requests respect the allowance.
- [x] **A3.4 Ground answers in complete totals (M).** The function currently sends up to 300 transaction rows, including notes, to OpenRouter. Compute period totals on the server across the entire requested range. Send the minimum summary needed. Explain the data sent before first use, label the period in answers, and surface missing data or failed reads. **Check:** a month with more than 300 entries gives the same total in chat and Reports. [Assistant function](supabase/functions/spending-chat/index.ts)
- [ ] **A3.5 Recover chat history reliably (M).** Both history reads sort oldest-first before limiting results, and message saves ignore failures. Open at the newest exchange, offer older history on demand, and retry failed saves without duplicating messages. **Check:** after 105 messages, reopen at message 105. A failed save or clear shows the actual state. [Chat widget](src/components/ChatWidget.tsx)
- [ ] **A3.6 Retire legacy device IDs without losing records (M).** Inventory rows with missing ownership and check constraints and indexes that still depend on the field. Back up and verify recovery, backfill only proven ownership, and preserve unresolved rows for an explicit retention decision. Switch clients and constraints in stages before retiring the column. **Check:** account totals and row counts reconcile before and after migration, including on an installation with pre-login data.

### Repository and release quality

- [x] **A4.1 Accurate README (S).** Document the real query/refetch flow, asset caching, goals, CSV and assistant. Include setup, screenshots, and a working demo link when available. Use the owner's chosen license consistently across files and badges.
- [ ] **A4.2 Tests and CI (M).** Build on the existing Bun tests for filters, goals and budget warnings. Add a documented test command and CI for tests, type checking, lint and build. Prioritize regressions in A1.6 and A1.8–A1.10, then a signed-in add/edit/undo smoke test. [Existing tests](src/lib/__tests__), [scripts](package.json)
- [ ] **A4.3 Deployment and branding (S).** Use consistent BALANCIO naming on auth and installed screens, a project-owned sharing image, and a verified live link. Check a direct visit to Reports, a password recovery link, and installation from a phone before publishing.

## Part B — Future features

### Everyday workflows

- [ ] **B1. AI quick-add (M).** For “spent 250 on dinner yesterday,” show an editable draft with amount, currency, local date and category. Ask about ambiguous inputs and use the existing entry validation and budget warnings. Confirm once to save. A repeated tap or retry should create one entry.
- [x] **B2. Month-end forecast (S/M).** Show projected month-end spending and “Daily budget remaining.” Explain the calculation, include today in the remaining days, and distinguish an estimate from available cash. Start with recorded expenses. After B3, show upcoming commitments separately. Check the first and last day, an overspent month, and an unset budget.
- [ ] **B3. Recurring transactions and upcoming bills (L).** First let users create, preview, pause and edit schedules. Then post each due occurrence once, including after retries or a missed run. Define month-end behavior with a visible example such as January 31 → February 28 → March 31 in a non-leap year. Show the next 30 days of bills. After B13, suggest possible subscriptions and let users confirm before generating entries.
- [ ] **B4. Statement and UPI import (L).** Start with CSV column mapping, date and debit/credit previews, row-level errors and a final count. Flag possible duplicates for review because two identical fares can be genuine. Re-importing the same batch should be safe. Add pasted SMS with editable confirmation next. Add personal merchant rules after B13. Check that the app's own exported CSV can round-trip.
- [x] **B5. Accounts and transfers (L).** Support cash, bank and wallet balances with opening amounts. Let users assign older entries to an opening account. A transfer updates both accounts together and stays out of income, expenses and budget totals. Label their sum “Total across accounts.” Check balances after editing or reversing a transfer.
- [x] **B6. Offline quick-add and shortcut (L).** Cache the last viewed month per signed-in user and show when it was last synced. Mark queued entries as pending, retain failed entries for retry and clear account-specific local data on sign-out. Check reconnecting twice produces one entry and a second account cannot see the first account's drafts. Add an installed-app “Add expense” shortcut.
- [ ] **B7. Privacy and data ownership (L, staged).** First verify account isolation on all owned tables, including chat. Next offer a versioned JSON export and a restore preview with record counts, relationships and duplicate handling. Then add account deletion with recent authentication and an explicit confirmation. Include private attachments in the deletion flow when B14 ships.
- [x] **B8. One-tap demo (M).** Offer an isolated sample workspace with three months of fictional activity. Make demo status visible and offer a fresh start when creating an account. Check two visitors cannot see each other's edits.

### Insights and convenience

- [ ] **B9. Assistant summaries (M).** After A3.4, summarize the biggest monthly changes, show their date range and link each figure to the matching transactions. Offer relevant follow-up questions.
- [ ] **B10. Monthly budget planning (M).** Add per-month overrides first, then optional rollover and zero-based allocation. Preview what carries forward. Editing next month's plan should preserve past reports.
- [x] **B11. Goal history and automation (M/L).** Record dated contributions and withdrawals before forecasting completion. Label existing balances as opening amounts. Add optional scheduled contributions after B3 and account-funded transfers after B5. Show “More history needed” when a projection has too little evidence.
- [x] **B12. Reports v2 (M).** Add year view, category trends and a printable monthly report with the period, currency and totals. Add merchant rankings after B13. Printed and on-screen totals should match.
- [x] **B13. Merchant, payee and tags (S/M).** Add optional fields to entry, edit, search and CSV. Existing uncategorized or untagged rows stay visible. This supports merchant rules in B4 and suggestions in B3.
- [ ] **B14. Receipts (M/L).** Attach, replace, open and remove a private receipt from its transaction. Show upload progress and retry. Offer extraction later as an opt-in draft the user reviews.
- [ ] **B15. Notifications (M/L).** Start with opt-in bill reminders after B3, then budget thresholds and weekly summaries. Offer quiet hours, timezone choice, discreet previews and an in-app fallback.
- [x] **B16. Multi-currency (L).** Store the original amount, currency and historical conversion rate. Explain the displayed total and preserve historical values if rates change. Define account and transfer rounding alongside B5.
- [ ] **B17. Sign-in and app lock (M/L).** Add Google sign-in with an existing-account linking flow. Scope optional device lock separately, with recovery for a lost device. Test that locking also hides open details and cached views.
- [ ] **B18. Hide amounts (S).** Offer a persistent privacy toggle covering cards, lists, charts, goals and chat previews. Check accessibility labels and keyboard behavior as well as visual masking.
- [x] **B19. Voice entry (M).** Feed a reviewed transcript through B1. Show listening status, allow cancel and provide typed entry when microphone access is unavailable.
- [x] **B20. First-run setup (S/M).** Offer currency, an optional budget, starter categories and a direct route to the first transaction. Make setup skippable and resumable. A returning user with saved settings should land on Home.

### Later and cross-cutting work

- [ ] **B21. Shared expenses and settle-up (L).** After the B7 isolation checks, define group membership, split rounding, settlement and what members retain after leaving.
- [x] **B22. Debts and EMIs (M/L).** Add repayment schedules, principal and interest breakdowns, and payoff estimates with explicit assumptions.
- [x] **B23. Optional challenges (S/M).** Offer user-selected no-spend days or savings challenges and let users pause them.
- [ ] **B24. Localization (M).** After A2.6, offer Hindi and English text, translated dates, and layout checks with longer translated labels.
- [ ] **B25. Accessible entry and charts (S/M, first release).** Enable pinch-to-zoom, name the central Add button and month arrows, restore focus when sheets close, and give charts a text equivalent. **Check:** at 200% zoom and with keyboard or screen reader, a user can add an expense and find the month's largest category. [Viewport](index.html), [navigation](src/components/BottomNav.tsx)
- [x] **B26. Observability (S/M).** Record failed saves, imports and assistant requests using operation names and error categories. Exclude notes, amounts, chat text and receipt contents. Use these counts to identify which workflow needs attention.

### New proposals from this review

- [x] **B27. Find a transaction across months (M).** Add an “All dates” option to ledger search with a date range, type and category. Preserve the current monthly Analytics view. **Check:** find a September dentist payment in December, open it, then return to the same query and scroll position. Searching older history should work beyond the first page of results.
- [x] **B28. Review uncategorized spending (S/M).** Add an “Uncategorized” row in Analytics that opens the matching entries. Allow multi-select, preview the chosen category and count, and undo the change. **Check:** categorize five entries together, see the chart update, then undo. The month's total stays identical throughout.
- [x] **B29. Reuse a frequent expense (S).** Put “Use as template” on a transaction. Prefill the amount, category and note, set the date to today, and focus the amount for a quick correction. **Check:** repeat yesterday's commute fare with a different amount. The old entry stays intact, the new one uses today's budget projection, and cancelling creates nothing.

### Outside the current scope

Bank aggregation and investment tracking are separate product directions. Revisit them once the tracking, review and reporting workflows meet the release checks below.

## Suggested delivery order

| Milestone | Work | User-visible release check |
|---|---|---|
| 1. Trust the ledger | A1.6, A1.8–A1.10, A2.6, A2.9–A2.10, B25 and A4.2. | Enter, move, delete and undo an expense. Home, Analytics, Reports and CSV agree. Recover a failed save on a small screen. |
| 2. Ship a credible first visit | A1.7, A2.8, A3.1–A3.5, B7 isolation checks, B20, A4.1 and A4.3. Add B8 for the public demo. | A new user can get started, recover access and understand what the assistant uses. A demo visitor can explore without entering personal data. |
| 3. Make weekly use faster | B29, B27, B28, then B2 and B3 in stages. | Repeat a fare, find an old payment, clear uncategorized entries and see upcoming bills. |
| 4. Expand capture and ownership | B13 before merchant-aware B4. Deliver B5 before account-funded B11, A3.4 before B1/B9, and tested retry behavior before B6. Continue B7 export, restore and deletion. | Import a statement twice, reconcile its totals and transfer money between accounts without inflating spending. |

Schedule A3.6 after the legacy-data inventory. Reorder the later backlog using recurring user friction, such as abandoned entries, failed saves and time spent finding old transactions.
