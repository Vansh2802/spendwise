# Architecture

SpendWise is a strict TypeScript React application bundled by Vite. The PWA shell uses the web platform directly. No server process is needed after deployment. Capacitor 8 bundles the same assets in Android. Native startup skips service worker registration.

| Module | Responsibility |
|---|---|
| src/main.tsx | Zustand navigation, dialogs, session lifecycle, typed context, memoized summary and lazy routes |
| src/features/Landing.tsx, Welcome.tsx | First launch, isolated demo, React Hook Form wizard, Zod and Motion |
| src/Home.tsx, ui.tsx, style.css | Today, form controls, native modal sheets, dark and light tokens, Tailwind layout |
| src/Ledger.tsx | Fast entries, template logging, debounced search, paginated history, Papa Parse CSV |
| src/Plans.tsx | Allocations, simulation, goals, debts, payments |
| src/model.ts | Typed money model, calendar functions, account balances, cycle summary and affordability |
| src/engine | Rollover, optimizer, pace and health rules, backup validation |
| src/features/Tools.tsx, Wrapped.tsx | Purchase comparison, cooldown, rule-based coach, account setup and share cards |
| src/Reports.tsx | Lazy Recharts analytics |
| src/store.ts, Settings.tsx | Repository transactions, PIN, Web Crypto, recovery and preferences |
| offline.mjs, public | Content-versioned service worker, web manifest, local icons and art |

## Storage and monthly boundaries

Dexie schema v2 keeps metadata and PIN in local and indexes ledger records by id, time, kind, reference and kind plus time. Migration splits v1 entries from application state.  Financial edits use a single read-write transaction. Indexed transactions are read into memory on launch. Search debounces and displays 30 matches per page. Use one editing window at a time. There is no cross-tab conflict resolution or server reconciliation.

Cycle keys are local YYYY-MM strings. Dates clamp to the last day of a short month. The cycle includes its first day and excludes the next start. Local calendar labels and UTC date differences avoid daylight-saving hour drift. Starting mid-cycle shortens the pace observation window. A changed cycle day preserves the current start and shifts the next boundary, so the transition cycle may be longer or shorter.

On load, focus and while open, rollover advances one missed month at a time. Each closed cycle gets a keyed snapshot of plans, funding assumptions and obligations. Historical transactions remain in the ledger. The active key prevents duplicates. New cycles reset counters, preserve balances and never generate credits. Unpaid fixed bills and mandatory one-time commitments carry as overdue items. Unused optional one-time plans expire. Unused rollover adds the remainder to the following allocation. Overspending rollover deducts excess down to the configured minimum. Missed loan instalments accumulate up to outstanding principal and agreed interest. History is read-only. Editing opening balances can change historical balance calculations.

## Money rules

- Monetary values are integer hundredths, including paise for INR. Format only at the display boundary. Spending accounts count toward available cash. Savings accounts are excluded.
- Conservative projected cash equals recorded spending cash minus outstanding allocations, scheduled SIP and loan instalments. Expected projected cash also includes due receivables and unconfirmed fixed income. No unconfirmed receipt contributes to the spending limit.
- Remaining commitment adds the untransferred monthly cash target and scheduled named-goal contributions. Buffer equals conservative projected cash minus this commitment. Actual transfers reduce cash and their matching commitments exactly once. Projected cash including transfers adds recorded savings back to estimate retained cash, separate from actual progress.
- Affordable discretionary spending equals the nonnegative sum of buffer and remaining reducible optional plans. The daily allowance rounds down over remaining days. The weekly allowance covers at most seven days. Without carry, the daily cap also respects the original per-day share. Missing opening cash suppresses personalized forecasts.
- A planned purchase consumes the unspent allocation first. Excess and unexpected purchases reduce the buffer. A skipped purchase leaves existing reservations intact. A cooldown skip never creates money.
- Comfortable, Balanced and Aggressive use at most 25%, 65% and 100% of reducible optional allocations. Lower priority comes first. The first two stop at the required adjustment. Aggressive shows full potential. Essential, fixed, overdue and locked items are excluded.
- Money Health requires known cash, a monthly goal, a plan and activity. Five equally weighted signals cover cash feasibility, savings progress against elapsed time, optional spending pace, overdue bills and debt status. It is a budgeting heuristic. Money Coach uses local rules. There is no external AI integration.
- Analytics use seven-day blocks anchored to the cycle. Small purchases are up to 100 currency units. No-spend and quiet days describe recorded behavior only. History and trends are limited by what the user logs.


## Native integration

The shared store serializes edits and delegates reads, pages and commits through src/platform/repository.ts. The Android adapter calls LedgerPlugin. SQLCipher stores metadata and indexed transaction rows in one database. Schema changes and replacements run in transactions. An unsupported newer schema fails closed. The database key is wrapped using Android Keystore and stays on the device.

DevicePlugin handles system authentication, document selection and sharing. The lifecycle adapter handles background locking, shortcuts and Android Back. Native settings and reminder scheduling load only for supported platforms. Backups transfer logical data between repositories independently of database keys.

## Fictional example

The opt-in January 2031 plan has 46,500 in income and 37,150 in recurring allocations. Reserving 7,200 for savings leaves 2,150. The concert pass reduces this to −3,550. A pending club refund only changes confirmed cash when recorded as received. The model tests cover this distinction.
