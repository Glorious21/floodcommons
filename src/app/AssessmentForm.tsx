import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { findInvalid, type Assessment } from "../engine/evaluate";
import { ChoiceIcon } from "./ChoiceIcon";
import { EXAMPLES } from "./examples";
import { displayValue, LABELS, valueLabel } from "./fields";
import { HouseScene } from "./HouseScene";
import { HouseThumb } from "./HouseThumb";
import { library } from "./library";
import { NoteReader } from "./NoteReader";

interface Props {
  initial: Assessment;
  editing: number | null;
  onSubmit: (assessment: Assessment) => void;
}

const { allowed_values, validation } = library.fields;

// Answers the 3D house cannot show by itself, or not clearly.
const SO_FAR = [
  "housing_type",
  "wall_material",
  "building_condition",
  "drainage_condition",
  "flood_frequency_per_year",
  "occupants",
];

const STEPS = [
  { name: "Consent", title: "First, your consent", fields: [] },
  { name: "House", title: "What is the house like?", fields: ["housing_type", "wall_material", "building_condition"] },
  {
    name: "Heights",
    title: "How high did the water come?",
    fields: ["flood_depth_outside_cm", "floor_height_cm", "lowest_electrical_point_cm", "flood_mark_source"],
  },
  { name: "Flooding", title: "How often does it flood?", fields: ["flood_frequency_per_year", "drainage_condition"] },
  { name: "Household", title: "Who lives there?", fields: ["occupants", "has_vulnerable_occupants"] },
];

export function AssessmentForm({ initial, editing, onSubmit }: Props) {
  const first = editing === null ? 0 : 1;
  const [answers, setAnswers] = useState<Assessment>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState(first);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const shown = useRef(step);
  const consent = answers.consent === true;
  const last = step === STEPS.length - 1;

  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo(0, 0);
    heading.current?.focus();
  }, [step]);

  const set = (field: string, value: unknown) => {
    setAnswers((old) => ({ ...old, [field]: value }));
    setErrors(({ [field]: _removed, ...rest }) => rest);
  };

  function next(event: FormEvent) {
    event.preventDefault();
    if (!consent) return;
    const problems = findInvalid(answers, library).filter((p) => last || STEPS[step]!.fields.includes(p.field));
    setErrors(Object.fromEntries(problems.map((p) => [p.field, p.message])));
    const problem = problems[0];
    if (problem) {
      setStep(STEPS.findIndex((s) => s.fields.includes(problem.field)));
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`#${problem.field}`)?.focus());
    } else if (last) onSubmit(answers);
    else setStep(step + 1);
  }

  const help = (field: string, text?: string) =>
    text && (
      <p className="help" id={`${field}-help`}>
        {text}
      </p>
    );

  const number = (field: string, unit: string, text?: string, slider?: number) => {
    const { min, max } = validation[field]!;
    const value = answers[field];
    const known = typeof value === "number" && Number.isFinite(value) ? value : null;
    const by = unit === "cm" ? 5 : 1;
    const nudge = (amount: number) =>
      set(field, known === null ? Math.max(min, 0) : Math.min(max, Math.max(min, known + amount)));
    const error = errors[field];
    return (
      <div className={`field measure ${slider ? "" : "lone"}`}>
        <div>
          <label htmlFor={field}>{LABELS[field]}</label>
          {help(field, text)}
        </div>
        <div className="number">
          <button type="button" aria-label={`Lower: ${LABELS[field]}`} onClick={() => nudge(-by)}>
            <span aria-hidden="true">−</span>
          </button>
          <span className="box">
            <input
              id={field}
              type="number"
              inputMode={unit === "cm" ? "decimal" : "numeric"}
              step={unit === "cm" ? "any" : 1}
              min={min}
              max={max}
              placeholder="–"
              value={known ?? ""}
              aria-invalid={error ? true : undefined}
              aria-describedby={[text && `${field}-help`, error && `${field}-error`].filter(Boolean).join(" ") || undefined}
              onChange={(e) => set(field, e.target.value === "" ? null : Number(e.target.value))}
            />
            <span>{unit}</span>
          </span>
          <button type="button" aria-label={`Raise: ${LABELS[field]}`} onClick={() => nudge(by)}>
            <span aria-hidden="true">+</span>
          </button>
        </div>
        {slider && (
          <input
            type="range"
            min={min}
            max={slider}
            value={Math.min(known ?? 0, slider)}
            aria-label={`${LABELS[field]}, slider`}
            style={{ "--fill": `${(Math.min(known ?? 0, slider) / slider) * 100}%` } as CSSProperties}
            onChange={(e) => set(field, Number(e.target.value))}
          />
        )}
        {error && (
          <p className="error" id={`${field}-error`}>
            {error}
          </p>
        )}
      </div>
    );
  };

  const choices = (field: string, text?: string, yesNo = false) => {
    const options: [unknown, string][] = yesNo
      ? [[true, "Yes"], [false, "No"]]
      : allowed_values[field]!.map((value) => [value, valueLabel(value)]);
    const icons = field === "housing_type";
    return (
      <fieldset className="field" aria-describedby={text ? `${field}-help` : undefined}>
        <legend>{LABELS[field]}</legend>
        {help(field, text)}
        <div className={`choices ${icons ? "pictures" : ""}`}>
          {options.map(([value, label]) => (
            <label key={label}>
              <input type="radio" name={field} checked={answers[field] === value} onChange={() => set(field, value)} />
              {icons && <ChoiceIcon type={String(value)} />}
              {field === "wall_material" && <i className={`swatch ${String(value)}`} />}
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  };

  return (
    <div className={`wizard ${step === 2 ? "measuring" : ""}`}>
      <div className="build">
        <div>
          <HouseScene assessment={answers} labels />
          <ul className="so-far" aria-hidden="true">
            {SO_FAR.filter((field) => answers[field] !== undefined && answers[field] !== null).map((field) => (
              <li key={field}>
                {LABELS[field]} <b>{displayValue(field, answers[field])}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <form ref={form} onSubmit={next} noValidate>
      <ol className="progress" aria-label="Steps">
        {STEPS.slice(first).map((s, i) => {
          const index = i + first;
          return (
            <li key={s.name} className={index < step ? "done" : undefined} aria-current={index === step ? "step" : undefined}>
              <span>{s.name}</span>
            </li>
          );
        })}
      </ol>

      <div className="step" key={step}>
        {editing !== null && <p className="help">Correcting record {editing}</p>}
        <h1 ref={heading} tabIndex={-1}>
          {STEPS[step]!.title}
        </h1>

        {step === 0 && (
          <>
            <label className={`consent ${consent ? "given" : ""}`}>
              <input type="checkbox" checked={consent} onChange={(e) => set("consent", e.target.checked)} />
              <span>
                <strong>I agree to record these answers on this device</strong>
                They stay in this browser and are not sent anywhere. Use made-up answers only: no real names or
                addresses.
              </span>
            </label>
            {!consent && <p className="help">{library.consent_message}</p>}
            {consent && (
              <NoteReader
                onApprove={(approved) => {
                  setAnswers((old) => ({ ...old, ...approved }));
                  setStep(1);
                }}
              />
            )}
            <fieldset className="field samples" disabled={!consent}>
              <legend>In a hurry? Open a made-up house</legend>
              <div>
                {EXAMPLES.map((example) => (
                  <button key={example.name} type="button" onClick={() => onSubmit({ ...example.answers, consent: true })}>
                    <HouseThumb assessment={example.answers} />
                    <span>{example.name}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {step === 1 && (
          <>
            {choices("housing_type")}
            {choices("wall_material")}
            {choices("building_condition", "Only what you can see. This is not a structural check.")}
          </>
        )}

        {step === 2 && (
          <>
              <p>Measure each one up from the ground outside, at the wall of the house.</p>
              {number("flood_depth_outside_cm", "cm", "The worst flood you remember. Use a water mark if there is one.", 200)}
              {number("floor_height_cm", "cm", "Up to the finished floor inside.", 200)}
              {number("lowest_electrical_point_cm", "cm", "The lowest socket, switch or meter board.", 200)}
              {choices("flood_mark_source")}
          </>
        )}

        {step === 3 && (
          <>
            {number("flood_frequency_per_year", "times", "How often water reaches the house or yard in a year.")}
            {choices("drainage_condition")}
          </>
        )}

        {step === 4 && (
          <>
            <p className="lead">This part is optional. You can leave it empty.</p>
            {number("occupants", "people")}
            {choices("has_vulnerable_occupants", undefined, true)}
          </>
        )}
      </div>

      <div className="next">
        {step > first && (
          <button type="button" className="quiet" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        {editing !== null && step === first && (
          <p className="help">
            To withdraw consent, <a href="#/records">delete this record</a>.
          </p>
        )}
        <button type="submit" className="primary big" disabled={!consent}>
          {!last ? "Continue" : editing === null ? "See the options" : "Save and see the options"}
        </button>
      </div>
      </form>
    </div>
  );
}
