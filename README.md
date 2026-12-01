# NuSynth Intelligence — R&D Operations Control Tower

**Assessment submission | Snapshot: 1 December 2026**

**Open:** use the private, expiring evaluator link provided separately. It opens the actual assessment dashboard directly, with read-only access and reviewed AI replay; no email/password entry. Authorized Managers can open a separate short-lived private Manager link with all five roles and normal Supabase Auth session. Staff password sign-in remains at https://labstock-os.vercel.app/admin.html. The bare URL cannot disclose confidential data without an authorized session. Do not publish the evaluator link.

**What it does:** Reconciles every master item's book balance, shows book and usable reorder exceptions, proposes vendor-grouped POs considering outstanding supply, structures messages and compares quotes with human review, and manages the request → stock check → approval → issue or procurement → receipt workflow with an audit trail. The Level 5 [one-page roadmap](docs/ROADMAP.md) describes the next three months.

**How to run:** Node.js 20+; `npm ci && npm run build`. For a local synthetic demonstration, run `node qa/demo-server.mjs` and open http://127.0.0.1:3100. Accounts: manager, stores, scientist, purchasing or reviewer at example.invalid; password `synthetic-only` (local fixture only, never a production credential). Restart to reset. For production configuration use `.env.example` and `supabase/schema.sql` in a private, dedicated workspace; assign invited users through Supabase. Never commit keys or assessment data.

**Levels:** 1–5 implemented in scope; authenticated production role walkthrough and actual screen recording remain submission checks. Read [verification evidence](docs/VERIFICATION.md) and [walkthrough checklist](docs/SUBMISSION.md).

**Assumptions and limits:** Book balances follow recorded movements; discrepancies and unverified/expired lots cannot be treated as freely issuable. Historical rates are indicative, 18% GST is used for comparable quotations, and freight/grade/lead time are verified before approval. Original source issues are retained and documented in the private Data Exceptions report. Reviewed v3 extraction results are replayed from a versioned cache; v4 live extraction uses literal source evidence and deterministic conversions. New inputs require an approved provider and human confirmation. The pilot does not reconstruct unavailable historical lot allocations, forecast demand, automate external purchasing, or integrate partner systems. The full historical ledger is not yet loaded into the production workspace.

**AI transparency:** [Assessment prompts](lib/legacy-prompts.js), [live prompts and validation](lib/extraction.js), [AI evidence and recording plan](docs/SUBMISSION.md). No fabricated results; private chat evidence should be submitted only to authorized evaluators.

**Private role selector:** An explicitly authorized manager can switch Scientist, Stores, Purchasing, Approver and Reviewer roles in the header. All actions affect the real workspace; identity and independent approval requirements remain unchanged. No public demonstration endpoint is deployed.
