// Words shown to people for each field and value. Limits come from the rules file.
export const LABELS: Record<string, string> = {
  housing_type: "House type",
  wall_material: "Main wall material",
  building_condition: "How the building looks",
  floor_height_cm: "Indoor floor height",
  flood_depth_outside_cm: "Highest flood level",
  lowest_electrical_point_cm: "Lowest electrical point",
  flood_mark_source: "How you know the flood level",
  flood_frequency_per_year: "Floods per year",
  drainage_condition: "Drains around the house",
  occupants: "People in the household",
  has_vulnerable_occupants: "Young children, elderly or disabled members",
  water_above_floor_cm: "Water above the indoor floor",
  suggested_min_electrical_height_cm: "Suggested lowest height for electrical points",
  suggested_min_floor_height_cm: "Indicative floor height",
};

const VALUE_LABELS: Record<string, string> = {
  masonry: "Block or brick",
  timber: "Timber",
  stilt: "On stilts",
  mixed: "Mixed",
  other: "Other",
  sandcrete_block: "Sandcrete block",
  brick: "Brick",
  concrete: "Concrete",
  zinc_sheet: "Zinc sheet",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  blocked: "Blocked",
  partial: "Partly blocked",
  clear: "Clear",
  unknown: "Not sure",
  visible_mark: "A water mark I can see",
  recall: "From memory",
};

export const valueLabel = (value: string) => VALUE_LABELS[value] ?? value;

export function displayValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "Not given";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return field.endsWith("_cm") ? `${value} cm` : String(value);
  return valueLabel(String(value));
}

/** Replaces field names in a message from the rules file with readable labels. */
export const withLabels = (message: string) =>
  message.replace(/\b[a-z]+(?:_[a-z]+)+\b/g, (name) => LABELS[name]?.toLowerCase() ?? name);
