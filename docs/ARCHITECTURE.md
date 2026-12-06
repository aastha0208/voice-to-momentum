# Architecture

Voice to Momentum runs with Node.js 20+ and no package dependencies. The build script packages frontend assets and server modules into `dist/server/`. The Node adapter and Cloudflare Worker use the same entry point. A separate static build serves Demo mode from `dist/demo/`.

| Module | Responsibility |
| --- | --- |
| `src/frontend/index.html`, `styles.css`, `app.js` | Layout, styles, session state and review |
| `src/frontend/uploads.js`, `upload-ui.js`, `csv.js` | File validation, preview and selection, CSV parsing and export |
| `src/worker/routing.js` | Shared decision definitions, demo heuristics and destination mapping |
| `src/worker/index.js` | Serves frontend assets and dispatches API requests |
| `src/worker/analyze.js` | Validates requests and calls TypeSafe |

## Data flow

1. Paste feedback or open a local TXT, MD or CSV file up to 500 KB. The browser previews transcript text and detected items, or CSV headers, row count and sample rows.
2. Choose a CSV feedback column or transcript excerpts and select up to 15 items. Multiline CSV values stay together. The transcript splitter uses paragraphs, speaker turns, timestamps, headings and bullets.
3. Demo evaluates selected excerpts locally. Live sends those excerpts as shared `state.excerpts` and four typed questions per item through `POST /api/analyze`. The Worker reads a bounded request body and forwards it to TypeSafe with a 45-second timeout. Raw files stay in the browser.
4. The browser validates the response fields, renders review state and applies the category-to-destination rules. A human can correct the category, approve or reopen review, and export a UTF-8 CSV. Approval records a routing decision.
5. Only preferences are saved in browser storage. Refreshing or clearing the conversation discards preview and results.

Live uses the same reviewed excerpts as Demo. Model-assisted extraction of source quotes is a future option. The first release keeps transcript selection deterministic and visible to the reviewer.
