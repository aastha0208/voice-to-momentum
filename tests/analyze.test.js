import assert from "node:assert/strict";
import { test } from "node:test";
import { createWorker } from "../src/worker/index.js";
import { destination, questions } from "../src/worker/routing.js";
import { encodeCsv, parseCsv } from "../src/frontend/csv.js";
import { inspectUpload } from "../src/frontend/uploads.js";

const origin = "https://example.test";
const config = {
  threshold: 0.8,
  cats: [
    ["Bug", "Engineering triage"],
    ["Unclear", "Human review"],
  ],
  areas: ["Integrations", "Other / unclear"],
};
const excerpt =
  "The integration returns error 500.\n\nOur checkout is blocked.";
const payload = {
  key: "test-key",
  model: "jev-test",
  state: { excerpts: [excerpt] },
  questions: questions([excerpt], config),
};
const post = (body) =>
  new Request(origin + "/api/analyze", { method: "POST", body });
const mock = {
  model: "jev-test",
  answers: {
    category_0: { choice: "Bug", confidence: 1 },
    area_0: { choice: "Integrations" },
    impact_0: { choice: "Workflow blocked" },
    followup_0: { noul: 0.88 },
  },
};

test("uploaded multiline item survives live proxy, routing and approved CSV", async () => {
  const input = inspectUpload("csv", encodeCsv([["Feedback"], [excerpt]]));
  const worker = createWorker(
    {},
    {
      fetchImpl: async (url, init) => {
        assert.equal(url, "https://api.typesafe.ai/v1/systemone");
        assert.equal(init.headers.Authorization, "Bearer test-key");
        assert.deepEqual(JSON.parse(init.body), {
          model: payload.model,
          state: payload.state,
          questions: payload.questions,
        });
        return Response.json(mock);
      },
    },
  );
  const result = await worker.fetch(
    post(
      JSON.stringify({ ...payload, state: { excerpts: [input.rows[0][0]] } }),
    ),
  );
  assert.equal(result.status, 200);
  const { answers, model } = await result.json();
  const row = {
    category: answers.category_0.choice,
    confidence: answers.category_0.confidence,
    followup: answers.followup_0.noul,
  };
  assert.equal(destination(row, config), "Human review");
  const csv = encodeCsv([
    [excerpt, destination({ ...row, approved: true }, config), model, true],
  ]);
  assert.deepEqual(parseCsv(csv), [
    [excerpt, "Engineering triage", "jev-test", "true"],
  ]);
});

test("invalid, oversized and non-POST requests stay local", async () => {
  const worker = createWorker(
    {},
    { fetchImpl: () => assert.fail("Unexpected provider call") },
  );
  assert.equal(
    (await worker.fetch(new Request(origin + "/api/analyze"))).status,
    405,
  );
  assert.equal((await worker.fetch(post("null"))).status, 400);
  assert.equal((await worker.fetch(post("{"))).status, 400);
  assert.equal(
    (
      await worker.fetch(
        post(JSON.stringify({ ...payload, state: { excerpts: [42] } })),
      )
    ).status,
    400,
  );
  assert.equal((await worker.fetch(post("é".repeat(80_000)))).status, 413);
});

test("reports provider errors, invalid responses and timeouts", async () => {
  const responses = [
    {
      fetchImpl: () => new Response(null, { status: 402 }),
      status: 502,
      message: /insufficient credits/,
    },
    {
      fetchImpl: () => Response.json({ model: "invalid" }),
      status: 502,
      message: /invalid analysis response/,
    },
    {
      timeoutMs: 1,
      fetchImpl: async (_url, { signal }) => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        throw signal.reason;
      },
      status: 504,
      message: /timed out/,
    },
  ];
  for (const { status, message, ...options } of responses) {
    const result = await createWorker({}, options).fetch(
      post(JSON.stringify(payload)),
    );
    assert.equal(result.status, status);
    assert.match((await result.json()).error, message);
  }
});
