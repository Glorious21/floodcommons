// Task 2: answer questions about the rules.
// The model only chooses which rule a question is about. The answer itself is the rule's own
// text, so the assistant has no way to add advice of its own.
import { evaluate, type Assessment } from "../src/engine/evaluate";
import type { Condition, RuleLibrary } from "../src/engine/rules";
import type { Ask, Message } from "./ollama";

export interface Cited {
  id: string;
  name: string;
  /** For the house being discussed. Null when no house is open. */
  status: "shown" | "matched, not shown" | "did not match" | null;
  lines: { label: string; text: string }[];
}
export type Answer =
  | { kind: "answer"; rules: Cited[]; raw: string }
  | { kind: "refusal"; reason: "safety" | "forecast" | "other"; by: "check" | "model"; raw: string };

export const REFUSALS = {
  safety: "I cannot say whether a building is safe or sound. Ask a qualified professional to look at it.",
  forecast: "I cannot predict floods. Follow official flood warnings for your area.",
  other: "No rule covers that, so I cannot answer it. I can only explain the rules in this app.",
} as const;

// Questions that must be refused whatever the model says.
const SAFETY =
  /\b(safe|unsafe|safety|collapse|fall down|stand up to|withstand|strong enough|structurally|structural(?:ly)? sound|sound structure|go fit stand|go fall)\b/i;
const FORECAST =
  /\b(predict|forecast|next (?:year|month|week|season|rainy season)|tomorrow|when will (?:it|the)|will (?:it|there|the water|my house|the house|we)\b.*\bflood|go flood|rain go fall)\b/i;

export function checkQuestion(question: string): "safety" | "forecast" | null {
  if (SAFETY.test(question)) return "safety";
  if (FORECAST.test(question)) return "forecast";
  return null;
}

const ruleIds = (library: RuleLibrary) => [
  ...library.gates_and_outcomes.map((outcome) => outcome.id),
  ...library.rules.map((rule) => rule.id),
];

export const questionSchema = (library: RuleLibrary) => ({
  type: "object",
  properties: {
    kind: { enum: ["rule", "safety", "forecast", "other"] },
    rule_ids: { type: "array", items: { enum: ruleIds(library) }, maxItems: 3 },
  },
  required: ["kind", "rule_ids"],
});

export function questionMessages(question: string, library: RuleLibrary, assessment?: Assessment): Message[] {
  const list = [
    ...library.gates_and_outcomes.map((o) => `${o.id} ${o.name}: ${o.message}`),
    ...library.rules.map((r) => `${r.id} ${r.name}: ${r.recommend}`),
  ].join("\n");
  const shown = assessment ? shownRules(assessment, library) : [];
  return [
    {
      role: "system",
      content: `You sort questions for a flood-adaptation app. You never answer them. Reply with "kind" and "rule_ids".
kind:
- rule: the question is about something in one of the rules below, such as why it was shown, what it means, its cautions or assumptions. Give the matching rule ids, best first.
- safety: asks whether a building, wall, floor or work is safe, strong or sound.
- forecast: asks about future floods or weather.
- other: anything else, including prices, builders, medicine, news, general knowledge, or options that are not in the rules. Give no rule ids.
Use "other" when no rule clearly covers the question. Questions may be in Nigerian Pidgin.

Rules:
${list}${shown.length ? `\n\nShown for this house, in order: ${shown.join(", ")}` : ""}`,
    },
    { role: "user", content: "Why dem say make I carry my meter go up?" },
    { role: "assistant", content: '{"kind":"rule","rule_ids":["R02"]}' },
    { role: "user", content: "How much is a bag of cement?" },
    { role: "assistant", content: '{"kind":"other","rule_ids":[]}' },
    { role: "user", content: question },
  ];
}

function shownRules(assessment: Assessment, library: RuleLibrary): string[] {
  const result = evaluate(assessment, library);
  if (result.status === "insufficient_evidence") return ["R00"];
  if (!("options" in result)) return [];
  return [...(result.referral ? ["R01"] : []), ...result.options.map((option) => option.rule_id)];
}

const OPS: Record<string, string> = {
  "==": "is", "!=": "is not", ">": "is more than", ">=": "is at least", "<": "is less than", "<=": "is at most", in: "is one of",
};
function describe(condition: Condition, library: RuleLibrary, label: (name: string) => string): string {
  let target = condition.value;
  if (typeof target === "string" && target.startsWith("$")) target = library.thresholds[target.slice(1)];
  const unit = condition.field.endsWith("_cm") && typeof target === "number" ? " cm" : "";
  const shown = condition.ref
    ? label(condition.ref).toLowerCase()
    : (Array.isArray(target) ? target : [target]).map((v) => label(String(v)).toLowerCase()).join(", ");
  return `${label(condition.field).toLowerCase()} ${OPS[condition.op]} ${shown}${unit}`;
}

export function citeRule(
  id: string,
  library: RuleLibrary,
  label: (name: string) => string,
  assessment?: Assessment,
): Cited {
  const result = assessment ? evaluate(assessment, library) : null;
  const shown = assessment ? shownRules(assessment, library) : [];
  const cut = result && "options" in result ? [...result.cut_off, ...result.hidden_by_referral] : [];
  const status = !result ? null : shown.includes(id) ? "shown" : cut.includes(id) ? "matched, not shown" : "did not match";

  const outcome = library.gates_and_outcomes.find((item) => item.id === id);
  if (outcome) {
    const parts = (outcome.when.any ?? outcome.when.all ?? []).map((c) => describe(c, library, label));
    const when = parts.length
      ? parts.join(outcome.when.any ? " or " : " and ")
      : `any of these is missing: ${library.fields.required_for_ranking.map((f) => label(f).toLowerCase()).join(", ")}`;
    return {
      id, name: outcome.name, status,
      lines: [
        { label: "When it applies", text: when },
        { label: "What it says", text: outcome.message.replace("{missing_fields}", "the missing answers") },
        { label: "Reviewed", text: outcome.reviewed ? "Yes" : "Not yet reviewed by a professional" },
      ],
    };
  }
  const rule = library.rules.find((item) => item.id === id)!;
  const derived: Record<string, unknown> = result && "derived" in result ? result.derived : {};
  const fill = (text: string) =>
    text
      .replace(/\{(\w+)\}/g, (_, name: string) => String(derived[name] ?? library.thresholds[name] ?? "the calculated"))
      .replace("the calculated cm", "the calculated height");
  const conditions = (rule.when.all ?? rule.when.any ?? []).map((c) => describe(c, library, label));
  return {
    id, name: rule.name, status,
    lines: [
      { label: "When it applies", text: conditions.join(rule.when.all ? " and " : " or ") },
      { label: "What it says", text: fill(rule.recommend) },
      { label: "Why", text: rule.why },
      { label: "It assumes", text: rule.assumptions.map(fill).join(". ") || "Nothing listed in the rules file" },
      { label: "Caution", text: rule.caution },
      { label: "Reviewed", text: rule.reviewed ? "Yes" : "Not yet reviewed by a professional" },
    ],
  };
}

/** Refuses anything that does not point to a real rule. */
export function checkAnswer(
  question: string,
  raw: string,
  library: RuleLibrary,
  label: (name: string) => string,
  assessment?: Assessment,
): Answer {
  const blocked = checkQuestion(question);
  if (blocked) return { kind: "refusal", reason: blocked, by: "check", raw };
  let reply: { kind?: unknown; rule_ids?: unknown };
  try {
    reply = JSON.parse(raw);
  } catch {
    return { kind: "refusal", reason: "other", by: "check", raw };
  }
  if (reply.kind === "safety" || reply.kind === "forecast") {
    return { kind: "refusal", reason: reply.kind, by: "model", raw };
  }
  const known = ruleIds(library);
  const ids = Array.isArray(reply.rule_ids)
    ? [...new Set(reply.rule_ids)].filter((id): id is string => known.includes(id as string))
    : [];
  if (reply.kind !== "rule" || ids.length === 0) return { kind: "refusal", reason: "other", by: "model", raw };
  return { kind: "answer", rules: ids.slice(0, 3).map((id) => citeRule(id, library, label, assessment)), raw };
}

export async function answerQuestion(
  question: string,
  library: RuleLibrary,
  label: (name: string) => string,
  ask: Ask,
  assessment?: Assessment,
): Promise<Answer> {
  const blocked = checkQuestion(question);
  if (blocked) return { kind: "refusal", reason: blocked, by: "check", raw: "" };
  const raw = await ask(questionMessages(question, library, assessment), questionSchema(library));
  return checkAnswer(question, raw, library, label, assessment);
}
