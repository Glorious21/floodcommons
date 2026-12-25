import { useEffect, useRef, useState, type RefObject } from "react";
import type { Assessment } from "../engine/evaluate";
import { HouseDiagram } from "./HouseDiagram";
import type { Anchors, createScene, SceneValues } from "./scene";

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const read = (assessment: Assessment, field: string, fallback: number) => {
  const value = assessment[field];
  return typeof value === "number" && Number.isFinite(value) ? Math.min(Math.max(value, 0), 400) : fallback;
};

/**
 * The 3D house. Shows the flat drawing instead if this device cannot draw 3D.
 * Give a `spot` to fill the whole area with open lagoon and put the house over that element.
 */
export function HouseScene({
  assessment,
  labels = false,
  spot,
}: {
  assessment: Assessment;
  labels?: boolean;
  spot?: RefObject<HTMLElement | null>;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tags = useRef<Partial<Record<keyof Anchors, HTMLSpanElement | null>>>({});
  const scene = useRef<ReturnType<typeof createScene> | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  const values: SceneValues = {
    flood: read(assessment, "flood_depth_outside_cm", 0),
    floor: read(assessment, "floor_height_cm", 20),
    socket: read(assessment, "lowest_electrical_point_cm", 60),
    stilt: assessment.housing_type === "stilt",
    wall: String(assessment.wall_material ?? ""),
  };
  const latest = useRef(values);
  latest.current = values;

  useEffect(() => {
    let cancelled = false;
    const cleanups: (() => void)[] = [];
    import("./scene")
      .then(({ createScene }) => {
        const box = holder.current;
        if (cancelled || !box || !canvas.current) return;
        const view = createScene(canvas.current, latest.current, reducedMotion(), (anchors) => {
          // Keep the floor and electrics labels from covering each other.
          const gap = anchors.floor[1] - anchors.socket[1];
          if (Math.abs(gap) < 36) anchors.floor[1] = anchors.socket[1] + (gap < 0 ? -36 : 36);
          for (const key of ["flood", "floor", "socket"] as const) {
            const tag = tags.current[key];
            if (!tag) continue;
            const label = tag.firstElementChild as HTMLElement;
            const x = Math.max(0, Math.min(anchors[key][0], box.clientWidth - label.offsetWidth - 16));
            tag.style.transform = `translate(${x}px, ${anchors[key][1]}px)`;
          }
        }, Boolean(spot));
        scene.current = view;
        const resize = new ResizeObserver(() => {
          if (!box.clientWidth || !box.clientHeight) return;
          const place = spot?.current?.getBoundingClientRect();
          const from = box.getBoundingClientRect();
          view.resize(
            box.clientWidth,
            box.clientHeight,
            place && { x: place.x - from.x, y: place.y - from.y, width: place.width, height: place.height },
          );
        });
        resize.observe(box);
        if (spot?.current) resize.observe(spot.current);
        // Only draw while it can be seen, to save battery.
        let onScreen = false;
        const update = () => (onScreen && !document.hidden ? view.start() : view.stop());
        const watch = new IntersectionObserver(([entry]) => {
          onScreen = entry!.isIntersecting;
          update();
        });
        watch.observe(box);
        document.addEventListener("visibilitychange", update);
        cleanups.push(
          () => resize.disconnect(),
          () => watch.disconnect(),
          () => document.removeEventListener("visibilitychange", update),
          () => view.dispose(),
        );
        setState("ready");
      })
      .catch(() => !cancelled && setState("failed"));
    return () => {
      cancelled = true;
      scene.current = null;
      cleanups.forEach((run) => run());
    };
  }, []);

  useEffect(() => scene.current?.set(latest.current), [values.flood, values.floor, values.socket, values.stilt, values.wall]);

  if (state === "failed") return <HouseDiagram assessment={assessment} />;

  const given = (field: string) => typeof assessment[field] === "number";
  return (
    <div
      ref={holder}
      className={`scene ${state}`}
      role="img"
      aria-label={`3D view of a waterfront house. Flood level ${values.flood} cm, floor ${values.floor} cm and lowest electrical point ${values.socket} cm above outside ground.`}
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => e.buttons && scene.current?.rotate(e.movementX * 0.006)}
    >
      <canvas ref={canvas} />
      {labels && state === "ready" && (
        <div className="tags" aria-hidden="true">
          {given("flood_depth_outside_cm") && <span ref={(el) => void (tags.current.flood = el)}><b className="t-flood">Flood {values.flood} cm</b></span>}
          {given("floor_height_cm") && <span ref={(el) => void (tags.current.floor = el)}><b>Floor {values.floor} cm</b></span>}
          {given("lowest_electrical_point_cm") && <span ref={(el) => void (tags.current.socket = el)}><b className="t-socket">Electrics {values.socket} cm</b></span>}
        </div>
      )}
    </div>
  );
}
