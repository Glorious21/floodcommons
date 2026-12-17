// Reads the rules YAML and refuses to start if a rule is broken.
import { parse } from "yaml";
import { evaluateExpression } from "./expression";

export const OPERATORS = ["==", "!=", ">", ">=", "<", "<=", "in"] as const;
export type Operator = (typeof OPERATORS)[number];

export interface Condition {
  field: string;
  op: Operator;
  value?: unknown;
  ref?: string;
}
export interface When {
  all?: Condition[];
  any?: Condition[];
}
export interface Rule {
  id: string;
  name: string;
  when: When;
  recommend: string;
  why: string;
  assumptions: string[];
  caution: string;
  priority: number;
  safe_under_referral: boolean;
  requires_professional?: boolean;
  source_or_reviewer: string;
  reviewed: boolean;
}
export interface Outcome {
  id: string;
  name: string;
  when: When & { any_missing?: string };
  message: string;
  reviewed: boolean;
}
export interface RuleLibrary {
  meta: { version: string; banner_text: string };
  fields: {
    required_for_ranking: string[];
    optional: string[];
    allowed_values: Record<string, string[]>;
    validation: Record<string, { min: number; max: number }>;
  };
  thresholds: Record<string, number | string>;
  derived: Record<string, string>;
  no_options_message: string;
  consent_message: string;
  output_rules: {
    referral_mode: { label_each_option: string };
    max_shown: number;
  };
  gates_and_outcomes: Outcome[];
  rules: Rule[];
}

export function findOutcome(library: RuleLibrary, id: string): Outcome {
  const outcome = library.gates_and_outcomes.find((item) => item.id === id);
  if (!outcome) throw new Error(`Rules file has no ${id}`);
  return outcome;
}

export function loadRules(yamlText: string): RuleLibrary {
  const library = parse(yamlText) as RuleLibrary;
  const problems: string[] = [];

  const inputs = new Set([
    ...library.fields.required_for_ranking,
    ...library.fields.optional,
  ]);
  const known = new Set([...inputs, ...Object.keys(library.derived)]);

  for (const [name, formula] of Object.entries(library.derived)) {
    try {
      evaluateExpression(formula, (key) => {
        if (!inputs.has(key) && typeof library.thresholds[key] !== "number") {
          throw new Error(`unknown name "${key}"`);
        }
        return 0;
      });
    } catch (error) {
      problems.push(`${name}: ${(error as Error).message}`);
    }
  }

  const checkConditions = (id: string, when: When) => {
    if (Boolean(when.all?.length) === Boolean(when.any?.length)) {
      problems.push(`${id}: needs exactly one of "all" or "any"`);
    }
    for (const condition of [...(when.all ?? []), ...(when.any ?? [])]) {
      const { field, op, value, ref } = condition;
      if (!known.has(field)) problems.push(`${id}: unknown field "${field}"`);
      if (!OPERATORS.includes(op)) problems.push(`${id}: unknown operator "${op}"`);
      if ((value === undefined) === (ref === undefined)) {
        problems.push(`${id}: needs exactly one of "value" or "ref"`);
      }
      if (ref !== undefined && !known.has(ref)) {
        problems.push(`${id}: unknown ref "${ref}"`);
      }
      if (
        typeof value === "string" &&
        value.startsWith("$") &&
        typeof library.thresholds[value.slice(1)] !== "number"
      ) {
        problems.push(`${id}: unknown threshold "${value}"`);
      }
      if (op === "in" && !Array.isArray(value)) {
        problems.push(`${id}: "in" needs a list`);
      }
    }
  };

  findOutcome(library, "R00");
  checkConditions("R01", findOutcome(library, "R01").when);

  const ids = new Set<string>();
  for (const rule of library.rules) {
    if (ids.has(rule.id)) problems.push(`${rule.id}: duplicate id`);
    ids.add(rule.id);
    checkConditions(rule.id, rule.when);
    if (typeof rule.priority !== "number") problems.push(`${rule.id}: priority must be a number`);
    if (typeof rule.safe_under_referral !== "boolean") {
      problems.push(`${rule.id}: safe_under_referral must be true or false`);
    }
  }
  if (!Number.isInteger(library.output_rules.max_shown)) {
    problems.push("max_shown must be a whole number");
  }

  if (problems.length) {
    throw new Error(`Rules file has problems:\n- ${problems.join("\n- ")}`);
  }
  return library;
}
