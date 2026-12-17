import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { findInvalid, type Assessment } from "../engine/evaluate";
import { EXAMPLES } from "./examples";
import { LABELS, valueLabel } from "./fields";
import { HouseDiagram } from "./HouseDiagram";
import { library } from "./library";

interface Props {
  initial: Assessment;
  editing: number | null;
  onSubmit: (assessment: Assessment) => void;
}

const { allowed_values, validation } = library.fields;

export function AssessmentForm({ initial, editing, onSubmit }: Props) {
  const [answers, setAnswers] = useState<Assessment>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const form = useRef<HTMLFormElement>(null);
  const consent = answers.consent === true;

  const set = (field: string, value: unknown) => {
    setAnswers((old) => ({ ...old, [field]: value }));
    setErrors(({ [field]: _removed, ...rest }) => rest);
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!consent) return;
    const problems = findInvalid(answers, library);
    setErrors(Object.fromEntries(problems.map((p) => [p.field, p.message])));
    if (problems[0]) form.current?.querySelector<HTMLElement>(`#${problems[0].field}`)?.focus();
    else onSubmit(answers);
  }

  const describe = (field: string, help?: string) =>
    [help && `${field}-help`, errors[field] && `${field}-error`].filter(Boolean).join(" ") ||
    undefined;

  const wrap = (field: string, help: string | undefined, control: ReactNode) => (
    <div className="field">
      <label htmlFor={field}>{LABELS[field]}</label>
      {help && (
        <p className="help" id={`${field}-help`}>
          {help}
        </p>
      )}
      {control}
      {errors[field] && (
        <p className="error" id={`${field}-error`}>
          {errors[field]}
        </p>
      )}
    </div>
  );

  const numberField = (field: string, unit: string, help?: string) => {
    const limits = validation[field]!;
    const value = answers[field];
    return wrap(
      field,
      help,
      <span className="number">
        <input
          id={field}
          type="number"
          inputMode={unit === "cm" ? "decimal" : "numeric"}
          step={unit === "cm" ? "any" : 1}
          min={limits.min}
          max={limits.max}
          value={typeof value === "number" ? value : ""}
          aria-invalid={errors[field] ? true : undefined}
          aria-describedby={describe(field, help)}
          onChange={(e) => set(field, e.target.value === "" ? null : Number(e.target.value))}
        />
        <span>{unit}</span>
      </span>,
    );
  };

  const selectField = (field: string, help?: string) =>
    wrap(
      field,
      help,
      <select
        id={field}
        value={String(answers[field] ?? "")}
        aria-describedby={describe(field, help)}
        onChange={(e) => set(field, e.target.value || null)}
      >
        <option value="">Choose</option>
        {allowed_values[field]!.map((value) => (
          <option key={value} value={value}>
            {valueLabel(value)}
          </option>
        ))}
      </select>,
    );

  const vulnerable = answers.has_vulnerable_occupants;

  return (
    <form ref={form} onSubmit={submit} noValidate>
      <h1>{editing === null ? "Compare flood options for a house" : `Correct record ${editing}`}</h1>
      <p className="lead">
        Answer a few questions about the house and past floods. You will see which options in the
        rules file match, and why. This tool cannot tell you if a building is safe.
      </p>

      <div className={`consent ${consent ? "given" : ""}`}>
        <input
          id="consent"
          type="checkbox"
          checked={consent}
          aria-describedby="consent-help"
          onChange={(e) => set("consent", e.target.checked)}
        />
        <div>
          <label htmlFor="consent">I agree to record these answers on this device</label>
          <p id="consent-help">
            {consent || editing === null
              ? "They stay in this browser and are not sent anywhere. Use made-up answers only: no real names or addresses."
              : "To withdraw consent, go to Saved records and delete this record."}
          </p>
        </div>
      </div>
      {!consent && <p className="gate">{library.consent_message}</p>}

      <fieldset className="all" disabled={!consent}>
        <legend className="sr-only">Assessment</legend>

        {editing === null && (
          <div className="field example">
            <label htmlFor="example">Fill in a made-up house</label>
            <select
              id="example"
              defaultValue=""
              onChange={(e) => {
                const example = EXAMPLES[Number(e.target.value)];
                if (e.target.value === "" || !example) return;
                setAnswers({ ...example.answers, consent: true });
                setErrors({});
              }}
            >
              <option value="">Choose an example</option>
              {EXAMPLES.map((example, index) => (
                <option key={example.name} value={index}>
                  {example.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <section>
          <h2>The house</h2>
          <div className="fields">
            {selectField("housing_type")}
            {selectField("wall_material")}
            {selectField("building_condition", "What you can see. This is not a structural check.")}
          </div>
        </section>

        <section>
          <h2>Heights</h2>
          <p>Measure everything up from the ground outside, at the wall of the house.</p>
          <div className="heights">
            <HouseDiagram assessment={answers} />
            <div>
              {numberField(
                "flood_depth_outside_cm",
                "cm",
                "The worst flood you remember. Use a water mark on the wall if there is one.",
              )}
              {numberField(
                "floor_height_cm",
                "cm",
                "From outside ground up to the finished floor inside.",
              )}
              {numberField(
                "lowest_electrical_point_cm",
                "cm",
                "The lowest socket, switch or meter board.",
              )}
              {selectField("flood_mark_source", "Optional")}
            </div>
          </div>
        </section>

        <section>
          <h2>Flooding and drains</h2>
          <div className="fields">
            {numberField(
              "flood_frequency_per_year",
              "times",
              "How often water reaches the house or yard.",
            )}
            {selectField("drainage_condition")}
          </div>
        </section>

        <section>
          <h2>The household (optional)</h2>
          <div className="fields">
            {numberField("occupants", "people")}
            {wrap(
              "has_vulnerable_occupants",
              undefined,
              <select
                id="has_vulnerable_occupants"
                value={typeof vulnerable === "boolean" ? String(vulnerable) : ""}
                onChange={(e) =>
                  set(
                    "has_vulnerable_occupants",
                    e.target.value === "" ? null : e.target.value === "true",
                  )
                }
              >
                <option value="">Choose</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>,
            )}
          </div>
        </section>

        <button type="submit" className="primary">
          {editing === null ? "Compare options" : "Save and compare options"}
        </button>
      </fieldset>
    </form>
  );
}
