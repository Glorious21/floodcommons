// Small pictures for the house types, so the choice does not depend on reading.
const SHAPES: Record<string, string> = {
  masonry: "M8 22h32v20H8zM8 28.600h32M8 35.300h32M19 22v6.600M30 28.600v6.700M19 35.300V42",
  timber: "M8 22h32v20H8zM14.400 22v20M20.800 22v20M27.200 22v20M33.600 22v20",
  stilt: "M8 20h32v13H8zM12 33v11M24 33v11M36 33v11",
  mixed: "M8 22h32v20H8zM24 22v20M8 32h16M30 22v20M35 22v20",
  other: "M8 22h32v20H8zM21 42V31h6v11",
};
export function ChoiceIcon({ type }: { type: string }) {
  return (
    <svg viewBox="0 0 48 50" aria-hidden="true">
      <path d={SHAPES[type] ?? SHAPES.other} className="i-wall" />
      <path d={type === "stilt" ? "M4 20 24 6l20 14z" : "M4 22 24 7l20 15z"} className="i-roof" />
      {type === "stilt" && <path d="M2 42c4-2.500 7-2.500 11 0s7 2.500 11 0 7-2.500 11 0 7 2.500 11 0v6H2z" className="i-water" />}
    </svg>
  );
}
