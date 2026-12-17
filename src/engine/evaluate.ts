// The rules engine. Same answers + same rules file = same result.
// It does not save anything, draw anything or use AI.
import { evaluateExpression } from "./expression";
import { findOutcome, type Condition, type Rule, type RuleLibrary, type When } from "./rules";

export type Assessment = Record<string, unknown>;
type Values = Record<string, unknown>;

export interface Option {
  rule_id: string;
  name: string;
  recommend: string;
  why: string;
  assumptions: string[];
  caution: string;
  reviewed: boolean;
  requires_professional: boolean;
  label: string | null;
}
export interface Problem {
  field: string;
  message: string;
}
export type Result =
  | { status: "no_consent"; message: string }
  | { status: "insufficient_evidence"; rule_id: "R00"; message: string; missing: string[] }
  | { status: "invalid"; problems: Problem[] }
  | { status: "no_flooding"; message: string; derived: Record<string, number> }
  | {
      status: "ranked" | "referral";
      referral: { rule_id: "R01"; message: string } | null;
      options: Option[];
      cut_off: string[]; // rules that matched but did not fit in max_shown
      hidden_by_referral: string[];
      derived: Record<string, number>;
    };

const isMissing = (value: unknown) =>
  value === null ||
  value === undefined ||
  value === "unknown" ||
  (typeof value === "string" && value.trim() === "");

function compare(condition: Condition, values: Values, library: RuleLibrary): boolean {
  const actual = values[condition.field];
  let expected = condition.ref !== undefined ? values[condition.ref] : condition.value;
  if (typeof expected === "string" && expected.startsWith("$")) {
    expected = library.thresholds[expected.slice(1)];
  }

  if (condition.op === "==") return actual === expected;
  if (condition.op === "!=") return actual !== expected;
  if (condition.op === "in") return (expected as unknown[]).includes(actual);

  if (typeof actual !== "number" || typeof expected !== "number") return false;
  switch (condition.op) {
    case ">":
      return actual > expected;
    case ">=":
      return actual >= expected;
    case "<":
      return actual < expected;
    case "<=":
      return actual <= expected;
  }
}

function fires(when: When, values: Values, library: RuleLibrary): boolean {
  const test = (condition: Condition) => compare(condition, values, library);
  return when.all ? when.all.every(test) : (when.any ?? []).some(test);
}

export function findInvalid(assessment: Assessment, library: RuleLibrary): Problem[] {
  const { validation, allowed_values } = library.fields;
  const problems: Problem[] = [];
  for (const [field, { min, max }] of Object.entries(validation)) {
    const value = assessment[field];
    if (isMissing(value)) continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      problems.push({ field, message: `Enter a number from ${min} to ${max}.` });
    } else if (!field.endsWith("_cm") && !Number.isInteger(value)) {
      problems.push({ field, message: "Enter a whole number." });
    }
  }
  for (const [field, allowed] of Object.entries(allowed_values)) {
    const value = assessment[field];
    if (!isMissing(value) && !allowed.includes(value as string)) {
      problems.push({ field, message: `Choose one of: ${allowed.join(", ")}.` });
    }
  }
  return problems;
}

export function evaluate(assessment: Assessment, library: RuleLibrary): Result {
  // 1. Consent
  if (assessment.consent !== true) {
    return { status: "no_consent", message: library.consent_message };
  }

  // 2. R00: not enough information
  const missing = library.fields.required_for_ranking.filter((f) => isMissing(assessment[f]));
  if (missing.length) {
    const message = findOutcome(library, "R00").message.replace(
      "{missing_fields}",
      missing.join(", "),
    );
    return { status: "insufficient_evidence", rule_id: "R00", message, missing };
  }

  // Impossible values never reach the rules
  const problems = findInvalid(assessment, library);
  if (problems.length) return { status: "invalid", problems };

  const derived: Record<string, number> = {};
  for (const [name, formula] of Object.entries(library.derived)) {
    derived[name] = evaluateExpression(formula, (key) =>
      Number(assessment[key] ?? library.thresholds[key]),
    );
  }
  const values: Values = { ...assessment, ...derived };

  // 3. R01: professional referral
  const referralRule = findOutcome(library, "R01");
  const isReferral = fires(referralRule.when, values, library);

  // 4. No flooding recorded
  if (
    !isReferral &&
    assessment.flood_depth_outside_cm === 0 &&
    assessment.flood_frequency_per_year === 0
  ) {
    return { status: "no_flooding", message: library.no_options_message, derived };
  }

  // 5. All other rules, sorted by priority then id
  const matched = library.rules
    .filter((rule) => fires(rule.when, values, library))
    .sort((a, b) => a.priority - b.priority || (a.id < b.id ? -1 : 1));
  const allowed = isReferral ? matched.filter((r) => r.safe_under_referral === true) : matched;
  const limit = library.output_rules.max_shown;

  const fill = (text: string) =>
    text.replace(/\{(\w+)\}/g, (whole, name: string) =>
      String(derived[name] ?? library.thresholds[name] ?? whole),
    );
  const toOption = (rule: Rule): Option => ({
    rule_id: rule.id,
    name: rule.name,
    recommend: fill(rule.recommend),
    why: fill(rule.why),
    assumptions: rule.assumptions.map(fill),
    caution: fill(rule.caution),
    reviewed: rule.reviewed,
    requires_professional: rule.requires_professional ?? false,
    label: isReferral ? library.output_rules.referral_mode.label_each_option : null,
  });

  return {
    status: isReferral ? "referral" : "ranked",
    referral: isReferral ? { rule_id: "R01", message: referralRule.message } : null,
    options: allowed.slice(0, limit).map(toOption),
    cut_off: allowed.slice(limit).map((r) => r.id),
    hidden_by_referral: matched.filter((r) => !allowed.includes(r)).map((r) => r.id),
    derived,
  };
}
