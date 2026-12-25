import { useEffect, useRef, useState, type CSSProperties } from "react";
import { evaluate } from "../engine/evaluate";
import { ChoiceIcon } from "./ChoiceIcon";
import { EXAMPLES } from "./examples";
import { HouseDiagram } from "./HouseDiagram";
import { HouseScene, reducedMotion } from "./HouseScene";
import { library } from "./library";
import { RuleIcon } from "./RuleIcon";
import { Waves } from "./Waves";

const SAMPLE = EXAMPLES[0]!.answers;
const START = 45;
const MOST = 150;

function FloodTheHouse() {
  const [depth, setDepth] = useState(() => (reducedMotion() ? START : 0));
  const [touched, setTouched] = useState(false);
  const intro = useRef(0);
  const spot = useRef<HTMLDivElement>(null);

  // On arrival the water rises once to the sample level.
  useEffect(() => {
    if (reducedMotion()) return;
    const begin = performance.now() + 500;
    const tick = (now: number) => {
      const t = Math.min(Math.max((now - begin) / 1600, 0), 1);
      setDepth(Math.round(START * (1 - (1 - t) ** 3)));
      if (t < 1) intro.current = requestAnimationFrame(tick);
    };
    intro.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(intro.current);
  }, []);

  const answers = { ...SAMPLE, flood_depth_outside_cm: depth, flood_frequency_per_year: depth ? 3 : 0 };
  const result = evaluate({ ...answers, consent: true }, library);
  const referral = result.status === "referral";
  const options = "options" in result ? result.options : [];

  return (
    <>
      <HouseScene assessment={answers} spot={spot} />
      <div className="spot" ref={spot} />
      <div className={`try ${referral ? "warn" : ""}`}>
        <p className="depth" aria-hidden="true">
          {depth}
          <span>cm</span>
        </p>
        <div className="drag">
        <label htmlFor="try-depth">Drag to flood this sample house</label>
        <input
          id="try-depth"
          type="range"
          min={0}
          max={MOST}
          value={depth}
          aria-valuetext={`${depth} centimetres above outside ground`}
          style={{ "--fill": `${(depth / MOST) * 100}%` } as CSSProperties}
          onChange={(e) => {
            cancelAnimationFrame(intro.current);
            setTouched(true);
            setDepth(Number(e.target.value));
          }}
        />
        <div className="answer" aria-live={touched ? "polite" : "off"}>
          <strong>
            {referral
              ? "See a qualified professional first"
              : result.status === "no_flooding"
                ? "No flooding recorded"
                : `${options.length} options match`}
          </strong>
          <span>
            {referral
              ? `At ${library.thresholds.referral_depth_cm} cm or more, the rules refer you on.`
              : options.length
                ? `First: ${options[0]!.name.toLowerCase()}.`
                : "Raise the water to see what changes."}
          </span>
        </div>
        </div>
      </div>
    </>
  );
}

// The steps follow the hero's sample house, and its options come from the real rules.
const sampleResult = evaluate({ ...SAMPLE, consent: true }, library);
const SAMPLE_OPTIONS = "options" in sampleResult ? sampleResult.options.slice(0, 3) : [];
const HOUSE_TYPES = [
  { type: "masonry", name: "Block or brick" },
  { type: "timber", name: "Timber" },
  { type: "stilt", name: "On stilts" },
  { type: "mixed", name: "Mixed" },
];

const STEPS = [
  {
    title: "Describe the house",
    text: "Its walls, its drains and how it looks today. Tap the closest match. Skip what you don't know.",
    picture: (
      <ul className="kinds" aria-hidden="true">
        {HOUSE_TYPES.map(({ type, name }) => (
          <li key={type} className={type === SAMPLE.housing_type ? "picked" : undefined}>
            <ChoiceIcon type={type} />
            {name}
          </li>
        ))}
      </ul>
    ),
  },
  {
    title: "Set the water",
    text: "Give three heights, all measured from the ground outside. The house on screen moves with your numbers.",
    picture: <HouseDiagram assessment={SAMPLE} />,
  },
  {
    title: "Compare your options",
    text: "See what matches, why it matched, what it assumes and what to be careful about. Save it as a report.",
    picture: (
      <ul className="matches" aria-label="First options for the sample house">
        {SAMPLE_OPTIONS.map((option) => (
          <li key={option.rule_id}>
            <RuleIcon id={option.rule_id} />
            {option.name}
          </li>
        ))}
      </ul>
    ),
  },
];

export function Landing() {
  const rules = [...library.rules].sort((a, b) => a.priority - b.priority || (a.id < b.id ? -1 : 1));
  return (
    <div className="landing">
      <section className="hero">
        <div className="pitch">
          <h1>
            Before the water rises, <span>know your options.</span>
          </h1>
          <a className="button primary big" href="#/assess">
            Describe your house
          </a>
        </div>
        <FloodTheHouse />
        <Waves />
      </section>

      <section className="intro" aria-label="About FloodCommons">
        <div>
          <p className="says">Compare ways to adapt your home to flooding. Made for households on the Lagos waterfront.</p>
          <p>Free to use. Works without internet. Your answers stay on your device.</p>
        </div>
        <div className="actions">
          <a className="button primary big" href="#/assess">
            Describe your house
          </a>
          <a className="more" href="#/home/how">
            How it works
          </a>
        </div>
      </section>

      <div className="shore">
        <section id="how" className="band">
          <h2>Three steps to your options</h2>
          <ol className="steps">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <div className="picture-box">{step.picture}</div>
                <h3>
                  <span className="numeral">{i + 1}</span> {step.title}
                </h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="rules" className="band split">
          <div className="sticky">
            <h2>Every answer comes from a rule you can read</h2>
            <p>
              No hidden scoring. The app checks your answers against an open file of {rules.length} options and
              tells you which rule matched. Open one to see it.
            </p>
          </div>
          <div className="rules">
            {rules.map((rule) => (
              <details key={rule.id} name="rules">
                <summary>
                  <RuleIcon id={rule.id} />
                  {rule.name}
                </summary>
                <div>
                  <p>
                    <strong>Shown when:</strong> {rule.why}
                  </p>
                  <p>
                    <strong>Caution:</strong> {rule.caution}
                  </p>
                  <p className="trace">Rule {rule.id}</p>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section id="data" className="band">
          <h2>Your house, your record</h2>
          <div className="keep">
            <article className="device">
              <h3>It stays on your device</h3>
              <p>No account and no server. Records live in your own browser, and nothing is saved until you agree.</p>
              <svg viewBox="0 0 220 150" aria-hidden="true">
                <rect x="66" y="6" width="88" height="138" rx="14" className="b-phone" />
                <path d="m110 42 30 24v34H80V66z" className="b-house" />
                <path d="M72 106c13-7 25-7 38 0s25 7 38 0v24a8 8 0 0 1-8 8H80a8 8 0 0 1-8-8z" className="b-water" />
              </svg>
            </article>
            <div className="promises">
              <article>
                <h3>It works offline</h3>
                <p>Open it once with internet. After that, the whole app runs without it.</p>
              </article>
              <article>
                <h3>You can change your mind</h3>
                <p>Correct a record or delete it whenever you like.</p>
              </article>
              <article>
                <h3>Sharing is yours to decide</h3>
                <p>
                  Try Private, Community and Public levels. Today they only show how sharing could work: nothing is
                  shared, and the community roles behind them are still a proposal.
                </p>
              </article>
            </div>
          </div>
        </section>

      </div>

      <div className="deep-water">
        <Waves />
        <section id="limits" className="band split limits">
          <h2>What it will not do</h2>
          <ul>
            <li>Tell you a building is safe or structurally sound.</li>
            <li>Predict the next flood.</li>
            <li>Replace an architect, engineer or electrician.</li>
          </ul>
        </section>

        <section className="band split close">
          <h2>See what could help your house.</h2>
          <div>
            <p>Answer a few questions about its walls, floor and past floods. You get a list of options to compare.</p>
            <a className="button primary big" href="#/assess">
              Describe your house
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
