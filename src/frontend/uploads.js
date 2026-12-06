import { parseCsv } from "./csv.js";

export const MAX_FILE_BYTES = 500_000;
export const MAX_ANALYSIS_ITEMS = 15;

export function validateFile(file) {
  const extension = file.name.split(".").pop().toLowerCase();
  if (!["txt", "md", "csv"].includes(extension))
    throw new Error("Choose a .txt, .md, or .csv file.");
  if (!file.size) throw new Error("This file is empty.");
  if (file.size > MAX_FILE_BYTES)
    throw new Error("Choose a file up to 500 KB.");
  return extension;
}

export function splitTranscript(text, { markdown = false } = {}) {
  const turns = [];
  let current = [];
  function finishTurn() {
    const quote = current.join("\n").trim();
    if (quote) turns.push(quote);
    current = [];
  }
  for (const line of text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")) {
    const heading = /^ {0,3}#{1,6}(?:\s|$)/.test(line);
    const startsItem =
      /^(?:\s*(?:[-*•]|\d+[.)])\s|\s*\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s|\s*[\p{L}][\p{L}\p{N} ._'’-]{0,30}:\s)/u;
    if (!line.trim() || heading || startsItem.test(line)) finishTurn();
    if (markdown && heading) continue;
    if (line.trim()) current.push(line);
  }
  finishTurn();
  return turns;
}

export function inspectUpload(extension, text) {
  if (extension !== "csv") {
    const excerpts = splitTranscript(text, { markdown: extension === "md" });
    if (!excerpts.length) throw new Error("No text found in this file.");
    return { excerpts };
  }

  const [headers, ...rows] = parseCsv(text);
  if (!headers || !rows.length)
    throw new Error("Use a CSV with a header and at least one feedback row.");
  if (rows.some((row) => row.length !== headers.length)) {
    throw new Error(
      "Each CSV row must have the same number of columns as the header.",
    );
  }
  const preferred = headers.findIndex((header) =>
    /^(feedback|excerpt|text|comment|transcript)$/i.test(header.trim()),
  );
  return { headers, rows, column: Math.max(0, preferred) };
}
