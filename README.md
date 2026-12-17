# Voice To Momentum
**A product discovery and customer-feedback triage tool with AI-assisted classification, human review, and product routing.**

Voice To Momentum helps product teams turn customer feedback into decisions they can review and hand off. Paste feedback or upload a file, assess each excerpt against your team’s categories, and export the original wording alongside the proposed destination.

The product decision is to keep **interpretation, routing, and approval separate**. Jev assesses what the customer said. The app applies the team’s review and ownership rules. A reviewer can correct a category or approve a route. Destinations are routing labels recorded in the app and CSV.

## Quick start

You need Git and Node.js 20 or newer. There are no package dependencies to install.

```bash
git clone https://github.com/aastha0208/voice-to-momentum.git
cd voice-to-momentum
npm run dev
```

1. Open [http://localhost:3000](http://localhost:3000). Leave **Analysis mode** on **Demo · local keyword rules** to try the workflow without an API key.
2. Click **Discovery call**, then **Analyze conversation**. Each Demo result starts in human review.
3. In **Review & route**, correct a category or approve its route, then click **Export CSV** to save the results for Excel.

For your own feedback, paste one item per paragraph or upload a UTF-8 TXT, Markdown, or CSV file up to 500 KB. Try the [sample CSV](examples/sample-feedback.csv) or [sample transcript](examples/sample-call.txt). For CSV, choose the feedback column. In the upload preview, select up to 15 excerpts and click **Use selected excerpts** before analyzing. Markdown headings stay in the raw preview and serve as section breaks.

To try real model judgments, switch to **Live · Jev API**, enter your own TypeSafe API key in the app, and analyze a synthetic example. A successful run shows **Live Jev** and the model version. Live calls use your TypeSafe credits and send the selected text to TypeSafe. [Setup and troubleshooting](SETUP.md)

Stop the server with **Ctrl+C**. If port 3000 is busy, run `npm run dev -- --port 3001` and open [http://localhost:3001](http://localhost:3001).

## Why Jev?

A reviewer needs to know the feedback category, the product area, the impact the customer described, and whether more information is needed. Those judgments feed the same review workflow even when teams change their categories or ownership rules. I chose Jev because its API expresses those questions directly.

| Decision | General-purpose LLM with structured outputs | Jev in Voice To Momentum |
| --- | --- | --- |
| Define the output | The app supplies a schema for the fields and allowed values, plus instructions for how to interpret the excerpt. | The app defines three `choice` questions for category, area, and impact, plus a `noul` question for follow-up. Category and area choices come from the team’s settings. |
| Use uncertainty in review | The schema can carry uncertainty fields. The application still needs a reliable way to obtain and evaluate those signals. | Jev returns category confidence and a follow-up probability that the app can use as explicit review inputs. |
| Extend the workflow | A general-purpose model can also generate summaries, explanations, or draft responses within the same integration. | The integration stays focused on decisions. A provider change would require adapting the question and answer contract, while review and routing rules could carry over. |

This makes Jev a better architectural fit for the current workflow. The app gets the decision fields it needs, and a team can change a review threshold or destination without paying for another model call. The Live run below measures Jev against provisional labels. Comparative model quality remains unmeasured.

### Cost per analysis

A Live analysis sends shared excerpts and four questions per item in one request. TypeSafe bills the shared text once, plus the input tokens for the questions. Jev’s published rate is **$0.042 per million input tokens**, with free output. [TypeSafe pricing](https://typesafe.ai/pricing)

For comparison, OpenAI lists **$0.10 per million uncached input tokens** and **$0.50 per million output tokens** for GPT-6 Luna at standard rates. It supports structured outputs, making it a relevant general-purpose alternative. [GPT-6 Luna documentation and pricing](https://developers.openai.com/api/docs/models/gpt-6-luna)

Anthropic lists **$0.10 per million uncached input tokens** and **$0.50 per million output tokens** for Claude Haiku 5.5 on prompts up to 100,000 tokens. Haiku is designed for high-volume tasks such as classification and routing. [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

| Illustrative workload | Jev | GPT-6 Luna | Claude Haiku 5.5 |
| --- | ---: | ---: | ---: |
| 5,000 billable input tokens per analysis, with 1,000 billable output tokens for Luna and Haiku | $0.00021 | $0.00100 | $0.00100 |
| 1,000 analyses at those assumptions | $0.21 | $1.00 | $1.00 |

Under those assumptions, Jev’s estimated API charge is **79% lower** than either alternative. This is a list-price estimate using rates checked December 6, 2026. Actual cost depends on token counts, pricing tier, and retries. An end-to-end comparison would also count reviewer time and check whether the models produce decisions of comparable quality.

## How review and routing work

With the default Live review threshold of **80%**, an unapproved item goes to human review when category confidence is below that threshold, the category is `Unclear`, or follow-up probability exceeds **50%**. Otherwise, the app uses the category’s configured destination. A missing destination also sends the item to human review.

A reviewer can correct the category and approve a mapped destination. Changing or restoring a category clears approval. The app retains the original model confidence after an edit. Product area and impact remain read-only fields for the reviewer to inspect.

Raw upload files stay in the browser. Live mode sends selected excerpts and the decision questions to TypeSafe through the app server. Browser storage holds preferences. Refreshing or clearing the conversation discards the upload preview and results, so export any decisions you want to keep first. [Architecture and data flow](docs/ARCHITECTURE.md)

## What the evaluation showed

The same 16 synthetic examples were run through Demo rules and Live Jev 1.14.0. Counts below show agreement with provisional labels.

| Measure | Demo | Live Jev 1.14.0 |
| --- | ---: | ---: |
| Category | 14/16 | 14/16 |
| Product area | 12/16 | 16/16 |
| Impact | 15/16 | 15/16 |
| Follow-up | — | 8/10 labeled items |
| Sent to human review | 16/16 | 14/16 |

**All five Live items with a mismatch went to human review.** The policy surfaced those five cases while still asking a person to review most of the batch. The next evaluation should measure whether review volume can come down on a held-out set without more incorrect items bypassing review.

The run used synthetic examples and provisional labels. Review the method and mismatches in the [validation guide](docs/VALIDATION.md). Raw counts are available in the [Demo results](examples/evaluation-results.csv) and [Live results](examples/live-evaluation-results.csv).

## Repository guide

| Path | Purpose |
| --- | --- |
| [src/frontend/](src/frontend) | Browser UI, file preview, session state, and CSV import and export |
| [src/worker/](src/worker) | Jev request handling, asset serving, and shared routing rules |
| [scripts/](scripts) | Local server, build, and evaluation runners |
| [tests/](tests) | Upload, CSV, routing, and API contract checks |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Proposed improvements |

Run `npm run check` for the syntax check and test suite. Build instructions are in the [setup guide](SETUP.md).

## License

Voice To Momentum is licensed under the [MIT License](LICENSE).
