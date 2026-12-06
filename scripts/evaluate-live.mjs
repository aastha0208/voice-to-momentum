import { readFile, writeFile } from "node:fs/promises";
import { encodeCsv } from "../src/frontend/csv.js";
import { analyze } from "../src/worker/analyze.js";
import { decisionRequest, destination, needsReview } from "../src/worker/routing.js";

const key = process.env.TYPESAFE_API_KEY?.trim();
if (!key) throw new Error("Set TYPESAFE_API_KEY for this process before running the evaluation.");

const model = "jev-1.14.0";
const config = {
  cats: [
    ["New request", "Product discovery"],
    ["Enhancement", "Product discovery"],
    ["Bug", "Engineering triage"],
    ["Complaint", "Customer success"],
    ["Question", "Support"],
    ["Praise", "Customer success"],
    ["Unclear", "Human review"],
  ],
  areas: ["Reporting", "Integrations", "Access & permissions", "Billing", "Other / unclear"],
  threshold: 0.8,
};

const rows = [[
  "example_id", "model", "expected_category", "actual_category", "expected_area",
  "actual_area", "expected_impact", "actual_impact", "expected_followup",
  "actual_followup_probability", "category_confidence", "threshold", "needs_review", "route",
]];
const totals = { category: 0, area: 0, impact: 0, followup: 0, followupLabeled: 0, review: 0 };

for (const file of ["synthetic-feedback.json", "additional-feedback.json"]) {
  const examples = JSON.parse(await readFile(new URL(`../examples/${file}`, import.meta.url), "utf8"));
  const request = new Request("http://localhost/api/analyze", {
    method: "POST",
    body: JSON.stringify({ key, model, ...decisionRequest(examples.map(({ excerpt }) => excerpt), config) }),
  });
  const response = await analyze(request);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  if (result.model !== model) throw new Error(`Requested ${model}, received ${result.model}.`);

  for (const [index, { id, expected }] of examples.entries()) {
    const category = result.answers[`category_${index}`];
    const actual = {
      category: category?.choice,
      confidence: category?.confidence,
      area: result.answers[`area_${index}`]?.choice,
      impact: result.answers[`impact_${index}`]?.choice,
      followup: result.answers[`followup_${index}`]?.noul,
    };
    if (!config.cats.some(([name]) => name === actual.category) ||
        !config.areas.includes(actual.area) || typeof actual.impact !== "string" ||
        ![actual.confidence, actual.followup].every((value) => Number.isFinite(value) && value >= 0 && value <= 1)) {
      throw new Error(`Incomplete or invalid decisions for ${id}.`);
    }
    const review = needsReview(actual, config);
    totals.category += Number(actual.category === expected.category);
    totals.area += Number(actual.area === expected.product_area);
    totals.impact += Number(actual.impact === expected.impact);
    totals.review += Number(review);
    if (typeof expected.followup_needed === "boolean") {
      totals.followupLabeled++;
      totals.followup += Number((actual.followup > 0.5) === expected.followup_needed);
    }
    rows.push([
      id, result.model, expected.category, actual.category, expected.product_area, actual.area,
      expected.impact, actual.impact, expected.followup_needed ?? "", actual.followup,
      actual.confidence, config.threshold, review, destination(actual, config),
    ]);
  }
}

await writeFile(new URL("../examples/live-evaluation-results.csv", import.meta.url), encodeCsv(rows) + "\r\n", { flag: "wx" });
console.log(JSON.stringify({ model, examples: rows.length - 1, ...totals }, null, 2));
