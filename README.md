# NuSynth Intelligence — R&D Operations Control Tower

**Assessment submission | Snapshot: 1 December 2026**

**Open:** https://labstock-os.vercel.app — actual assessment snapshot, no login. All five roles are selectable; each browser tab owns its isolated operational session. Refresh preserves that session; Reset session restores the baseline. Reviewed AI replay is available; arbitrary live AI input and real operational writes require staff sign-in at https://labstock-os.vercel.app/admin.html. The original private workspace remains protected.

**What it does:** Reconciles every master item's book balance, shows book and usable reorder exceptions, proposes vendor-grouped POs considering outstanding supply, structures messages and compares quotes with human review, and manages the request → stock check → approval → issue or procurement → receipt workflow with an audit trail. The Level 5 [one-page roadmap](docs/ROADMAP.md) describes the next three months.

[Assessment guide, one-page plan, prompts and row-level reproduction](https://labstock-os.vercel.app/assessment-guide.html)

**Three decisions in the 1 December review**
 
- **Chase** the overdue 50 L acetone balance on PO-26-067 before committing cash to another order. Record the supplier’s revised date.
- **Hold** the 65 g Pd/C balance. Usable stock is zero. Check the scientist’s deadline against incoming supply before promising an issue.
- **Count** DCM. GRN-0019 records 500 L against 50 L on PO-26-019. At ₹112/L, the 450 L difference represents ₹50,400 of disputed inventory. The PO-supported estimate is 29.5 L. Stores records a physical lot count and an independent approver releases the adjustment.

**How to run:** Node.js 20+; `npm ci && npm run build`. For a local synthetic demonstration, run `node qa/demo-server.mjs` and open http://127.0.0.1:3100. Accounts: manager, stores, scientist, purchasing or reviewer at example.invalid; password `synthetic-only` (local fixture only, never a production credential). Restart to reset. For production configuration use `.env.example` and `supabase/schema.sql` in a private, dedicated workspace; assign invited users through Supabase. Never commit keys or assessment data.

**Levels:** 1–5 implemented in scope; authenticated production role walkthrough and actual screen recording remain submission checks. Read [verification evidence](docs/VERIFICATION.md) and [walkthrough checklist](docs/SUBMISSION.md).

**Assumptions and limits:** Book balances follow recorded movements; discrepancies and unverified/expired lots cannot be treated as freely issuable. Historical rates are indicative, 18% GST is used for comparable quotations, and freight/grade/lead time are verified before approval. Original source issues are retained and documented in the private Data Exceptions report. Reviewed v3 extraction results are replayed from a versioned cache; v4 live extraction uses literal source evidence and deterministic conversions. New inputs require an approved provider and human confirmation. The pilot does not reconstruct unavailable historical lot allocations, forecast demand, automate external purchasing, or integrate partner systems. Inventory opens the December assessment’s workbook movements on demand. Data Exceptions compares the 1,002-row workbook replay through 30 November with the assessment opening position and preserves earlier snapshot differences and lists unmatched movements. Purchase history shows the source register and monthly placed order values. Dated completions support supplier performance measurement.

**AI transparency:** [Assessment prompts](lib/legacy-prompts.js), [live prompts and validation](lib/extraction.js), [AI evidence and recording plan](docs/SUBMISSION.md). No fabricated results; private chat evidence should be submitted only to authorized evaluators.

**Role selector:** Public visitors can switch roles and run workflows against their own snapshot copy. Public persona IDs are distinct to demonstrate separate-person approval; staff retain their actual identity and normal approval rules. The public endpoint never writes to the original or snapshot database.
