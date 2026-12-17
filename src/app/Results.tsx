import { evaluate, type Option } from "../engine/evaluate";
import { displayValue, LABELS, withLabels } from "./fields";
import { headline } from "./headline";
import { HouseDiagram } from "./HouseDiagram";
import { HouseScene } from "./HouseScene";
import { library, NOTHING_MATCHED } from "./library";
import { downloadReport } from "./report";
import { RuleIcon } from "./RuleIcon";
import type { HouseRecord } from "./storage";
import { Waves } from "./Waves";

function OptionCard({ option, position }: { option: Option; position: number }) {
  return (
    <li className="option">
      <div className="what">
        <RuleIcon id={option.rule_id} />
        <h3>
          <span className="numeral">{position}</span> {option.name}
        </h3>
        {option.label && <p className="general">{option.label}</p>}
        <p>{option.recommend}</p>
        <p className="trace">
          Rule {option.rule_id}. {option.reviewed ? "Reviewed by a professional." : "Not yet reviewed by a professional."}
          {option.requires_professional && " Needs a qualified professional."}
        </p>
      </div>
      <dl>
        <div>
          <dt>Why it matched</dt>
          <dd>{option.why}</dd>
        </div>
        <div>
        <dt>This assumes</dt>
        <dd>
          {option.assumptions.length > 1 ? (
            <ul>
              {option.assumptions.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          ) : (
            (option.assumptions[0] ?? "Nothing listed in the rules file")
          )}
        </dd>
        </div>
        <div className="careful">
          <dt>Caution</dt>
          <dd>{option.caution}</dd>
        </div>
      </dl>
    </li>
  );
}

export function Results({ record }: { record: HouseRecord }) {
  const result = evaluate(record.assessment, library);
  const hasOptions = "options" in result;
  const referral = hasOptions ? result.referral : null;
  const derived = "derived" in result ? result.derived : null;
  const inside = derived?.water_above_floor_cm ?? 0;
  const edit = `#/edit/${record.id}`;

  let text = NOTHING_MATCHED;
  if (referral) text = referral.message;
  else if (hasOptions && result.options.length) text = "The most important come first. Each one shows the rule behind it.";
  else if ("message" in result) text = withLabels(result.message);

  return (
    <>
      <section className={`verdict ${referral ? "referral" : ""}`}>
        <div className="told">
        <div role={referral ? "alert" : undefined}>
          <p className="trace">
            Record {record.number}
            {referral && `, rule ${referral.rule_id}`}
            {result.status === "insufficient_evidence" && `, rule ${result.rule_id}`}
          </p>
          <h1>{headline(result)}</h1>
          <p className="lead">{text}</p>
        </div>
        {derived && (
          <p className="inside">
            <b>
              {inside}
              <span>cm</span>
            </b>
            {inside > 0 ? "of water above the indoor floor" : "of water reached the indoor floor"}
          </p>
        )}
        <div className="actions">
          {result.status === "insufficient_evidence" ? (
            <a className="button primary" href={edit}>
              Complete the answers
            </a>
          ) : (
            <button type="button" className="primary" onClick={() => downloadReport(record, result)}>
              Download report
            </button>
          )}
          <a className="button" href={edit}>
            Correct answers
          </a>
          <a className="button" href="#/records">
            Sharing and deleting
          </a>
        </div>
        </div>
        <HouseScene assessment={record.assessment} labels />
        <Waves />
      </section>

      <div className="content">

      {hasOptions && result.options.length > 0 && (
        <section>
          {referral && <h2>General information while you arrange that</h2>}
          <ol className="options">
            {result.options.map((option, index) => (
              <OptionCard key={option.rule_id} option={option} position={index + 1} />
            ))}
          </ol>
          {result.cut_off.length > 0 && (
            <p className="help">
              Only the first {library.output_rules.max_shown} are shown. Also matched: {result.cut_off.join(", ")}.
            </p>
          )}
          <p>
            Not sure why something is here? <a href={`#/assistant/${record.id}`}>Ask about this result</a>
          </p>
        </section>
      )}

      <section className="numbers">
        <h2>The numbers behind this</h2>
        <div className="pair">
          <HouseDiagram assessment={record.assessment} />
          <div>
            {derived && (
              <>
                <dl className="values">
                  {Object.entries(derived).map(([name, value]) => (
                    <div key={name}>
                      <dt>{LABELS[name] ?? name}</dt>
                      <dd>{value} cm</dd>
                    </div>
                  ))}
                </dl>
                <p className="help">
                  Suggested heights are above outside ground: the flood level plus a demo margin of{" "}
                  {library.thresholds.freeboard_cm} cm. The floor height is indicative only, never a design value.
                </p>
              </>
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
          </div>
        </div>
      </section>
      </div>
    </>
  );
}
