# AI implementation and assessment evidence

## Evaluator walkthrough
1. Select Stores, open AI-assisted entry, run the assessment batch. Review source messages, structured requests, uncertainties and prompt. Run identical input again; compare run ID and output. Import only into the isolated review queue.
2. Switch to Purchasing and run the four assessment quotes. Inspect normalized prices, tax, pack, lead time and review flags. Repeat the identical batch.
3. Select Try synthetic live AI for either mode. The provider receives only two fixed fictional records and a fictional master, never assessment data or arbitrary public text. The first uncached run calls the configured model; later runs replay its validated cache. The UI displays which occurred, exact prompt, input, output and independent predefined field checks. Failures remain visible; no accuracy claim is made from these small examples. Synthetic runs are read-only and cannot be imported into operations.
4. For arbitrary new input, use the authorized staff workspace only. Enable AI_LIVE_ENABLED after company approval of the provider. Use invented test inputs during the interview. Repeat the identical input to verify stable output and key.

## Setup
Configure AI_BASE_URL, AI_API_KEY and AI_MODEL on the server. Set AI_SYNTHETIC_DEMO_ENABLED=true to permit the fixed synthetic public demo independently of private live input. Explicit false disables it; if unset it inherits AI_LIVE_ENABLED. Public demo writes only synthetic output into the existing isolated assessment AI cache; it never writes operational records. The fixed input space limits cache keys; it is not a general public AI endpoint. If the provider is not configured or is unavailable, show the actual error rather than pretend to have run AI.

## Evidence boundaries
Automated tests use mocked providers and independent expected values; they do not prove real provider availability. The existing assessment replay is reviewed historical AI output, not a fresh model request. Capture an actual provider run, repeated output, and screen recording before representing live AI as verified. Do not export confidential data outside the authorized assessment team. No new provider, environment variables, database permissions or operational records are changed by this patch.
