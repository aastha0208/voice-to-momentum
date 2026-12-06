const MAX_BYTES = 150_000;
const MAX_ITEMS = 15;
const TIMEOUT_MS = 45_000;
const PROVIDER = "https://api.typesafe.ai/v1/systemone";
const headers = { "Cache-Control": "no-store" };

function error(message, status) {
  return Response.json({ error: message }, { status, headers });
}

async function readBody(request) {
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return null;
  if (!request.body) throw new SyntaxError("Missing body");
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  return { text: text + decoder.decode() };
}

function validPayload(body) {
  const excerpts = body?.state?.excerpts;
  const questions = body?.questions;
  return (
    typeof body?.key === "string" &&
    body.key.trim() &&
    (body.model === undefined || typeof body.model === "string") &&
    Array.isArray(excerpts) &&
    excerpts.length >= 1 &&
    excerpts.length <= MAX_ITEMS &&
    excerpts.every(
      (excerpt) => typeof excerpt === "string" && excerpt.trim(),
    ) &&
    questions &&
    typeof questions === "object" &&
    !Array.isArray(questions) &&
    Object.keys(questions).length >= 1 &&
    Object.keys(questions).length <= MAX_ITEMS * 4
  );
}

export async function analyze(
  request,
  { fetchImpl = globalThis.fetch, timeoutMs = TIMEOUT_MS } = {},
) {
  if (request.method !== "POST") return error("Method not allowed", 405);
  let body;
  try {
    const result = await readBody(request);
    if (!result) return error("Request too large", 413);
    body = JSON.parse(result.text);
  } catch {
    return error("Invalid JSON request", 400);
  }
  if (!validPayload(body)) return error("Invalid analysis request", 400);

  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetchImpl(PROVIDER, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + body.key.trim(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: body.model?.trim() || "jev-latest",
        state: body.state,
        questions: body.questions,
      }),
      signal,
    });
    if (!response.ok) {
      const messages = {
        401: "TypeSafe rejected this API key.",
        402: "TypeSafe reported insufficient credits. Check your balance.",
        429: "TypeSafe rate limit reached. Try again later.",
      };
      return error(
        messages[response.status] ||
          `TypeSafe request failed (${response.status}). Check your model and configuration.`,
        502,
      );
    }
    const result = await response.json();
    if (
      !result?.answers ||
      typeof result.answers !== "object" ||
      Array.isArray(result.answers) ||
      typeof result.model !== "string"
    ) {
      return error("TypeSafe returned an invalid analysis response.", 502);
    }
    return Response.json(result, { headers });
  } catch {
    if (signal.aborted)
      return error(
        "The Jev request timed out. Try again with fewer excerpts.",
        504,
      );
    return error(
      "Could not complete the Jev request. Check your connection and try again.",
      502,
    );
  }
}
