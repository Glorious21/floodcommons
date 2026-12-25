import { useState } from "react";
import { evaluate } from "../engine/evaluate";
import { displayValue } from "./fields";
import { headline } from "./headline";
import { HouseThumb } from "./HouseThumb";
import { library } from "./library";
import type { HouseRecord, Visibility } from "./storage";
import { Waves } from "./Waves";

const LEVELS: { value: Visibility; name: string; meaning: string; icon: string }[] = [
  {
    value: "private",
    name: "Private",
    meaning: "Only the household would see this record.",
    icon: "M6 11V8a6 6 0 0 1 12 0v3M4 11h16v10H4z",
  },
  {
    value: "community",
    name: "Community",
    meaning:
      "People approved under agreed community rules would see it. Those rules and roles are proposed and do not exist yet.",
    icon: "M8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M1.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 4.5 6",
  },
  {
    value: "public",
    name: "Public",
    meaning: "Anyone would see one broad area only. They would not see this house, its answers or its location.",
    icon: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2c6 6 6 14 0 20M12 2c-6 6-6 14 0 20",
  },
];
const PUBLIC_MINIMUM = 5;
const FACTS = [
  ["Flood", "flood_depth_outside_cm"],
  ["Floor", "floor_height_cm"],
  ["Electrics", "lowest_electrical_point_cm"],
] as const;

interface Props {
  records: HouseRecord[];
  onVisibility: (record: HouseRecord, visibility: Visibility) => void;
  onDelete: (record: HouseRecord) => void;
}

function RecordCard({ record, onVisibility, onDelete }: { record: HouseRecord } & Omit<Props, "records">) {
  const [confirming, setConfirming] = useState(false);
  const result = evaluate(record.assessment, library);
  const referral = "referral" in result && result.referral;
  return (
    <article className="record">
      <a className="picture" href={`#/results/${record.id}`} tabIndex={-1} aria-hidden="true">
        <HouseThumb assessment={record.assessment} />
      </a>
      <div className="about">
        <p className={`outcome ${referral ? "warn" : ""}`}>{headline(result)}</p>
        <h2>Record {record.number}</h2>
        <p className="help">
          Consent given. Last changed{" "}
          {new Date(record.updatedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.
        </p>
        <dl className="facts">
          {FACTS.map(([name, field]) => (
            <div key={field}>
              <dt>{name}</dt>
              <dd>{displayValue(field, record.assessment[field])}</dd>
            </div>
          ))}
        </dl>
        <fieldset className="levels">
          <legend>Who could see it, once sharing exists</legend>
          <div>
            {LEVELS.map(({ value, name, icon }) => (
              <label key={value}>
                <input
                  type="radio"
                  name={`visibility-${record.id}`}
                  checked={record.visibility === value}
                  onChange={() => onVisibility(record, value)}
                />
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={icon} />
                </svg>
                <span>{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="meaning" aria-live="polite">
          {LEVELS.find((level) => level.value === record.visibility)?.meaning}{" "}
          {record.visibility !== "private" && "For now it stays on this device."}
        </p>

        {confirming ? (
          <div className="confirm" role="group" aria-label={`Delete record ${record.number}`}>
            <p>
              Delete record {record.number} from this device? This cannot be undone. Reports you already
              downloaded will remain.
            </p>
            <div className="actions">
              <button type="button" className="danger" autoFocus onClick={() => onDelete(record)}>
                Delete record
              </button>
              <button type="button" onClick={() => setConfirming(false)}>
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <div className="actions">
            <a className="button primary" href={`#/results/${record.id}`}>
              View results
            </a>
            <a className="button" href={`#/edit/${record.id}`}>
              Correct
            </a>
            <button type="button" className="quiet" onClick={() => setConfirming(true)}>
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

export function Records({ records, onVisibility, onDelete }: Props) {
  const publicCount = records.filter((r) => r.visibility === "public").length;
  return (
    <>
      <section className="head">
        <div>
          <h1>Saved records</h1>
          <p className="lead">
            You decide what happens to each record. Everything stays in this browser. Sharing is not switched on
            yet, so the levels only show how it would work.
          </p>
        </div>
        {records.length > 0 && (
          <a className="button primary big" href="#/assess">
            Describe another house
          </a>
        )}
        <Waves />
      </section>

      <div className="content lifted">
        {records.length === 0 ? (
          <div className="empty">
            <HouseThumb assessment={{ floor_height_cm: 110, flood_depth_outside_cm: 60, housing_type: "stilt" }} />
            <div>
              <h2>No records are saved on this device.</h2>
              <p>Describe your house and it will appear here, with its water line and its options.</p>
              <a className="button primary big" href="#/assess">
                Describe your house
              </a>
            </div>
          </div>
        ) : (
          <div className={`records ${records.length === 1 ? "single" : ""}`}>
            {[...records].reverse().map((record) => (
              <RecordCard key={record.id} record={record} onVisibility={onVisibility} onDelete={onDelete} />
            ))}
          </div>
        )}

        {publicCount > 0 && (
          <section className="public-view">
            <div>
              <h2>What the public would see</h2>
              <p>Small numbers are hidden so one house cannot be picked out.</p>
            </div>
            <dl>
              <div>
                <dt>Area</dt>
                <dd>Demo zone (whole community)</dd>
              </div>
              <div>
                <dt>Public records</dt>
                <dd>{publicCount < PUBLIC_MINIMUM ? `Fewer than ${PUBLIC_MINIMUM}` : publicCount}</dd>
              </div>
            </dl>
          </section>
        )}
      </div>
    </>
  );
}
