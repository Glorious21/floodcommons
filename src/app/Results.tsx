import { evaluate, type Option } from "../engine/evaluate";
import { displayValue, LABELS, withLabels } from "./fields";
import { HouseDiagram } from "./HouseDiagram";
import { library, NOTHING_MATCHED } from "./library";
import { downloadReport } from "./report";
import type { HouseRecord } from "./storage";

function OptionCard({ option, position }: { option: Option; position: number }) {
  return (
    <li className="option">
      <h3>
        <span className="position">{position}</span> {option.name}
      </h3>
      {option.label && <p className="general">{option.label}</p>}
      <p>{option.recommend}</p>
      <dl>
        <dt>Why it matched</dt>
        <dd>{option.why}</dd>
        <dt>This assumes</dt>
        <dd>
          {option.assumptions.length ? (
            <ul>
              {option.assumptions.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          ) : (
            "Nothing listed in the rules file"
          )}
        </dd>
        <dt>Caution</dt>
        <dd>{option.caution}</dd>
      </dl>
      <p className="trace">
        Rule {option.rule_id}.{" "}
        {option.reviewed ? "Reviewed by a professional." : "Not yet reviewed by a professional."}
        {option.requires_professional && " Needs a qualified professional."}
      </p>
    </li>
  );
}

export function Results({ record }: { record: HouseRecord }) {
  const result = evaluate(record.assessment, library);
  const hasOptions = "options" in result;
  const edit = `#/edit/${record.id}`;

  return (
    <>
      <p className="demo-banner" role="note">
        {library.meta.banner_text}
      </p>
      <h1>Results for record {record.number}</h1>

      {hasOptions && result.referral && (
        <div className="referral" role="alert">
          <h2>See a qualified professional first</h2>
          <p>{result.referral.message}</p>
          <p className="trace">Rule {result.referral.rule_id}</p>
        </div>
      )}

      {result.status === "insufficient_evidence" && (
        <div className="notice">
          <h2>More information needed</h2>
          <p>{withLabels(result.message)}</p>
          <a className="button primary" href={edit}>
            Complete the answers
          </a>
          <p className="trace">Rule {result.rule_id}</p>
        </div>
      )}
      {(result.status === "no_flooding" || result.status === "no_consent") && (
        <div className="notice">
          <p>{result.message}</p>
        </div>
      )}
      {hasOptions && result.options.length === 0 && (
        <div className="notice">
          <p>{NOTHING_MATCHED}</p>
        </div>
      )}

      {hasOptions && result.options.length > 0 && (
        <section>
          <h2>{result.referral ? "General information" : "Options that match, most important first"}</h2>
          <ol className="options">
            {result.options.map((option, index) => (
              <OptionCard key={option.rule_id} option={option} position={index + 1} />
            ))}
          </ol>
          {result.cut_off.length > 0 && (
            <p className="help">
              Only the first {library.output_rules.max_shown} are shown. Also matched:{" "}
              {result.cut_off.join(", ")}.
            </p>
          )}
        </section>
      )}

      {"derived" in result && (
        <section>
          <h2>Calculated heights</h2>
          <div className="heights">
            <HouseDiagram assessment={record.assessment} />
            <dl className="values">
              {Object.entries(result.derived).map(([name, value]) => (
                <div key={name}>
                  <dt>{LABELS[name] ?? name}</dt>
                  <dd>{value} cm</dd>
                </div>
              ))}
            </dl>
          </div>
          <p className="help">
            Suggested heights are above outside ground: the flood level plus a demo margin of{" "}
            {library.thresholds.freeboard_cm} cm. The floor height is indicative only, never a design
            value.
          </p>
        </section>
      )}

      <details>
        <summary>Answers used</summary>
        <dl className="values">
          {Object.keys(LABELS)
            .filter((field) => field in record.assessment)
            .map((field) => (
              <div key={field}>
                <dt>{LABELS[field]}</dt>
                <dd>{displayValue(field, record.assessment[field])}</dd>
              </div>
            ))}
        </dl>
      </details>

      <div className="actions">
        <button type="button" className="primary" onClick={() => downloadReport(record, result)}>
          Download report
        </button>
        <a className="button" href={edit}>
          Correct answers
        </a>
        <a className="button" href="#/records">
          Sharing and deleting
        </a>
      </div>
    </>
  );
}
