// Made-up houses for trying the demo. These are NOT the project owner's reference
// cases (data/synthetic-assessments.json), which have not been received.
import type { Assessment } from "../engine/evaluate";

const shallow: Assessment = {
  housing_type: "masonry",
  wall_material: "sandcrete_block",
  building_condition: "fair",
  floor_height_cm: 20,
  flood_depth_outside_cm: 45,
  lowest_electrical_point_cm: 40,
  flood_mark_source: "visible_mark",
  flood_frequency_per_year: 3,
  drainage_condition: "blocked",
  occupants: 5,
  has_vulnerable_occupants: true,
};

export const EXAMPLES: { name: string; answers: Assessment }[] = [
  { name: "Shallow flood, block house", answers: shallow },
  { name: "Deep flood", answers: { ...shallow, flood_depth_outside_cm: 120 } },
  { name: "Building condition not known", answers: { ...shallow, building_condition: "unknown" } },
  {
    name: "Stilt house, water below the floor",
    answers: {
      ...shallow,
      housing_type: "stilt",
      wall_material: "timber",
      floor_height_cm: 150,
      flood_depth_outside_cm: 60,
      lowest_electrical_point_cm: 200,
      drainage_condition: "clear",
    },
  },
  { name: "Building in poor condition", answers: { ...shallow, building_condition: "poor" } },
  {
    name: "No flooding",
    answers: {
      ...shallow,
      flood_depth_outside_cm: 0,
      flood_frequency_per_year: 0,
      drainage_condition: "clear",
    },
  },
];
