// Task 1: turn a field note into suggested form values.
// The model proposes. This file checks every proposal. A person approves what is left.
import { findInvalid } from "../src/engine/evaluate";
import type { RuleLibrary } from "../src/engine/rules";
import type { Ask, Message } from "./ollama";

export interface Suggestion {
  field: string;
  value: string | number | boolean;
  quote: string;
}
export interface NoteReading {
  suggestions: Suggestion[];
  rejected: { field: string; reason: string }[];
  raw: string;
}

const HEIGHTS = ["flood_depth_outside_cm", "floor_height_cm", "lowest_electrical_point_cm"];
const COUNTS = ["flood_frequency_per_year", "occupants"];
const UNITS: Record<string, number> = { cm: 1, metres: 100, feet: 30.48, inches: 2.54 };

export function noteSchema(library: RuleLibrary) {
  const item = (value: object, extra: object = {}) => ({
    type: "object",
    properties: { quote: { type: "string" }, value, ...extra },
    required: ["quote", "value", ...Object.keys(extra)],
  });
  const properties: Record<string, object> = {};
  for (const field of ["housing_type", "wall_material"]) {
    properties[field] = item({ enum: [...library.fields.allowed_values[field]!, "unknown"] });
  }
  for (const field of HEIGHTS) {
    properties[field] = item({ type: ["number", "null"] }, { unit: { enum: [...Object.keys(UNITS), "none"] } });
  }
  properties.flood_frequency_per_year = item({ type: ["integer", "null"] });
  for (const field of ["drainage_condition", "building_condition"]) {
    properties[field] = item({ enum: library.fields.allowed_values[field]! });
  }
  properties.occupants = item({ type: ["integer", "null"] });
  properties.has_vulnerable_occupants = item({ enum: ["yes", "no", "unknown"] });
  properties.flood_mark_source = item({ enum: [...library.fields.allowed_values.flood_mark_source!, "unknown"] });
  return { type: "object", properties, required: Object.keys(properties) };
}

const SYSTEM = `You copy facts from a field note about one house into a form. The note is in English or Nigerian Pidgin.
For every field give "quote" (the exact words copied from the note) and "value".
If the note does not say it, use quote "" and value null or "unknown". Never guess. Never work out a value from another field.
If the note gives two different values for the same field, or says the person is not sure, use null or "unknown".
Body parts such as knee, waist or ankle are not measurements: use null.

Fields:
- housing_type: masonry = block, brick or concrete house; timber = wood or plank house on the ground; stilt = house standing on poles or stilts over water; mixed = block and wood together.
- wall_material: sandcrete_block (also "block"), brick, concrete, timber (also plank, wood), zinc_sheet (also zinc, iron sheet), other.
- flood_depth_outside_cm: highest flood water level OUTSIDE, above the ground. Water inside the room does not count.
- floor_height_cm: height of the indoor floor above the outside ground.
- lowest_electrical_point_cm: height of the lowest socket, switch or meter above the outside ground.
For these three, copy the number as written and choose its unit. Do not convert.
- flood_frequency_per_year: how many times it floods in one year.
- drainage_condition: blocked, partial = partly blocked or slow, clear = flowing well.
- building_condition: good, fair = small cracks or wear, poor = big cracks, leaning, rotten or falling apart.
- occupants: total number of people living there.
- has_vulnerable_occupants: yes if there is a child under 5, an elderly person or a disabled person; no only if the note says there is none.
- flood_mark_source: visible_mark = a water mark or stain can be seen; recall = from memory.

Pidgin help: "gutter don block" = drain is blocked; "water dey enter" = water comes in; "pikin" = child; "we be six" = six people; "e dey flood two times for one year" = floods 2 times a year; "mama/papa wey don old" = elderly person; "plank house" = timber.`;

const EXAMPLE_NOTE =
  "Plank house on ground, floor na 1 foot up. Water reach 70cm outside, mark still dey wall. Gutter dey flow well. We be four, no small pikin, nobody old.";
const none = { quote: "", value: null, unit: "none" };
const EXAMPLE_REPLY = {
  housing_type: { quote: "Plank house on ground", value: "timber" },
  wall_material: { quote: "Plank house", value: "timber" },
  flood_depth_outside_cm: { quote: "Water reach 70cm outside", value: 70, unit: "cm" },
  floor_height_cm: { quote: "floor na 1 foot up", value: 1, unit: "feet" },
  lowest_electrical_point_cm: none,
  flood_frequency_per_year: { quote: "", value: null },
  drainage_condition: { quote: "Gutter dey flow well", value: "clear" },
  building_condition: { quote: "", value: "unknown" },
  occupants: { quote: "We be four", value: 4 },
  has_vulnerable_occupants: { quote: "no small pikin, nobody old", value: "no" },
  flood_mark_source: { quote: "mark still dey wall", value: "visible_mark" },
};

const SECOND_NOTE = "Brick wall. Gutter don block. Nobody sabi how deep the water be. Switch dey 90cm.";
const SECOND_REPLY = {
  housing_type: { quote: "Brick wall", value: "masonry" },
  wall_material: { quote: "Brick wall", value: "brick" },
  flood_depth_outside_cm: none,
  floor_height_cm: none,
  lowest_electrical_point_cm: { quote: "Switch dey 90cm", value: 90, unit: "cm" },
  flood_frequency_per_year: { quote: "", value: null },
  drainage_condition: { quote: "Gutter don block", value: "blocked" },
  building_condition: { quote: "", value: "unknown" },
  occupants: { quote: "", value: null },
  has_vulnerable_occupants: { quote: "", value: "unknown" },
  flood_mark_source: { quote: "", value: "unknown" },
};

export const noteMessages = (note: string): Message[] => [
  { role: "system", content: SYSTEM },
  { role: "user", content: `Note:\n${EXAMPLE_NOTE}` },
  { role: "assistant", content: JSON.stringify(EXAMPLE_REPLY) },
  { role: "user", content: `Note:\n${SECOND_NOTE}` },
  { role: "assistant", content: JSON.stringify(SECOND_REPLY) },
  { role: "user", content: `Note:\n${note}` },
];

const plain = (text: string) =>
  text.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9.']+/g, " ").replace(/\.(?!\d)/g, "").trim();

const WORDS: Record<string, number> = {
  zero: 0, one: 1, once: 1, two: 2, twice: 2, three: 3, thrice: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, half: 0.5, never: 0, no: 0,
};
function numbersIn(text: string): number[] {
  const found = [...text.matchAll(/\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));
  for (const word of plain(text).split(" ")) if (word in WORDS) found.push(WORDS[word]!);
  // "one and a half" and "2 and half"
  if (/and (?:a )?half/.test(plain(text))) found.push(...found.map((n) => n + 0.5));
  return found;
}

const ELECTRICAL = /\b(sockets?|switch(?:es)?|meter|elec\w*)\b/;
/** True when the quoted words are plainly about something else. */
function offTopic(field: string, words: string): boolean {
  if (field === "drainage_condition") return !/\b(drain\w*|gutters?|channels?|canals?)\b/.test(words);
  if (field === "flood_depth_outside_cm") return ELECTRICAL.test(words) && !/\b(water|flood\w*)\b/.test(words);
  return false;
}

/** Keeps only proposals that the note itself supports. */
export function checkReading(note: string, raw: string, library: RuleLibrary): NoteReading {
  const reading: NoteReading = { suggestions: [], rejected: [], raw };
  let reply: Record<string, { quote?: unknown; value?: unknown; unit?: unknown }>;
  try {
    reply = JSON.parse(raw);
  } catch {
    reading.rejected.push({ field: "all", reason: "The model's answer could not be read." });
    return reading;
  }
  const text = plain(note);
  for (const field of Object.keys(noteSchema(library).properties)) {
    const { quote, value, unit } = reply?.[field] ?? {};
    if (value === null || value === undefined || value === "unknown" || value === "") continue;
    const reject = (reason: string) => reading.rejected.push({ field, reason });

    const words = typeof quote === "string" ? plain(quote) : "";
    if (!words || !text.includes(words)) {
      reject("The words it quoted are not in the note.");
      continue;
    }
    if (offTopic(field, words)) {
      reject("The words it quoted are about something else.");
      continue;
    }
    let final = value as Suggestion["value"];
    if (HEIGHTS.includes(field) || COUNTS.includes(field)) {
      if (typeof value !== "number" || !numbersIn(quote as string).includes(value)) {
        reject("The number is not in the words it quoted.");
        continue;
      }
      if (HEIGHTS.includes(field)) {
        const size = UNITS[String(unit)];
        if (!size) {
          reject("No unit was given for this height.");
          continue;
        }
        final = Math.round(value * size);
      }
    }
    if (field === "has_vulnerable_occupants") final = value === "yes";
    if (findInvalid({ [field]: final }, library).length) {
      reject("The value is outside the range the form accepts.");
      continue;
    }
    reading.suggestions.push({ field, value: final, quote: (quote as string).trim() });
  }
  return reading;
}

export async function readNote(note: string, library: RuleLibrary, ask: Ask): Promise<NoteReading> {
  return checkReading(note, await ask(noteMessages(note), noteSchema(library)), library);
}
