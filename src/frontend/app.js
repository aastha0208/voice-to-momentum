import { needsReview, destination, questions, demo } from "./routing.js";
import { encodeCsv } from "./csv.js";
import { bindUploads } from "./upload-ui.js";
import { MAX_ANALYSIS_ITEMS } from "./uploads.js";

const $ = (id) => document.getElementById(id);
const defaults = [
  ["New request", "Product discovery"],
  ["Enhancement", "Product discovery"],
  ["Bug", "Engineering triage"],
  ["Complaint", "Customer success"],
  ["Question", "Support"],
  ["Praise", "Customer success"],
  ["Unclear", "Human review"],
];
let cats = defaults.map((x) => [...x]);
try {
  const v = JSON.parse(localStorage.getItem("desk-config"));
  if (v) {
    cats = v.cats;
    $("areas").value = v.areas;
    $("threshold").value = v.threshold;
  }
} catch {}
let rows = [];
let lastMode = "";
const samples = {
  discovery: [
    "Customer: Could you add scheduled exports? Our operations team spends two hours downloading reports every Friday. PM: We will investigate demand; no delivery date was committed.",
    "Customer: The reporting filters are useful, but please let us save filter presets. PM: I will take this into discovery.",
    "Customer: Your onboarding support has been excellent. Thank you for helping our team.",
  ],
  support: [
    "Customer: The integration returns error 500 on every request. Our checkout is blocked. Support: Engineering is investigating.",
    "Customer: Where can I download my invoice? Support: I will send instructions.",
    "Customer: I am disappointed that we have to repeat the same setup steps every week.",
  ],
  ambiguous: [
    "Customer: It would be nice if this worked differently.",
    "Customer: The dashboard is slow sometimes, but we have not measured how often.",
    "Agent: Your refund has been processed. Tool result: refund is queued for manager approval. No payment completion recorded.",
  ],
};
function esc(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function config() {
  return {
    cats: cats.map((x) => [x[0].trim(), x[1].trim()]),
    areas: $("areas")
      .value.split("\n")
      .map((x) => x.trim())
      .filter(Boolean),
    threshold: Number($("threshold").value) / 100,
  };
}
function editCats() {
  $("categories").innerHTML = cats
    .map(
      (x, i) =>
        '<div class="configrow"><input aria-label="Category ' +
        i +
        '" data-i="' +
        i +
        '" data-j="0" value="' +
        esc(x[0]) +
        '"><input aria-label="Destination ' +
        i +
        '" data-i="' +
        i +
        '" data-j="1" value="' +
        esc(x[1]) +
        '"><button aria-label="Remove category" data-remove="' +
        i +
        '">×</button></div>',
    )
    .join("");
}
$("categories").oninput = (e) => {
  if (e.target.dataset.i !== undefined)
    cats[+e.target.dataset.i][+e.target.dataset.j] = e.target.value;
};
$("categories").onclick = (e) => {
  if (e.target.dataset.remove !== undefined) {
    cats.splice(+e.target.dataset.remove, 1);
    editCats();
  }
};
$("add").onclick = () => {
  cats.push(["", ""]);
  editCats();
};
$("save").onclick = () => {
  localStorage.setItem(
    "desk-config",
    JSON.stringify({
      cats,
      areas: $("areas").value,
      threshold: $("threshold").value,
    }),
  );
  $("status").textContent = "Preferences saved in this browser.";
};
$("threshold").oninput = () => {
  $("thresholdval").textContent = $("threshold").value + "%";
  render();
};
$("mode").onchange = () => {
  const live = $("mode").value === "live";
  $("keybox").hidden = !live;
  $("threshold").disabled = !live;
  $("thresholdhint").textContent = live
    ? "Applies to existing live results immediately. Below-threshold confidence, an unclear category, or follow-up above 50% requires review. Default threshold is unvalidated."
    : "Demo has no model confidence. Every item starts in review; approve an item to assign its destination.";
  $("modehint").textContent = live
    ? "Live mode sends each excerpt and your category rubric to Jev. API failures are shown; results never silently fall back to demo."
    : "Demo runs locally using simple keyword rules. It is not Jev and does not produce model probabilities.";
};
let importedItems;
const notes = $("notes");
const uploads = bindUploads({
  onUse(excerpts) {
    importedItems = excerpts;
    notes.value = excerpts.join("\n\n");
    $("upload-selection").textContent =
      "Uploaded excerpts selected. Editing the text box switches to pasted-text input.";
    updateCount();
  },
  onRemove() {
    if (!importedItems) return;
    notes.value = "";
    notes.oninput();
  },
});
const items = () =>
  importedItems ??
  notes.value
    .split(/\n\s*\n/)
    .map((text) => text.trim())
    .filter(Boolean);

function updateCount() {
  $("count").textContent =
    `${items().length} item(s) · maximum ${MAX_ANALYSIS_ITEMS}`;
}

notes.oninput = () => {
  importedItems = undefined;
  $("upload-selection").textContent = "";
  updateCount();
};

document.querySelectorAll("[data-sample]").forEach(
  (b) =>
    (b.onclick = () => {
      $("notes").value = samples[b.dataset.sample].join("\n\n");
      $("notes").oninput();
    }),
);
const emptyResults = $("results").innerHTML;
function render() {
  const c = config();
  $("total").textContent = rows.length;
  const needs = (r) => needsReview(r, c);
  const route = (r) => destination(r, c);
  $("review").textContent = rows.filter(needs).length;
  $("teams").textContent = new Set(rows.map(route)).size;
  $("export").disabled = !rows.length;
  $("routing-note").hidden = !rows.length;
  $("review-note").hidden = !rows.length;
  $("contract-details").hidden = !rows.length;
  if (!rows.length) {
    $("results").innerHTML = emptyResults;
    return;
  }
  let visible = rows
    .map((r, i) => ({ ...r, i }))
    .filter((r) => $("filter").value !== "review" || needs(r));
  $("results").innerHTML =
    "<table><thead><tr><th>Source excerpt</th><th>Category</th><th>Product area</th><th>Impact</th><th>Review / route</th></tr></thead><tbody>" +
    visible
      .map(
        (r) =>
          "<tr><td>" +
          esc(r.text) +
          '</td><td><select aria-label="Correct category" data-row="' +
          r.i +
          '">' +
          [...new Set([...c.cats.map((x) => x[0]), r.category])]
            .map(
              (n) =>
                "<option " +
                (n === r.category ? "selected" : "") +
                ">" +
                esc(n) +
                "</option>",
            )
            .join("") +
          "</select>" +
          (r.corrected
            ? '<span class="pill">Edited by you</span> <button type="button" data-restore="' +
              r.i +
              '" style="font-size:12px;padding:5px 8px;margin-top:6px" title="Restore ' +
              esc(r.originalCategory) +
              '">Restore category</button><div class="muted">Original: ' +
              esc(r.originalCategory) +
              "</div>"
            : "") +
          '</td><td><span class="pill">' +
          esc(r.area) +
          "</span></td><td>" +
          esc(r.impact) +
          '<div class="muted">' +
          (r.demo
            ? "Demo rule output"
            : Math.round(r.confidence * 100) + "% category confidence") +
          '</div></td><td><span class="pill ' +
          (needs(r) ? "warn" : "") +
          '">' +
          esc(route(r)) +
          '</span><div class="muted" style="margin-top:8px">' +
          (r.approved
            ? "Approved by you"
            : r.demo
              ? "Demo: awaiting your review"
              : [
                  r.category === "Unclear" ? "Unclear category" : "",
                  r.confidence < c.threshold
                    ? "Below " + Math.round(c.threshold * 100) + "% threshold"
                    : "",
                  r.followup > 0.5
                    ? "Follow-up probability " +
                      Math.round(r.followup * 100) +
                      "%"
                    : "",
                ]
                  .filter(Boolean)
                  .join(" · ")) +
          '</div><button style="margin-top:8px;font-size:12px" data-approve="' +
          r.i +
          '">' +
          (r.approved ? "Reopen review" : "Approve route") +
          "</button></td></tr>",
      )
      .join("") +
    "</tbody></table>";
}
$("results").onchange = (e) => {
  if (e.target.dataset.row !== undefined) {
    const r = rows[+e.target.dataset.row];
    r.originalCategory ??= r.category;
    r.category = e.target.value;
    r.corrected = r.category !== r.originalCategory;
    r.approved = false;
    render();
  }
};
$("results").onclick = (e) => {
  if (e.target.dataset.restore !== undefined) {
    const r = rows[+e.target.dataset.restore];
    r.category = r.originalCategory;
    r.corrected = false;
    r.approved = false;
    $("status").textContent =
      "Original category restored. Review and routing recalculated.";
    render();
    return;
  }
  if (e.target.dataset.approve !== undefined) {
    const r = rows[+e.target.dataset.approve];
    if (
      !r.approved &&
      (!config().cats.some((x) => x[0] === r.category) ||
        r.category === "Unclear")
    ) {
      $("error").textContent =
        "Choose a clear category with a configured destination before approving.";
      return;
    }
    r.approved = !r.approved;
    $("error").textContent = "";
    render();
  }
};
$("filter").onchange = render;
function resetConversation() {
  uploads.reset();
  $("title").value = "";
  $("notes").value = "";
  rows = [];
  lastMode = "";
  $("notes").oninput();
  $("filter").value = "all";
  $("provenance").textContent = "Nothing analyzed yet";
  $("contract").textContent = "";
  $("contract-details").open = false;
  $("error").textContent = "";
  $("status").textContent = "";
  render();
}
$("clear").onclick = () => {
  resetConversation();
  $("status").textContent = "Conversation cleared.";
  $("notes").focus();
};
$("analyze").onclick = async () => {
  $("error").textContent = "";
  const texts = items(),
    c = config();
  if (!texts.length || texts.length > MAX_ANALYSIS_ITEMS) {
    $("error").textContent = "Provide between 1 and 15 feedback items.";
    return;
  }
  if (
    c.cats.length < 2 ||
    c.cats.some((x) => !x[0] || !x[1]) ||
    new Set(c.cats.map((x) => x[0])).size !== c.cats.length ||
    c.areas.length < 2
  ) {
    $("error").textContent =
      "Use at least two unique, named categories with destinations and two product areas.";
    return;
  }
  if (!c.cats.some((x) => x[0] === "Unclear")) {
    c.cats.push(["Unclear", "Human review"]);
  }
  const q = questions(texts, c);
  $("analyze").disabled = true;
  $("clear").disabled = true;
  $("status").textContent = "Analyzing…";
  try {
    if ($("mode").value === "demo") {
      rows = texts.map((t) => demo(t, c));
      lastMode = "Demo rules · not Jev";
    } else {
      if (!$("key").value.trim())
        throw Error("Add your TypeSafe API key to run live analysis.");
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: $("key").value.trim(),
          model: $("model").value.trim(),
          state: { excerpts: texts },
          questions: q,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error || "Analysis failed");
      rows = texts.map((t, i) => {
        const a = data.answers;
        const category = a["category_" + i];
        if (
          !category ||
          !Number.isFinite(category.confidence) ||
          !c.cats.some((x) => x[0] === category.choice) ||
          !a["area_" + i] ||
          !a["impact_" + i] ||
          !Number.isFinite(a["followup_" + i]?.noul)
        )
          throw Error(
            "Jev returned incomplete decision fields. No partial results applied.",
          );
        return {
          text: t,
          category: category.choice,
          area: a["area_" + i].choice,
          impact: a["impact_" + i].choice,
          confidence: category.confidence,
          followup: a["followup_" + i].noul,
          demo: false,
        };
      });
      lastMode = "Live Jev · " + data.model;
    }
    $("contract").textContent = JSON.stringify(
      {
        questions: q,
        routing:
          "Category → configured destination; uncertainty or follow-up → Human review",
      },
      null,
      2,
    );
    $("provenance").textContent = lastMode;
    $("status").textContent =
      "Analysis complete. Review and correct the results before exporting.";
    render();
  } catch (e) {
    $("error").textContent = e.message;
    $("status").textContent =
      "Analysis did not complete. Any previous results remain unchanged.";
  } finally {
    $("analyze").disabled = false;
    $("clear").disabled = false;
  }
};
$("export").onclick = () => {
  const c = config();
  const data = [
    [
      "Conversation",
      "Excerpt",
      "Category",
      "Product area",
      "Impact",
      "Category confidence",
      "Followup probability",
      "Route",
      "Mode",
      "Human edited",
      "Approved",
    ],
    ...rows.map((r) => [
      $("title").value,
      r.text,
      r.category,
      r.area,
      r.impact,
      r.confidence ?? "",
      r.followup ?? "",
      destination(r, c),
      lastMode,
      !!r.corrected,
      !!r.approved,
    ]),
  ];
  const csv = encodeCsv(data);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8;" }),
  );
  a.download = "voice-to-momentum-feedback.csv";
  a.click();
  URL.revokeObjectURL(a.href);
};
editCats();
$("thresholdval").textContent = $("threshold").value + "%";
resetConversation();

addEventListener("pageshow", (event) => {
  if (event.persisted) resetConversation();
});

if (document.documentElement.hasAttribute("data-demo-only")) {
  $("mode").value = "demo";
  $("mode").onchange();
  $("mode").disabled = true;
  document.querySelector('[data-sample="discovery"]').click();
}
