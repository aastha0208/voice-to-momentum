import assert from "node:assert/strict";
import { test } from "node:test";
import { destination, needsReview } from "../src/worker/routing.js";

const config = { threshold: 0.8, cats: [["Bug", "Engineering triage"]] };
const item = { category: "Bug", confidence: 0.8, followup: 0.5 };

test("threshold and follow-up comparisons are strict", () => {
  assert.equal(needsReview(item, config), false);
  assert.equal(needsReview({ ...item, confidence: 0.79 }, config), true);
  assert.equal(needsReview({ ...item, followup: 0.51 }, config), true);
});

test("demo, unclear and approved items use the expected destinations", () => {
  assert.equal(destination({ ...item, demo: true }, config), "Human review");
  assert.equal(
    destination({ ...item, category: "Unclear" }, config),
    "Human review",
  );
  assert.equal(
    destination({ ...item, category: "Other", approved: true }, config),
    "Human review",
  );
  assert.equal(
    destination({ ...item, followup: 0.88, approved: true }, config),
    "Engineering triage",
  );
});
