# Submission and walkthrough checklist

## Submission materials
- Application: https://labstock-os.vercel.app — no-login actual-data snapshot, five role options and isolated visitor state; staff access at /admin.html.
- One-page README: ../README.md. Level 5: ROADMAP.md.
- Private data issues: Data Exceptions page and separately supplied report; original source unchanged.
- Exact runtime prompts: ../lib/legacy-prompts.js (reviewed assessment replay), ../lib/extraction.js (live v4). These are actual source prompts; not an invented conversation transcript. Save the actual project chat export privately if requested.
- Verification: VERIFICATION.md and Vercel build logs; automated checks do not substitute for a human walkthrough.

## Five-minute screen recording plan (not a recording)
Follow [scope priorities](SCOPE.md): show Levels 1–4 in order and the Level 5 roadmap, not a tour of every module.
0:00–0:30 — Open the deployed app, identify role, show the authorized role selector, explain the problem and source date.
0:30–1:20 — Inventory: all master items, book reorder filter, units, held/verified stock; open a discrepancy and explain how original records were preserved.
1:20–2:00 — Procurement: grouped vendor recommendations, expected arrival and overdue open orders; explain the quantity and timing rationale.
2:00–3:00 — AI-assisted entry: replay assessment requests twice and quotes twice; compare output/key and show prompts, provenance and human-check flags. Do not send confidential inputs to a new provider.
3:00–4:30 — On the isolated public assessment session, demonstrate request, approval, issue, draft PO, separate approval, receipt and stock update; show rejected duplicate and audit. Do not execute test transactions in the real assessment workspace.
4:30–5:00 — Show roadmap, caveats and next actions.

See [AI evidence walkthrough](AI-EVIDENCE.md) for the fictional live demonstration and repeatability checks. A real provider call is still a separate verification gate.

## Final access gate
The public assessment snapshot is enabled after the user's confirmation of permission to share the assessment data. Keep private staff data and credentials protected. Do not post credentials in the repository. Verify role permissions, repeatability, refresh persistence and browser behavior before claiming the full live workflow. Record and share only with the authorized assessment team. No live walkthrough or video is claimed here.
