# Product requirements — release candidate 3

**PM decision (assistant acting as product manager, not an external employee review).** Based on the assessment and previously reviewed R&D-led specialty-chemical business model. Proposed controls need NuSynth process-owner validation; no actual internal budget/SOP is assumed.

**Prioritization:** [Assessment scope and acceptance gates](SCOPE.md) take precedence over optional product extensions.

**Objective:** help the lab obtain suitable material on time while avoiding duplicated spend, unsafe or unverified stock issues and manual reconciliation. Keep one simple operational interface, not a new ERP.

| Requirement | Persona | Business outcome | Acceptance IDs / delivery |
|---|---|---|---|
| Trusted source and stock | Stores | No silent conflict, verified physical reality | DATA-008; INV-003/004/006/007/009; BIZ-006/013. Conflicting input IDs quarantined; independent count approval; chemical issue from verified batch. |
| Record actual movement | Stores | Correct book vs usable; reduce waste | INV-008, PO-006/007/008; BIZ-007. Held returns, overdelivery held, split issue, PO remainder cancellation. |
| Prevent duplicate demand and false promises | Scientist, stores | Avoid over-reservation and retry duplication | REQ-004/006/007, PO-012. Free stock, overdue warning, stable submit IDs, aggregate demand. |
| Buy only when justified | Buyer, manager | Prevent unnecessary commitments, protect experiment deadline | PO-001/002/004/005/010/011/012, BIZ-003/004/012. Separate confirmed and draft supply, show urgency, optional safety buffer, pack warning, confirmed-offer fields, expiry and changed-stock/demand gate. |
| AI as assisted data entry | Stores, buyer, manager | Fewer manual entries without unsafe interpretation | AI-003/004/005/009/014/020 plus AI-021/022; BIZ-011. Source amount/unit/evidence, deterministic conversion, omission and duplicate warnings, strict action, literal price checks, role-specific review. New provider calls require approval. |
| Minimal master and login | Stores, manager | No unnecessary technical dependencies | OPS-001/003. Independent material registration; HttpOnly same-site access cookie, explicit expiry/logout. |

**Policy decisions:** hard block unauthorized approvals, unverified/expired batches and invalid source/receipt IDs. Warn on overdue delivery, missing source data, and potential duplicates; do not auto-merge. Require independent approval for material count corrections and spending. Record quantities that physically arrive even above the PO, with excess held. Keep procurement suggestions advisory; no automatic ordering. Show project demand, order amount and available terms; do not make up project budget or emergency spending limits. Reorder threshold and optional safety reserve are distinct.

**New BIZ cases:** BIZ-003 human confirmation (not automated grade qualification); BIZ-004 cost fields/visibility only (no budget gate or automatic emergency buy); BIZ-006 implemented; BIZ-007 split issue within approved quantity only; BIZ-011 external provider gate; BIZ-012 current confirmed quote validity; BIZ-013 verified legacy lot reconciliation. BIZ-005 handled partially via held receipts and independently approved physical count; linked supplier rejection/replacement is deferred. BIZ-001 documented manual emergency purchase procedure until spend authority established; BIZ-002 manual transfer evidence then later site integration; BIZ-008/009/010 partner ownership, project closure and invoice matching in roadmap; BIZ-014 requires company policy. OPS-002 browser import deferred: assisted import already exists.

**Success metrics (measure after pilot; not claimed savings):** request-to-issue time; approved spend versus actual quantity; duplicate PO/receipt incidents; physical count variance; late supply affecting project demand; percentage of AI rows requiring correction. Compare a baseline and pilot cohort, then decide whether to automate further.

**Release gates:** independent product-owner review, test actual role journeys and live Groq synthetic messages/quotes in isolated staging, concurrent writes, isolation, browser/mobile and failure recovery. Confirm company confidentiality, procurement and material disposition policies. No production push until user explicitly approves.
