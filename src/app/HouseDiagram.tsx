// A side view of the house, so it is clear that every height starts at outside ground.
import type { Assessment } from "../engine/evaluate";

const GROUND = 214;
const TOP = 62;

export function HouseDiagram({ assessment }: { assessment: Assessment }) {
  const number = (field: string) => {
    const value = assessment[field];
    return typeof value === "number" && value >= 0 && value <= 400 ? value : null;
  };
  const floor = number("floor_height_cm");
  const flood = number("flood_depth_outside_cm");
  const socket = number("lowest_electrical_point_cm");
  const scale = Math.max(220, (floor ?? 0) + 120, (flood ?? 0) + 20, (socket ?? 0) + 20);
  const y = (cm: number) => GROUND - (cm / scale) * (GROUND - TOP);
  const floorY = y(floor ?? 0);
  const onStilts = assessment.housing_type === "stilt";
  const say = (name: string, value: number | null) =>
    `${name} ${value === null ? "not given" : `${value} cm`}`;

  return (
    <figure className="diagram">
      <svg
        viewBox="0 0 360 250"
        role="img"
        aria-label={`Side view of the house. ${say("Floor", floor)}, ${say("flood level", flood)}, ${say("lowest electrical point", socket)}, all above outside ground.`}
      >
        <path d={`M92 ${TOP} 180 18l88 ${TOP - 18}z`} className="d-roof" />
        <rect x="104" y={TOP} width="152" height={floorY - TOP} className="d-room" />
        {onStilts ? (
          <path
            d={`M112 ${floorY}V${GROUND}M180 ${floorY}V${GROUND}M248 ${floorY}V${GROUND}`}
            className="d-post"
          />
        ) : (
          <rect x="104" y={floorY} width="152" height={GROUND - floorY} className="d-plinth" />
        )}
        {flood !== null && flood > 0 && (
          <>
            <rect x="0" y={y(flood)} width="104" height={GROUND - y(flood)} className="d-water" />
            <rect x="256" y={y(flood)} width="104" height={GROUND - y(flood)} className="d-water" />
            <rect
              x="104"
              y={y(flood)}
              width="152"
              height={Math.max(0, (onStilts ? GROUND : floorY) - y(flood))}
              className="d-water"
            />
          </>
        )}
        <path d={`M104 ${floorY}H256`} className="d-floor" />
        <rect x="0" y={GROUND} width="360" height="36" className="d-ground" />
        <text x="180" y="237" textAnchor="middle" className="d-ground-text">
          Outside ground, 0 cm
        </text>
        {flood !== null && (
          <text x="6" y={y(flood) - 7}>
            Flood {flood} cm
          </text>
        )}
        {floor !== null && (
          <>
            <path d={`M256 ${floorY}H354`} className="d-guide" />
            <text x="354" y={floorY - 7} textAnchor="end">
              Floor {floor} cm
            </text>
          </>
        )}
        {socket !== null && (
          <>
            <rect x="112" y={y(socket) - 6} width="12" height="12" rx="2" className="d-socket" />
            <text x="130" y={y(socket) + 5}>
              Socket {socket} cm
            </text>
          </>
        )}
      </svg>
    </figure>
  );
}
