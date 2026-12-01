# NuSynth Intelligence — R&D Operations Control Tower (RC4)

**Isolated release candidate; not deployed. Production remains frozen.** This redesign builds on RC3, retaining its API authorization, count approval, batch issue, purchase, return, receipt and extraction controls. No production database, repository or deployment writes were made.

## Try it locally (no keys or cloud connection)
1. Install Node.js 20+ and extract this archive.
2. From the extracted project directory run `npm run build`, then `node qa/demo-server.mjs`.
3. Open `http://127.0.0.1:3100` in a browser. The local-only server uses synthetic data and process memory, with the real API handler and mocked authentication/database. It rejects external network requests. It is not a production auth mode and cannot run on Vercel.
4. Sign in as `manager@example.invalid`, `stores@example.invalid`, `scientist@example.invalid`, `purchasing@example.invalid`, or `reviewer@example.invalid`, using the synthetic test password `synthetic-only`. Sign out to switch roles. A restart resets the synthetic records. For the automated HTTP workflow, restart the server before running `node qa/http-flow.mjs` in a separate terminal.

## Private assessment staging
- The separate private package contains a refreshed source snapshot and insert-only `seed.sql`, plus reviewed legacy AI cache records. It targets a **new** workspace `assessment_rc4`, not `main`. Never apply to production without explicit release approval.
- Provision a separate staging Supabase project, apply `supabase/schema.sql`, disable public signups, create invited accounts and assign their workspace memberships, then import the approved private snapshot. Use separate server-only secrets in `.env.example`. For a local backend against staging: `node --env-file=.env server.js`. For Vercel, use a separate staging project and no production secrets.
- `AI_LIVE_ENABLED` defaults to disabled. Replaying the reviewed assessment uses cached output with original prompt and provenance. New inputs require an approved external AI provider; use synthetic inputs to test Groq before any company records are sent. The existing app contains an OpenAI-compatible Groq adapter.

## What changed
- Left navigation, compact executive metrics, actionable management queue, vendor spend bars, material deadline list, role-specific workspace defaults, cross-module material/project/PO search, searchable sortable tables.
- Project readiness allocates supply only once, prioritizes reservations, distinguishes review-needed and confirmed shortages, and excludes overdue/unconfirmed arrivals from timely supply.
- Inventory separates book, held, free and verified lot positions, exposes provisional corrections and raw historical movements when imported. FEFO is the default lot order; overriding earliest eligible batch requires a reason. Overdue requests require confirmation before approval.
- Procurement adds actual demand, approval queue, open POs, receiving and history tabs. Existing order approval/receipt controls remain intact. Supplier quote simulator uses actual pack sizes, price basis, tax, and known freight; missing or incomparable terms are flagged. High-value justification is enforced only if an authorized policy threshold is configured.
- Safety & Expiry, source exceptions, audit and material-master proposal pages. No guessed historical batch depletion or fabricated financial results.
- Source workbook importer now retains categories, storage class, shelf life, source transactions, PO history and row-level flags. New event records include actor role in snapshot audit. Schema is unchanged (JSON snapshot fields); existing database security boundary preserved. Staging migration/permissions still require verification.

## Verification
`npm run build` passed 24 Node tests (12 regression/API + 12 new RC4 tests). Private acceptance suite: 66 JS passed, 1 deferred, 6 cloud-blocked; 8 Python importer tests passed. VM page-render suite: 43 role/page combinations passed against refreshed private data. Local HTTP workflow: all five synthetic roles, request/approval/issue and draft/approval/placement/partial receipt/duplicate rejection passed. Chromium navigation blocked by environment; offline overview was rendered and visually inspected with synthetic data. Real Groq, real Supabase concurrency, live browser workflows and actual staging/production deployment not verified.

## Deliberate limitations
- Assessment source has many issue records without reliable lot IDs. The system cannot claim exact historical lot balances; physical reconciliation required. Existing reviewed request output remains human-reviewable; newly added source transaction must be reconciled with potential matching request.
- Expiry value is an estimate based on explicitly held stock evidence; not confirmed accounting loss. Eligible inventory value includes ledger consumables and verified chemical lots, not a physical inventory valuation. Vendor rates and exposure are estimates; commercial terms, freight tax, grade, delivery and minimum orders require verification. No invented project budgets or supplier ratings.
- Source exceptions are searchable and exportable; item-level count corrections are approved and audited, but a full general-purpose exception assignment/disposition engine is not implemented. Historical audit evidence is not retroactively fabricated. Role and policy administration remain controlled setup, not a fully editable UI. Location/grade fields capture requirements; verified transfers, full quality release/disposal workflow, financial invoice matching, partner synchronization and autonomous purchasing are deferred. No demand forecast. Browser upload remains assisted import.
- This is ready for isolated staging evaluation, not a claim of production readiness. See private report for 18 mandatory cases and source refresh details.
