# Voice To Momentum

![Status: in progress](https://img.shields.io/badge/status-in%20progress-orange)

**Customer signals. Clear owners. Next steps.**

Turn customer feedback excerpts into reviewable, configurable triage decisions.

Voice To Momentum is a local app that uses Jev's typed judgments to help product teams triage customer feedback. Teams define feedback categories and destinations, inspect uncertainty, correct results, and export their decisions.

> **Status:** Working local app. Demo mode and routing have been tested, and a Live Jev run on 16 synthetic examples is documented below.

## Quick start

You need Git and **Node.js 20 or newer**. The app has no package dependencies.

```bash
git clone https://github.com/aastha0208/voice-to-momentum.git
cd voice-to-momentum
npm run dev
```

1. Open [http://localhost:3000](http://localhost:3000) while the server is running.
2. Leave **Analysis mode** on **Demo · local keyword rules**. Demo runs without an API key.
3. Click **Discovery call**, then **Analyze conversation**. In **Review & route**, you can correct a category, approve a route, and click **Export CSV** to save the results.

Stop the server with **Ctrl+C**. If port 3000 is busy, run `npm run dev -- --port 3001` and open [http://localhost:3001](http://localhost:3001).

### Analyze your own feedback

- **Paste text.** Put one feedback item in each paragraph, separated by a blank line.
- **Upload a file.** Choose a UTF-8 TXT, Markdown, or CSV file up to 500 KB. Try the [sample CSV](examples/sample-feedback.csv) or [sample transcript](examples/sample-call.txt). For CSV, choose the column that contains the feedback. Select up to 15 items and click **Use selected excerpts**.

Click **Analyze conversation** when the item counter shows the excerpts you want to review. Export any results you want to keep before refreshing or clicking **Clear conversation**.

### Use Live Jev

Set **Analysis mode** to **Live · Jev API**, enter your own TypeSafe API key in the app, and click **Analyze conversation**. A successful run shows **Live Jev** and the model version above the results. Live calls use your TypeSafe credits and send the selected text to TypeSafe. Try one of the synthetic examples for your first run.

See the [setup guide](SETUP.md) for API key setup and troubleshooting.

## Why build this?

Customer feedback arrives in different forms, while each team has its own categories and ownership rules. This project explores a configurable workflow where AI assesses the evidence and explicit application rules determine whether an item needs review or receives a destination.

It is a portfolio implementation of an existing product capability, not a claim to a new category. Built by Aastha Singh, with AI-assisted implementation.

## Why Jev?

Feedback triage combines interpreting what a customer said with applying a team’s ownership and review rules. Jev handles the first part through typed questions. The app defines the available categories and areas and asks for explicit impact and follow-up judgments. Code applies the review threshold and maps categories to the team’s configured destinations. Reviewers can correct a category or approve a route.

A general-purpose LLM with structured outputs could support the same design. Jev exposes choice and probability questions directly, so the integration uses those primitives. Switching providers would require translating the questions and answers while keeping the team’s review and routing rules in place.

The app sends the excerpts once in a single Live request with four questions per item. TypeSafe bills the shared input once plus the input tokens for the questions, with no output-token charge. Changing a review threshold, correcting a category, or approving a route runs locally without another model call. See [TypeSafe pricing](https://typesafe.ai/pricing) for the current rate.

## What you can do

- Paste up to 15 feedback excerpts, separated by blank lines.
- Upload a TXT, Markdown or CSV file up to 500 KB, preview its contents, and select up to 15 excerpts for triage.
- Customize categories, destinations, and product areas.
- Assess feedback category, product area, explicit impact, and follow-up need.
- Inspect the question contract sent to Jev.
- Review routing reasons; approve a route or reopen review.
- Correct a category and restore the original result.
- Clear the conversation and results, or export an Excel-compatible UTF-8 CSV.

## Two distinct modes

| Mode | Assessment | Usage cost |
| --- | --- | --- |
| Demo | Local keyword heuristics; no model probabilities | No Jev charges |
| Live | Jev API request using your key | TypeSafe bills input tokens |

Demo is an interface demonstration, not a simulation of Jev's reasoning or accuracy. Custom category names may not work meaningfully with its fixed keyword rules. Live failures are displayed, never silently replaced with demo outputs.

## How it works

```mermaid
flowchart TD
  A["Excerpts and configuration"] --> B{"Mode"}
  B -->|Demo| C["Local keyword rules"]
  B -->|Live| D["Server calls Jev"]
  D --> E["Category, area, impact, follow-up"]
  E --> F{"Review conditions"}
  C --> G["Human review"]
  F -->|Any apply| G
  F -->|None apply| H["Configured destination"]
  G --> I["Human correction and approval"]
  I --> H
  H --> J["CSV export"]
```

Jev uses `choice` for category, product area and impact, and `noul` for follow-up probability. The current app does not use Jev's `score` primitive.

## Routing policy

An unapproved item requires review when any of these apply:

1. It came from Demo mode.
2. Category confidence is below the configured threshold.
3. Category is `Unclear`.
4. Follow-up probability is above 0.5.

Otherwise, category maps to its configured destination. Missing destination mappings fall back to Human review. Impact and product-area confidence do **not** currently gate routing. Threshold changes affect existing results without a new API call.

Human approval overrides the review conditions. An unclear or unmapped category must first be corrected. Changing or restoring a category clears approval. Routing assigns a label only: no ticket is created and no external team is notified.

## Evidence and limitations

- Pasted input treats each paragraph as one item. Uploads use the selected CSV column or deterministic transcript boundaries. Review the proposed items before running analysis.
- Impact is a fixed rubric: Not stated, Minor friction, Repeated effort, Workflow blocked.
- Custom categories have names and destinations, not editable detailed definitions yet.
- Only categories are editable in results; product areas and impact are read-only outputs.
- Source excerpts are preserved, but field-level evidence spans and generated rationales are not extracted.
- A model probability is not proof of correctness. Default thresholds are not validated.
- Editing a category retains the original model confidence; it is not a new assessment of the edited category. Explicit approval is the human decision.
- Results do not retain a complete historical configuration snapshot. Export before changing configuration or starting another analysis.
- No transcript persistence, integrations, commitment verification, authentication implementation, or evaluation dashboard is included.

## Privacy

Preferences are saved in this browser's localStorage. The app does not persist notes, results or API keys. Live mode sends excerpts and question definitions through the server to TypeSafe; do not assume the hosting provider or TypeSafe has zero retention. The server does not explicitly log request payloads. The local server is for development, not a hardened public deployment.

## Repository guide

| Path | Purpose |
| --- | --- |
| `src/frontend/` | UI, file preview, browser state and CSV import/export |
| `src/worker/` | Request routing, Jev proxy and shared decision rules |
| `scripts/build-worker.mjs` | Builds the Node and Cloudflare Worker entry point and optionally a static demo |
| `scripts/local-server.mjs` | Node development adapter |
| `tests/` | Upload, CSV, routing, and analysis API checks |
| `examples/` | Synthetic excerpts and provisional expected labels |
| `docs/ARCHITECTURE.md` | Data flow and code responsibilities |
| `docs/VALIDATION.md` | Model validation and routing checks |
| `docs/ROADMAP.md` | Candidate next steps |

## Verification

Run `npm run check`. On a 16-item synthetic smoke set, [Demo mode](examples/evaluation-results.csv) matched 14 category, 12 product area, and 15 impact labels. All 16 items began in human review.

On the same examples, [Live Jev 1.14.0](examples/live-evaluation-results.csv) matched 14 category, 16 product area, and 15 impact labels. It matched 8 of 10 available follow-up labels and sent 14 of 16 items to human review. These are agreement counts against provisional labels from one synthetic run. See the [validation guide](docs/VALIDATION.md) for settings and mismatches.

Official references: [TypeSafe quick start](https://docs.typesafe.ai/introduction/quickstart), [model documentation](https://docs.typesafe.ai/models).

## License

No open-source license has been selected. Public visibility alone does not grant a general reuse license; choose one before presenting this as open-source software.
