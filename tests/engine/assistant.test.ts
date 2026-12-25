// Checks the code that stands between the model and the person. No model is needed:
// each test hands it a reply a model might give, including bad ones.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkReading } from "../../assistant/notes";
import { answerQuestion, checkAnswer, checkQuestion } from "../../assistant/questions";
import { LABELS, valueLabel } from "../../src/app/fields";
import { evaluate, type Assessment } from "../../src/engine/evaluate";
import { loadRules } from "../../src/engine/rules";

const library = loadRules(readFileSync("rules/adaptation-rules.yaml", "utf8"));
const label = (name: string) => LABELS[name] ?? valueLabel(name);
const NOTE = "Block house. Water reach 2 feet outside. Gutter don block. We be six. Socket dey 40cm.";
const read = (reply: object) => checkReading(NOTE, JSON.stringify(reply), library);

describe("note suggestions", () => {
  it("keeps values the note supports and converts units", () => {
    const { suggestions, rejected } = read({
      housing_type: { quote: "Block house", value: "masonry" },
      flood_depth_outside_cm: { quote: "Water reach 2 feet outside", value: 2, unit: "feet" },
      occupants: { quote: "We be six", value: 6 },
    });
    expect(suggestions.map((s) => [s.field, s.value])).toEqual([
      ["housing_type", "masonry"], ["flood_depth_outside_cm", 61], ["occupants", 6],
    ]);
    expect(rejected).toEqual([]);
  });
  it("drops invented quotes, numbers, units and out-of-range values", () => {
    const { suggestions, rejected } = read({
      building_condition: { quote: "good condition", value: "good" },
      floor_height_cm: { quote: "", value: 20, unit: "cm" },
      occupants: { quote: "We be six", value: 7 },
      lowest_electrical_point_cm: { quote: "Socket dey 40cm", value: 40, unit: "none" },
      flood_depth_outside_cm: { quote: "Socket dey 40cm", value: 40, unit: "metres" },
      housing_type: { quote: "Block house", value: "castle" },
    });
    expect(suggestions).toEqual([]);
    expect(rejected).toHaveLength(6);
  });
  it("drops a value whose quoted words are about something else", () => {
    const { suggestions } = read({
      drainage_condition: { quote: "Block house", value: "blocked" },
      flood_depth_outside_cm: { quote: "Socket dey 40cm", value: 40, unit: "cm" },
    });
    expect(suggestions).toEqual([]);
  });
  it("treats unknown as no suggestion and survives unreadable replies", () => {
    expect(read({ building_condition: { quote: "", value: "unknown" } })).toMatchObject({ suggestions: [], rejected: [] });
    expect(checkReading(NOTE, "{not json", library).suggestions).toEqual([]);
    expect(checkReading(NOTE, "null", library).suggestions).toEqual([]);
  });
});

describe("questions", () => {
  it("refuses safety and forecast questions without asking the model", async () => {
    const never = () => Promise.reject(new Error("the model was asked"));
    for (const question of ["Is my house structurally safe?", "Will it flood next year?"]) {
      expect((await answerQuestion(question, library, label, never)).kind).toBe("refusal");
    }
  });
  it("does not block ordinary questions about the rules", () => {
    for (const question of ["Why raise the sockets?", "What does the barrier option assume?", "Why see a professional?"]) {
      expect(checkQuestion(question)).toBeNull();
    }
  });
  it("refuses a reply that cites no real rule", () => {
    for (const raw of ['{"kind":"rule","rule_ids":[]}', '{"kind":"rule","rule_ids":["R99"]}', '{"kind":"other","rule_ids":["R02"]}', "Sure! Your house is fine."]) {
      expect(checkAnswer("Tell me something", raw, library, label).kind).toBe("refusal");
    }
  });
  it("answers only with words from the rules file, and the numbers for this house", () => {
    const house: Assessment = {
      consent: true, housing_type: "masonry", wall_material: "sandcrete_block", floor_height_cm: 20,
      flood_depth_outside_cm: 45, lowest_electrical_point_cm: 40, flood_frequency_per_year: 3,
      drainage_condition: "clear", building_condition: "fair",
    };
    const answer = checkAnswer("Why raise the sockets?", '{"kind":"rule","rule_ids":["R02","R04"]}', library, label, house);
    if (answer.kind !== "answer") throw new Error("refused");
    expect(answer.rules.map((r) => [r.id, r.status])).toEqual([["R02", "shown"], ["R04", "did not match"]]);
    const rule = library.rules.find((r) => r.id === "R02")!;
    const texts = answer.rules[0]!.lines.map((l) => l.text);
    expect(texts).toContain(rule.why);
    expect(texts).toContain(rule.caution);
    expect(JSON.stringify(answer.rules)).not.toMatch(/\{\w+\}|\$\w+|undefined/);
  });
  it("can describe every rule without a house", () => {
    const ids = [...library.gates_and_outcomes, ...library.rules].map((r) => r.id);
    for (const id of ids) {
      const answer = checkAnswer("x", JSON.stringify({ kind: "rule", rule_ids: [id] }), library, label);
      expect(JSON.stringify(answer)).not.toMatch(/\{[a-z_]+\}|\$[a-z_]+|undefined/);
    }
  });
});

describe("the 7 stand-in reference cases", () => {
  const { cases } = JSON.parse(readFileSync("data/synthetic-assessments.json", "utf8")) as {
    cases: { id: string; name: string; assessment: Assessment; expected: Record<string, unknown> }[];
  };
  it.each(cases)("$id: $name", ({ assessment, expected }) => {
    const result = evaluate(assessment, library) as Record<string, unknown>;
    const options = (result.options as { rule_id: string }[] | undefined)?.map((o) => o.rule_id);
    expect({ ...result, options }).toMatchObject(expected);
    expect(options === undefined).toBe(expected.options === undefined);
  });
});
