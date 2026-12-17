import { useEffect, useRef, useState, type CSSProperties } from "react";
import { evaluate } from "../engine/evaluate";
import { EXAMPLES } from "./examples";
import { HouseScene, reducedMotion } from "./HouseScene";
import { library } from "./library";

const SAMPLE = EXAMPLES[0]!.answers;
const START = 45;
const MOST = 150;
const CODE = "https://github.com/Glorious21/floodcommons";

function FloodTheHouse() {
  const [depth, setDepth] = useState(() => (reducedMotion() ? START : 0));
  const [touched, setTouched] = useState(false);
  const intro = useRef(0);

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
      <HouseScene assessment={answers} />
      <div className="try">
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
        </div>
        <div className={`answer ${referral ? "warn" : ""}`} aria-live={touched ? "polite" : "off"}>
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
        <p className="small">{library.meta.banner_text}</p>
      </div>
    </>
  );
}

const STEPS = [
  { title: "Describe the house", text: "Its walls, its drains and how it looks today. Tap the closest match. Skip what you don't know." },
  { title: "Set the water", text: "Give three heights, all measured from the ground outside. The house on screen moves with your numbers." },
  { title: "Compare your options", text: "See what matches, why it matched, what it assumes and what to be careful about. Save it as a report." },
];

function Waves() {
  return (
    <svg className="surface" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 50c180-50 300-50 480-10s300 50 480 10 300-40 480 0v40H0z" />
      <path d="M0 64c200-36 320-30 480 0s320 30 480 0 320-30 480 4v22H0z" />
    </svg>
  );
}

export function Landing() {
  const rules = [...library.rules].sort((a, b) => a.priority - b.priority || (a.id < b.id ? -1 : 1));
  return (
    <div className="landing">
      <section className="hero">
        <div className="pitch">
          <h1>
            Before the water rises, <span>know your options.</span>
          </h1>
          <p>
            FloodCommons helps households on the Lagos waterfront compare ways to adapt a home to flooding.
            It is free, it works without internet, and your answers stay on your device.
          </p>
          <div className="actions">
            <a className="button primary big" href="#/assess">
              Check a house
            </a>
            <a className="button ghost big" href="#/home/how">
              How it works
            </a>
          </div>
        </div>
        <div className="demo">
          <FloodTheHouse />
        </div>
        <Waves />
      </section>

      <div className="shore">
        <section id="how" className="band">
          <h2>Three steps to your options</h2>
          <ol className="steps">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <span className="numeral">{i + 1}</span>
                <h3>{step.title}</h3>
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
            <p className="flag">None of these rules has been reviewed by a qualified professional yet.</p>
          </div>
          <div className="rules">
            {rules.map((rule) => (
              <details key={rule.id} name="rules">
                <summary>
                  <span>{rule.id}</span>
                  {rule.name}
                </summary>
                <div>
                  <p>
                    <strong>Shown when:</strong> {rule.why}
                  </p>
                  <p>
                    <strong>Caution:</strong> {rule.caution}
                  </p>
                </div>
              </details>
            ))}
          </div>
        </section>

        <section id="data" className="band">
          <h2>Your house, your record</h2>
          <div className="bento">
            <article className="tall">
              <h3>It stays on your device</h3>
              <p>No account and no server. Records live in your own browser, and nothing is saved until you agree.</p>
              <svg viewBox="0 0 220 150" aria-hidden="true">
                <rect x="66" y="6" width="88" height="138" rx="14" className="b-phone" />
                <path d="m110 42 30 24v34H80V66z" className="b-house" />
                <path d="M72 106c13-7 25-7 38 0s25 7 38 0v24a8 8 0 0 1-8 8H80a8 8 0 0 1-8-8z" className="b-water" />
              </svg>
            </article>
            <article>
              <h3>It works offline</h3>
              <p>Open it once with internet. After that, the whole app runs without it.</p>
            </article>
            <article>
              <h3>You can change your mind</h3>
              <p>Correct a record or delete it whenever you like.</p>
            </article>
            <article className="wide">
              <h3>Sharing is yours to decide</h3>
              <p>
                Try Private, Community and Public levels. Today they only show how sharing could work: nothing is
                shared, and the community roles behind them are still a proposal.
              </p>
            </article>
          </div>
        </section>

      </div>

      <div className="deep-water">
        <Waves />
        <section className="band limits">
          <h2>What it will not do</h2>
          <ul>
            <li>Tell you a building is safe or structurally sound.</li>
            <li>Predict the next flood.</li>
            <li>Replace an architect, engineer or electrician.</li>
          </ul>
          <p>
            This is an early prototype that uses made-up data. Its guidance has not been checked for Lagos
            waterfront construction.
          </p>
        </section>

        <section className="band close">
          <h2>Start with one house.</h2>
          <a className="button primary big" href="#/assess">
            Check a house
          </a>
          <p>
            Open source. <a href={CODE}>Read the code and the rules</a>
          </p>
        </section>
      </div>
    </div>
  );
}
