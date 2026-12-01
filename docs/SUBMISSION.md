# Submission and walkthrough checklist

## Submission materials
- Application: privately supplied expiring evaluator link; opens the real dashboard without a login screen. Staff access: https://labstock-os.vercel.app/admin.html. Do not publish the evaluator link.
- One-page README: ../README.md. Level 5: ROADMAP.md.
- Private data issues: Data Exceptions page and separately supplied report; original source unchanged.
- Exact runtime prompts: ../lib/legacy-prompts.js (reviewed assessment replay), ../lib/extraction.js (live v4). These are actual source prompts; not an invented conversation transcript. Save the actual project chat export privately if requested.
- Verification: VERIFICATION.md and Vercel build logs; automated checks do not substitute for a human walkthrough.

## Five-minute screen recording plan (not a recording)
0:00–0:30 — Open the deployed app, identify role, show the authorized role selector, explain the problem and source date.
0:30–1:20 — Inventory: all master items, book reorder filter, units, held/verified stock; open a discrepancy and explain how original records were preserved.
1:20–2:00 — Procurement: grouped vendor recommendations, expected arrival and overdue open orders; explain the quantity and timing rationale.
2:00–3:00 — AI-assisted entry: replay assessment requests twice and quotes twice; compare output/key and show prompts, provenance and human-check flags. Do not send confidential inputs to a new provider.
3:00–4:30 — On an isolated synthetic workspace, demonstrate request, approval, issue, draft PO, separate approval, receipt and stock update; show rejected duplicate and audit. Do not execute test transactions in the real assessment workspace.
4:30–5:00 — Show roadmap, caveats and next actions.

## Final access gate
Provide the evaluator the private read-only link or a separately authorized staff account; never share a public URL that exposes the source or business records. Do not post credentials in the repository. Verify role permissions, repeatability, refresh persistence and browser behavior before claiming the full live workflow. Record and share only with the authorized assessment team. No live walkthrough or video is claimed here.
