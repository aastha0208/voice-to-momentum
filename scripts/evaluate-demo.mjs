import { readFile, writeFile } from "node:fs/promises";
import { demo, destination } from "../src/worker/routing.js";
import { encodeCsv } from "../src/frontend/csv.js";

async function readExample(name) {
  return JSON.parse(
    await readFile(new URL("../examples/" + name, import.meta.url), "utf8"),
  );
}

const examples = (
  await Promise.all(
    ["synthetic-feedback.json", "additional-feedback.json"].map(readExample),
  )
).flat();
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
  areas: [
    "Reporting",
    "Integrations",
    "Access & permissions",
    "Billing",
    "Other / unclear",
  ],
  threshold: 0.8,
};

const rows = [
  [
    "example_id",
    "mode",
    "expected_category",
    "actual_category",
    "expected_area",
    "actual_area",
    "expected_impact",
    "actual_impact",
    "route_before_review",
  ],
];
const correct = { category: 0, area: 0, impact: 0 };

for (const { id, excerpt, expected } of examples) {
  const actual = demo(excerpt, config);
  correct.category += Number(actual.category === expected.category);
  correct.area += Number(actual.area === expected.product_area);
  correct.impact += Number(actual.impact === expected.impact);
  rows.push([
    id,
    "Demo rules",
    expected.category,
    actual.category,
    expected.product_area,
    actual.area,
    expected.impact,
    actual.impact,
    destination(actual, config),
  ]);
}

await writeFile(
  new URL("../examples/evaluation-results.csv", import.meta.url),
  encodeCsv(rows).replaceAll("\r\n", "\n") + "\n",
);
console.log(
  `${examples.length} synthetic examples. Correct fields: ${JSON.stringify(correct)}.`,
);
