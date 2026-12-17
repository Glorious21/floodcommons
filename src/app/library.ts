import yamlText from "../../rules/adaptation-rules.yaml?raw";
import { loadRules } from "../engine/rules";

export const library = loadRules(yamlText);

// The rules file has no wording for "flooding recorded, but nothing matched".
// Placeholder text until the project owner supplies it.
export const NOTHING_MATCHED =
  "No option in the rules file matched these answers. This does not mean the house is safe from flooding.";
