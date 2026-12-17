// Builds the downloadable report: one HTML file that needs no internet.
import type { Result } from "../engine/evaluate";
import { displayValue, LABELS, withLabels } from "./fields";
import { library, NOTHING_MATCHED } from "./library";
import type { HouseRecord } from "./storage";

const escape = (value: unknown) =>
  String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const table = (rows: [string, string][]) =>
  `<table>${rows.map(([k, v]) => `<tr><th>${escape(k)}</th><td>${escape(v)}</td></tr>`).join("")}</table>`;

function resultHtml(result: Result): string {
  if (result.status === "invalid") return "";
  if (!("options" in result)) return `<p class="box">${escape(withLabels(result.message))}</p>`;
  const referral = result.referral
    ? `<p class="box referral"><strong>${result.referral.rule_id}: Professional referral.</strong> ${escape(result.referral.message)}</p>`
    : "";
  const options = result.options
    .map(
      (o, i) => `<section><h3>${i + 1}. ${escape(o.name)} (${escape(o.rule_id)})</h3>
${o.label ? `<p><strong>${escape(o.label)}</strong></p>` : ""}
<p>${escape(o.recommend)}</p>
<p><strong>Why:</strong> ${escape(o.why)}</p>
<p><strong>Assumes:</strong> ${escape(o.assumptions.join("; ") || "Nothing listed")}</p>
<p><strong>Caution:</strong> ${escape(o.caution)}</p>
<p><strong>Professional review:</strong> ${o.reviewed ? "Reviewed" : "Not reviewed"}</p></section>`,
    )
    .join("");
  return referral + (options || `<p class="box">${escape(NOTHING_MATCHED)}</p>`);
}

export function buildReport(record: HouseRecord, result: Result): string {
  const answers = Object.keys(LABELS)
    .filter((field) => field in record.assessment)
    .map((field): [string, string] => [
      LABELS[field]!,
      displayValue(field, record.assessment[field]),
    ]);
  const derived =
    "derived" in result
      ? `<h2>Calculated heights</h2>${table(
          Object.entries(result.derived).map(([k, v]) => [LABELS[k] ?? k, `${v} cm`]),
        )}<p>Heights are above outside ground, except water above the indoor floor. The floor height is indicative only, never a design value.</p>`
      : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>FloodCommons report: Record ${record.number}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:44rem;margin:2rem auto;padding:0 1rem;color:#10282d}
.box{border:2px solid #10282d;padding:.75rem 1rem}.demo{background:#ffd23f;font-weight:700}.referral{border-color:#a8201a}
table{border-collapse:collapse;width:100%}th,td{text-align:left;border-bottom:1px solid #bccbcc;padding:.4rem .5rem .4rem 0;font-weight:400}
td{font-weight:700}section{break-inside:avoid}</style></head><body>
<p class="box demo">${escape(library.meta.banner_text)}</p>
<h1>FloodCommons report: Record ${record.number}</h1>
<p>Early prototype. Synthetic data only. Updated ${escape(new Date(record.updatedAt).toLocaleString("en-GB"))}. Rules version ${escape(library.meta.version)}.</p>
<h2>Result</h2>${resultHtml(result)}${derived}
<h2>Answers</h2>${table(answers)}
<p>FloodCommons supports decisions. It does not certify that any building is safe or structurally sound, and it does not predict floods.</p>
</body></html>`;
}

export function downloadReport(record: HouseRecord, result: Result) {
  const url = URL.createObjectURL(new Blob([buildReport(record, result)], { type: "text/html" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `floodcommons-record-${record.number}.html`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
