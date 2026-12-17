// The 7 scenarios come from brief v2.1, section 11. Their INPUT NUMBERS here are
// our own stand-ins: the owner's synthetic-assessments.json has not been received.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluate, type Assessment, type Result } from "../../src/engine/evaluate";
import { evaluateExpression } from "../../src/engine/expression";
import { loadRules } from "../../src/engine/rules";

const yamlText = readFileSync("rules/adaptation-rules.yaml", "utf8");
const library = loadRules(yamlText);

const base: Assessment = {
  consent: true,
  housing_type: "masonry",
  wall_material: "sandcrete_block",
  floor_height_cm: 20,
  flood_depth_outside_cm: 45,
  lowest_electrical_point_cm: 40,
  flood_frequency_per_year: 3,
  drainage_condition: "blocked",
  building_condition: "fair",
};
const run = (changes: Assessment = {}, rules = library) => evaluate({ ...base, ...changes }, rules);
function ranked(result: Result) {
  if (result.status !== "ranked" && result.status !== "referral") {
    throw new Error(`Unexpected status ${result.status}`);
  }
  return { ...result, ids: result.options.map((o) => o.rule_id) };
}

describe("the 7 scenarios in brief v2.1", () => {
  it("A: shallow masonry flood is ranked, with R06 and R07 cut off", () => {
    const result = ranked(run());
    expect(result.status).toBe("ranked");
    expect(result.ids).toEqual(["R02", "R04", "R03", "R08", "R05"]);
    expect([...result.cut_off].sort()).toEqual(["R06", "R07"]);
  });
  it("B: deep flood is referred and unsafe rules are hidden", () => {
    const result = ranked(run({ flood_depth_outside_cm: 120 }));
    expect(result.status).toBe("referral");
    expect(result.referral?.rule_id).toBe("R01");
    expect(result.ids).toEqual(["R02", "R04", "R03", "R08", "R06"]);
    expect(result.hidden_by_referral).toEqual(["R07"]);
    expect(result.options.every((o) => o.label === "General information only. Not advice for your building.")).toBe(true);
  });
  it("C: missing building condition gives R00 only", () => {
    for (const value of [null, undefined, "", "unknown"]) {
      const result = run({ building_condition: value });
      expect(result).toMatchObject({ status: "insufficient_evidence", missing: ["building_condition"] });
      expect(result).not.toHaveProperty("options");
    }
  });
  it("D: stilt house with water below the floor gives only R08", () => {
    const result = ranked(run({
      housing_type: "stilt", wall_material: "timber", floor_height_cm: 150,
      flood_depth_outside_cm: 60, lowest_electrical_point_cm: 200, drainage_condition: "clear",
    }));
    expect(result.ids).toEqual(["R08"]);
  });
  it("E: poor building condition is referred", () => {
    const result = ranked(run({ building_condition: "poor" }));
    expect(result.status).toBe("referral");
    expect(result.ids).toEqual(["R02", "R04", "R03", "R08"]);
  });
  it("F: no flooding shows the no-options message", () => {
    const result = run({ flood_depth_outside_cm: 0, flood_frequency_per_year: 0, drainage_condition: "clear" });
    expect(result).toMatchObject({ status: "no_flooding", message: library.no_options_message });
  });
  it("G: no consent evaluates nothing", () => {
    for (const consent of [false, undefined, null, "true", 1]) {
      expect(run({ consent })).toEqual({ status: "no_consent", message: library.consent_message });
    }
  });
});

describe("edges", () => {
  it("refers at exactly 90 cm, not at 89", () => {
    expect(run({ flood_depth_outside_cm: 89 }).status).toBe("ranked");
    expect(run({ flood_depth_outside_cm: 90 }).status).toBe("referral");
  });
  it("offers barriers at 60 cm, not at 61", () => {
    const matched = (depth: number) => {
      const r = ranked(run({ flood_depth_outside_cm: depth }));
      return [...r.ids, ...r.cut_off];
    };
    expect(matched(60)).toContain("R05");
    expect(matched(61)).not.toContain("R05");
  });
  it("treats zero as an answer, not as missing", () => {
    expect(run({ floor_height_cm: 0 }).status).toBe("ranked");
  });
  it("still refers a poor building with no flooding", () => {
    expect(run({ building_condition: "poor", flood_depth_outside_cm: 0, flood_frequency_per_year: 0 }).status).toBe("referral");
  });
  it("rejects impossible values", () => {
    for (const bad of [
      { flood_depth_outside_cm: 301 }, { flood_depth_outside_cm: "45" }, { floor_height_cm: -1 },
      { floor_height_cm: NaN }, { flood_frequency_per_year: 2.5 }, { housing_type: "castle" }, { occupants: 0 },
    ]) {
      expect(run(bad).status).toBe("invalid");
    }
  });
  it("calculates derived values and fills in the text", () => {
    const result = ranked(run({ flood_depth_outside_cm: 120 }));
    expect(result.derived).toEqual({
      water_above_floor_cm: 100, suggested_min_electrical_height_cm: 150, suggested_min_floor_height_cm: 150,
    });
    expect(JSON.stringify(result.options)).not.toMatch(/\{\w+\}/);
    expect(result.options.find((o) => o.rule_id === "R06")?.recommend).toContain("150 cm");
  });
  it("never shows water above the floor as negative", () => {
    expect(ranked(run({ floor_height_cm: 100 })).derived.water_above_floor_cm).toBe(0);
  });
});

describe("the YAML controls the engine", () => {
  it("uses a changed threshold without a code change", () => {
    const edited = loadRules(yamlText.replace("referral_depth_cm: 90 ", "referral_depth_cm: 40 "));
    expect(run({}, edited).status).toBe("referral");
  });
  it("refuses broken rules", () => {
    expect(() => loadRules(yamlText.replace("$barrier_max_depth_cm", "$typo"))).toThrow(/unknown threshold/);
    expect(() => loadRules(yamlText.replace("ref: suggested_min_electrical_height_cm", "ref: typo"))).toThrow(/unknown ref/);
    expect(() => loadRules(yamlText.replace('op: "<="', 'op: "~"'))).toThrow(/unknown operator/);
    expect(() => loadRules(yamlText.replace("id: R03", "id: R02"))).toThrow(/duplicate/);
  });
  it("formulas cannot run code", () => {
    expect(() => evaluateExpression("alert(1)", () => 0)).toThrow();
    expect(() => evaluateExpression("1 2", () => 0)).toThrow();
    expect(evaluateExpression("max(0, a - b)", (n) => (n === "a" ? 75 : 45))).toBe(30);
  });
});
