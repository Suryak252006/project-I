# NuSynth Intelligence — R&D Operations Control Tower

**Assessment submission | Snapshot: 1 December 2026**

**Open:** https://labstock-os.vercel.app — actual assessment snapshot, no login. All five roles are selectable; each browser tab owns its isolated operational session. Refresh preserves that session; Reset session restores the baseline. Reviewed AI replay and a fixed fictional live AI demo (when configured) are available; arbitrary live AI input and real operational writes require staff sign-in at https://labstock-os.vercel.app/admin.html. The original private workspace remains protected.

**What it does:** Reconciles every master item's book balance, shows book and usable reorder exceptions, proposes vendor-grouped POs considering outstanding supply, structures messages and compares quotes with human review, and manages the request → stock check → approval → issue or procurement → receipt workflow with an audit trail. The Level 5 [one-page roadmap](docs/ROADMAP.md) describes the next three months.

**How to run:** Node.js 20+; `npm ci && npm run build`. For a local synthetic demonstration, run `node qa/demo-server.mjs` and open http://127.0.0.1:3100. Accounts: manager, stores, scientist, purchasing or reviewer at example.invalid; password `synthetic-only` (local fixture only, never a production credential). Restart to reset. For production configuration use `.env.example` and `supabase/schema.sql` in a private, dedicated workspace; assign invited users through Supabase. Never commit keys or assessment data.

**Scope:** Stores and purchase workflows first; [scope and acceptance priorities](docs/SCOPE.md). Project readiness is a limited preview; company-wide integrations remain in the roadmap.

**Levels:** 1–5 implemented in scope; authenticated production role walkthrough and actual screen recording remain submission checks. Read [verification evidence](docs/VERIFICATION.md) and [walkthrough checklist](docs/SUBMISSION.md).

**Assumptions and limits:** Book balances follow recorded movements; discrepancies and unverified/expired lots cannot be treated as freely issuable. Historical rates are indicative, 18% GST is used for comparable quotations, and freight/grade/lead time are verified before approval. Original source issues are retained and documented in the private Data Exceptions report. Reviewed v3 extraction results are replayed from a versioned cache; v4 live extraction uses literal source evidence and deterministic conversions. New inputs require an approved provider and human confirmation. The pilot does not reconstruct unavailable historical lot allocations, forecast demand, automate external purchasing, or integrate partner systems. The full historical ledger is not yet loaded into the production workspace.

**AI transparency:** [Assessment prompts](lib/legacy-prompts.js), [live prompts and validation](lib/extraction.js), [AI evidence](docs/AI-EVIDENCE.md) and [recording plan](docs/SUBMISSION.md). No fabricated results; private chat evidence should be submitted only to authorized evaluators.

**Role selector:** Public visitors can switch roles and run workflows against their own snapshot copy. Public persona IDs are distinct to demonstrate separate-person approval; staff retain their actual identity and normal approval rules. The public endpoint never writes operational records to the original or snapshot database. The optional synthetic AI demo caches fictional output separately in the assessment AI cache.
