export function encodeCsv(rows) {
  const lines = rows.map((row) =>
    row
      .map((value) => {
        const text = String(value).replace(
          /^(?:[\t\r\n]|\s*[=+@-])/,
          (match) => "'" + match,
        );
        return '"' + text.replaceAll('"', '""') + '"';
      })
      .join(","),
  );
  return "\uFEFF" + lines.join("\r\n");
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  let closed = false;

  function endField() {
    row.push(field);
    field = "";
    closed = false;
  }

  function endRow() {
    endField();
    if (row.some((value) => value.trim())) rows.push(row);
    row = [];
  }

  text = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else {
        field += char;
      }
      continue;
    }
    if (char === ",") endField();
    else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[index + 1] === "\n") index++;
      endRow();
    } else if (char === '"' && !field && !closed) quoted = true;
    else if (closed || char === '"')
      throw new Error(
        "Invalid quotes in CSV. Check the source file and try again.",
      );
    else field += char;
  }
  if (quoted) throw new Error("The CSV ends inside a quoted field.");
  if (field || row.length || closed) endRow();
  return rows;
}
