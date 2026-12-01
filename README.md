# LabStock OS

Lightweight lab inventory, procurement and approval application. This private repository is intended for the reusable application code only.

## Setup status
- Dedicated Supabase project: labstock-os (Mumbai)
- Database schema provisioned; private assessment data and invited users have not been imported.
- Full application source is maintained in the separate LabStock_Scalable_Web_Code.zip package until its files are imported into this repository. This initialization commit is not a deployable application.

## Scope
Current stock and reorder alerts; vendor-grouped PO drafts; repeatable AI extraction of requests and quotes; controlled approvals, material issues and receipts; future company intelligence layer.

## Privacy
Do not commit the private seed ZIP, raw workbook, assessment exports, passwords or API secrets. Use server-only environment variables and invited accounts. No public raw-data access.

See the full application package for implementation, tests, setup instructions and roadmap.
