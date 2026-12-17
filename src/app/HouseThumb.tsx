import type { Assessment } from "../engine/evaluate";

const WALLS: Record<string, string> = {
  sandcrete_block: "#d5d0c1",
  brick: "#bd6a48",
  concrete: "#c3c9c7",
  timber: "#b07b48",
  zinc_sheet: "#b4c1c3",
};
const GROUND = 150;

/** A small picture of one house at its own flood level. Decoration only: the numbers are written beside it. */
export function HouseThumb({ assessment }: { assessment: Assessment }) {
  const height = (field: string) => {
    const value = assessment[field];
    return typeof value === "number" ? Math.min(Math.max(value, 0), 300) : 0;
  };
  const tallest = Math.max(height("floor_height_cm") + 230, height("flood_depth_outside_cm") + 40, 260);
  const px = 122 / tallest;
  const floor = GROUND - height("floor_height_cm") * px;
  const water = GROUND - height("flood_depth_outside_cm") * px;
  const eaves = floor - 150 * px;
  const peak = -62 * px;
  const wall = WALLS[String(assessment.wall_material)] ?? "#f5ecd6";
  return (
    <svg className="thumb" viewBox="0 0 320 180" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <circle cx="252" cy="44" r="17" fill="#fff" opacity=".85" />
      <path d={`M-480 ${GROUND - 14}q80-22 160-6t160-8 160 0 160 4 160-6 160 2 160-4V${GROUND}H-480z`} fill="#0b7f7d" opacity=".45" />
      {assessment.housing_type === "stilt" ? (
        <path d={`M120 ${floor}V${GROUND}M160 ${floor}V${GROUND}M200 ${floor}V${GROUND}`} stroke="#7b4a2d" strokeWidth="7" />
      ) : (
        <path d={`M108 ${floor}h104V${GROUND}H108z`} fill="#8f8a7d" />
      )}
      <path d={`M112 ${eaves}h96V${floor}h-96z`} fill={wall} />
      <path d={`M124 ${floor}v${-96 * px}h${50 * px}v${96 * px}z`} fill="#c93a1e" />
      <path d={`M172 ${eaves + 45 * px}h24v${48 * px}h-24z`} fill="#0b2b2f" />
      <path d={`M100 ${eaves}l18 ${peak}h84l18 ${-peak}z`} fill="#dfe6e3" />
      <path d={`M134 ${eaves}l6 ${peak}M160 ${eaves}v${peak}M186 ${eaves}l-6 ${peak}`} stroke="#a9b7b4" strokeWidth="2" />
      <path d={`M-480 ${GROUND}H800v30H-480z`} fill="#7d3c22" />
      {water < GROUND && (
        <path d={`M-480 ${water}q40-5 80 0${"t80 0".repeat(15)}V${GROUND}H-480z`} fill="#14a0be" opacity=".72" />
      )}
    </svg>
  );
}
