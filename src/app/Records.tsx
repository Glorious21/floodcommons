import { useState } from "react";
import type { HouseRecord, Visibility } from "./storage";

const LEVELS: { value: Visibility; name: string; meaning: string }[] = [
  { value: "private", name: "Private", meaning: "Only the household would see this record." },
  {
    value: "community",
    name: "Community",
    meaning:
      "People approved under agreed community rules would see it. Those rules and roles are proposed and do not exist yet.",
  },
  {
    value: "public",
    name: "Public",
    meaning:
      "Anyone would see one broad area only. They would not see this house, its answers or its location.",
  },
];
const PUBLIC_MINIMUM = 5;

interface Props {
  records: HouseRecord[];
  onVisibility: (record: HouseRecord, visibility: Visibility) => void;
  onDelete: (record: HouseRecord) => void;
}

export function Records({ records, onVisibility, onDelete }: Props) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const publicCount = records.filter((r) => r.visibility === "public").length;

  return (
    <>
      <h1>Saved records</h1>
      <p className="lead">
        You decide what happens to each record. In this prototype everything stays in this browser, so
        these sharing levels only show how it would work. Nothing is shared.
      </p>

      {records.length === 0 && (
        <div className="notice">
          <p>No records are saved on this device.</p>
          <a className="button primary" href="#/">
            Start an assessment
          </a>
        </div>
      )}

      {records.map((record) => (
        <article key={record.id} className="record">
          <h2>Record {record.number}</h2>
          <p>
            Consent given. Last changed{" "}
            {new Date(record.updatedAt).toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
            .
          </p>
          <fieldset className="levels">
            <legend>Who could see it</legend>
            {LEVELS.map(({ value, name }) => (
              <label key={value}>
                <input
                  type="radio"
                  name={`visibility-${record.id}`}
                  checked={record.visibility === value}
                  onChange={() => onVisibility(record, value)}
                />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
          <p aria-live="polite">
            {LEVELS.find((level) => level.value === record.visibility)?.meaning}
          </p>

          {confirming === record.id ? (
            <div className="confirm" role="group" aria-label={`Delete record ${record.number}`}>
              <p>
                Delete record {record.number} from this device? This cannot be undone. Reports you
                already downloaded will remain.
              </p>
              <div className="actions">
                <button type="button" className="danger" autoFocus onClick={() => onDelete(record)}>
                  Delete record
                </button>
                <button type="button" onClick={() => setConfirming(null)}>
                  Keep it
                </button>
              </div>
            </div>
          ) : (
            <div className="actions">
              <a className="button" href={`#/results/${record.id}`}>
                View results
              </a>
              <a className="button" href={`#/edit/${record.id}`}>
                Correct
              </a>
              <button type="button" onClick={() => setConfirming(record.id)}>
                Delete
              </button>
            </div>
          )}
        </article>
      ))}

      {publicCount > 0 && (
        <section>
          <h2>What the public would see</h2>
          <dl className="values">
            <div>
              <dt>Area</dt>
              <dd>Demo zone (whole community)</dd>
            </div>
            <div>
              <dt>Public records</dt>
              <dd>{publicCount < PUBLIC_MINIMUM ? `Fewer than ${PUBLIC_MINIMUM}` : publicCount}</dd>
            </div>
          </dl>
          <p className="help">Small numbers are hidden so one house cannot be picked out.</p>
        </section>
      )}
    </>
  );
}
