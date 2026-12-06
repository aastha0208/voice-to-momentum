# Validation plan

## Current evidence

Browser demo flow was exercised during initial development. Syntax/build checks, mocked API forwarding, routing threshold/approval rules, clear/reset behavior, category restoration and separate product-area rendering have been checked. The maintainer also exercised Live mode with a real Jev API key and reported CSV encoding and conversation reset issues that were fixed. A measured evaluation against human-reviewed labels is pending.

## Current upload and Demo checks

- `npm run check` covers parsing, CSV encoding, routing, the API contract and mocked provider failures.
- `node scripts/evaluate-demo.mjs` regenerates the results CSV for 16 synthetic examples. Demo matched 14 category labels, 12 area labels and 15 impact labels. All 16 started in human review. Some labels are provisional and this is a smoke set, not an independent accuracy benchmark.
- Both sample formats went through preview, selection, classification, review approval and CSV export in a simulated browser DOM. Live results for these checks were mocked. The earlier pre-upload version processed one live synthetic bug end to end with Jev 1.14.0.

## First evaluation

1. Review provisional labels in `examples/synthetic-feedback.json`. Change them before running Jev if needed.
2. Make category definitions unambiguous; do not force a definitive answer where evidence is insufficient.
3. Run a development set in live mode with fixed settings and a versioned model.
4. Export original answers before any manual correction.
5. Record expected versus actual category, area, impact and follow-up decision, plus model and settings.
6. Inspect errors and adjust definitions; assess changes on fresh held-out examples.

`examples/evaluation-results.csv` records the Demo smoke set. Record actual live results separately. Follow-up probability is not directly a correctness score; choose an operational cutoff and compare to human labels.

## Report

- Correct classifications / labelled items, separately per field.
- Which categories were confused, including false bug reports and missed bugs.
- Review rate and incorrect items that bypass review.
- Repeated-run disagreement, latency and provider-reported token usage if captured.
- Dataset size, synthetic origin and ambiguity. No production-generalization claims.

Do not claim calibration from a handful of examples. Category confidence alone does not validate area or impact correctness. This app does not currently export all probability distributions or latency/token measurements.

## Routing checks

- Demo always starts in review; threshold disabled.
- Live category confidence .85, follow-up .1: route at .80; review at .90.
- Follow-up .65 still requires review even with category confidence .95.
- Unclear requires review.
- Approval routes a clear mapped category; reopening restores review logic.
- Editing/restoring category clears approval; restore returns the original after multiple edits.
- CSV route/approval should match the table.

## Meaningful changes

Change recurring work into an explicit workflow blockage: impact should respond. Paraphrase without changing meaning: classifications should usually remain stable. Include irrelevant text, missing context and instructions embedded inside excerpts. Record failures rather than assuming prompt-injection instructions guarantee protection.
