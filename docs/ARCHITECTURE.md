# Architecture

Voice To Momentum runs with Node.js 20+ and no package dependencies. The build script packages frontend assets and server modules into `dist/server/`. The Node adapter and Cloudflare Worker use the same generated entry point. The optional static build emits a Demo-only site in `dist/demo/`.

| Module | Responsibility |
| --- | --- |
| `src/frontend/index.html`, `styles.css`, `app.js` | Layout, styles, session state and review |
| `src/frontend/uploads.js`, `upload-ui.js`, `csv.js` | File validation, preview and selection, CSV parsing and export |
| `src/worker/routing.js` | Shared decision definitions, demo heuristics and destination mapping |
| `src/worker/index.js` | Serves frontend assets and dispatches API requests |
| `src/worker/analyze.js` | Validates requests and calls TypeSafe |

## Data flow

1. Paste feedback or open a local TXT, MD or CSV file up to 500 KB. The browser previews transcript text and detected items, or CSV headers, row count and sample rows.
2. Choose a CSV feedback column or transcript excerpts and select up to 15 items. Multiline CSV values stay together. The transcript splitter uses paragraphs, speaker turns, timestamps and bullets. Markdown headings written with `#` mark section breaks and stay visible in the raw preview.
3. Demo evaluates selected excerpts locally. Live sends those excerpts as shared `state.excerpts` and four typed questions per item through `POST /api/analyze`. The Worker caps the request body at 150 KB and forwards valid requests to TypeSafe with a 45-second timeout. Raw files stay in the browser.
4. The browser validates the response fields, renders review state and applies the category-to-destination rules. A human can correct the category, approve or reopen review, and export a UTF-8 CSV with a byte-order mark for Excel. Approval records a routing decision.
5. Only preferences are saved in browser storage. Refreshing or clearing the conversation discards preview and results.

Live and Demo take the same reviewed excerpts. The browser uses deterministic rules to suggest transcript boundaries, and the reviewer chooses which items enter analysis.

## Model and routing boundary

Live mode builds three `choice` questions per excerpt for category, product area, and impact, plus a `noul` question for follow-up probability. The category and area choices come from workspace configuration. The browser uses the answers to apply category confidence, unclear-category and follow-up review rules, then maps the category to a configured destination. Review decisions and routing are application state.

Jev provides these question types as part of its API. An integration with a general-purpose model could use structured outputs and translate them into the same decision fields. The provider-specific work is constructing questions and interpreting answers. The review rules, corrections and CSV export can operate on the resulting rows.

A Live analysis sends one request with shared excerpts and up to 60 questions. TypeSafe bills input tokens for the shared excerpts and the questions, and output tokens are free. Threshold changes and approvals reuse the current answers in the browser. [TypeSafe pricing](https://typesafe.ai/pricing)
