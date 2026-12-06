import { inspectUpload, MAX_ANALYSIS_ITEMS, validateFile } from "./uploads.js";

export function bindUploads({ onUse, onRemove }) {
  const get = (id) => document.getElementById(id);
  const input = get("upload-file");
  const zone = get("dropzone");
  const preview = get("upload-preview");
  const column = get("feedback-column");
  const items = get("upload-items");
  const error = get("upload-error");
  let upload;
  let revision = 0;

  function reset() {
    revision++;
    upload = undefined;
    input.value = "";
    preview.hidden = true;
    get("raw-text").textContent = "";
    get("raw-preview").open = false;
    items.replaceChildren();
    get("csv-table").replaceChildren();
    error.textContent = "";
    delete zone.dataset.active;
  }

  function renderItems() {
    const excerpts = upload.rows
      ? upload.rows
          .map((row) => row[Number(column.value)])
          .filter((value) => value.trim())
      : upload.excerpts;
    const fragment = document.createDocumentFragment();
    for (const [index, excerpt] of excerpts.entries()) {
      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = index < MAX_ANALYSIS_ITEMS;
      checkbox.value = index;
      const content = document.createElement("span");
      content.textContent = excerpt;
      label.append(checkbox, content);
      fragment.append(label);
    }
    items.replaceChildren(fragment);
    upload.currentExcerpts = excerpts;
    get("use-upload").disabled = !excerpts.length;
    error.textContent = excerpts.length
      ? ""
      : "This column has no feedback to analyze.";
  }

  function renderCsv() {
    column.replaceChildren(
      ...upload.headers.map(
        (name, index) => new Option(name || `Column ${index + 1}`, index),
      ),
    );
    column.value = upload.column;
    const table = document.createElement("table");
    const heading = table.createTHead().insertRow();
    for (const [index, name] of upload.headers.entries()) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = name || `Column ${index + 1}`;
      heading.append(cell);
    }
    const body = table.createTBody();
    for (const values of upload.rows.slice(0, 4)) {
      const row = body.insertRow();
      for (const value of values) row.insertCell().textContent = value;
    }
    get("csv-table").replaceChildren(table);
  }

  async function load(file) {
    if (!file) return;
    reset();
    const current = revision;
    try {
      const extension = validateFile(file);
      const text = await file.text();
      if (current !== revision) return;
      upload = inspectUpload(extension, text);
      const isCsv = extension === "csv";
      get("csv-preview").hidden = !isCsv;
      get("raw-preview").hidden = isCsv;
      if (isCsv) renderCsv();
      else get("raw-text").textContent = text;
      const total = isCsv
        ? `${upload.rows.length} rows, ${upload.headers.length} columns`
        : `${upload.excerpts.length} detected excerpts`;
      get("upload-summary").textContent =
        `${file.name} · ${total}. Use up to ${MAX_ANALYSIS_ITEMS} excerpts per analysis.`;
      renderItems();
      preview.hidden = false;
    } catch (cause) {
      if (current === revision) error.textContent = cause.message;
    }
  }

  input.addEventListener("change", () => load(input.files[0]));
  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
    zone.dataset.active = "";
  });
  zone.addEventListener("dragleave", () => delete zone.dataset.active);
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    load(event.dataTransfer.files[0]);
  });
  column.addEventListener("change", renderItems);
  get("clear-upload").addEventListener("click", () => {
    reset();
    onRemove();
  });
  get("use-upload").addEventListener("click", () => {
    const selected = [...items.querySelectorAll("input:checked")].map(
      (input) => upload.currentExcerpts[Number(input.value)],
    );
    if (!selected.length || selected.length > MAX_ANALYSIS_ITEMS) {
      error.textContent = `Select between 1 and ${MAX_ANALYSIS_ITEMS} excerpts.`;
      return;
    }
    error.textContent = "";
    onUse(selected);
  });

  return { reset };
}
