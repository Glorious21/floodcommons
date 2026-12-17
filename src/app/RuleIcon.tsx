// One picture per adaptation option, so each card can be recognised before it is read.
const ICONS: Record<string, string> = {
  R02: "M9 4v6M15 4v6M6 10h12v3a6 6 0 0 1-12 0zM12 19v3",
  R03: "M3 9h18M3 19h18M5 9v12M19 9v12M8 9V4h5v5M11 19v-5h6v5",
  R04: "M3 6h18M6 6v9a6 6 0 0 0 12 0V6M10 10v5M14 10v5",
  R05: "M6 21V3h12v18M3 21h18M6 15h12M6 18h12M14.5 10v1",
  R06: "M6 13l7-6 7 6M8 12v6h10v-6M5 22h16M2 9V3M0 5l2-2 2 2",
  R07: "M3 4h18v16H3zM3 12h18M10 4v8M15 12v8",
  R08: "M6 3h12v18H6zM9 8l1 1 2-2M14.5 8H15M9 14l1 1 2-2M14.5 14H15",
};

export function RuleIcon({ id }: { id: string }) {
  return (
    <span className="rule-icon" aria-hidden="true">
      <svg viewBox="-1 0 26 24">
        <path d={ICONS[id] ?? "M12 5v9M12 18v.5"} />
      </svg>
    </span>
  );
}
