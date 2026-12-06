import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { encodeCsv, parseCsv } from "../src/frontend/csv.js";
import { inspectUpload, validateFile } from "../src/frontend/uploads.js";
import { demo, destination } from "../src/worker/routing.js";

test("CSV supports escaped quotes, line breaks, commas, UTF-8 and formula-safe exports", () => {
  const row = ['café, "good"', "First\n\nSecond", " =2+2", "\tcmd"];
  const csv = encodeCsv([row]);
  assert.equal(Buffer.from(csv).subarray(0, 3).toString("hex"), "efbbbf");
  assert.deepEqual(parseCsv(csv), [
    [row[0], row[1], "'" + row[2], "'" + row[3]],
  ]);
  assert.throws(() => parseCsv('"unterminated'), /quoted field/);
  assert.throws(() => inspectUpload("csv", "one,two\nvalue"), /same number/);
});

test("validates file types and size", () => {
  assert.equal(validateFile({ name: "Example.CSV", size: 500_000 }), "csv");
  assert.throws(
    () => validateFile({ name: "Example.PDF", size: 8 }),
    /Choose a/,
  );
  assert.throws(() => validateFile({ name: "Example.txt", size: 0 }), /empty/);
  assert.throws(
    () => validateFile({ name: "Example.txt", size: 500_001 }),
    /500 KB/,
  );
});

test("Markdown headings separate excerpts without becoming feedback items", () => {
  const markdown = [
    "# Reporting feedback",
    "- Please let our team save dashboard filter presets.",
    "- The daily report shows a blank chart.",
    "## Workspace feedback",
    "- Where can I review pending invitations?",
    "- The dashboard feels a little off.",
  ].join("\r\n");
  assert.deepEqual(inspectUpload("md", markdown).excerpts, [
    "- Please let our team save dashboard filter presets.",
    "- The daily report shows a blank chart.",
    "- Where can I review pending invitations?",
    "- The dashboard feels a little off.",
  ]);
  assert.throws(() => inspectUpload("md", "# Heading only"), /No text found/);
});

test("sample CSV and transcript support demo triage through export", async () => {
  const config = {
    threshold: 0.8,
    cats: [["Bug", "Engineering triage"]],
    areas: ["Integrations", "Other / unclear"],
  };
  for (const [extension, name] of [
    ["csv", "sample-feedback.csv"],
    ["txt", "sample-call.txt"],
  ]) {
    const text = await readFile(
      new URL("../examples/" + name, import.meta.url),
      "utf8",
    );
    const preview = inspectUpload(extension, text);
    const excerpt = preview.rows
      ? preview.rows[0][preview.column]
      : preview.excerpts[0];
    const item = demo(excerpt, config);
    assert.equal(item.category, "Bug");
    assert.equal(item.impact, "Workflow blocked");
    assert.equal(destination(item, config), "Human review");
    assert.deepEqual(
      parseCsv(
        encodeCsv([
          [item.text, destination({ ...item, approved: true }, config)],
        ]),
      ),
      [[excerpt, "Engineering triage"]],
    );
  }
});
