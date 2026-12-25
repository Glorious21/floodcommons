import { useEffect, useRef, useState } from "react";
import { askOllama, DEFAULT_MODEL } from "../../assistant/ollama";
import { answerQuestion, REFUSALS, type Answer } from "../../assistant/questions";
import { LABELS, valueLabel } from "./fields";
import { library } from "./library";
import type { HouseRecord } from "./storage";
import { useAssistant } from "./useAssistant";
import { Waves } from "./Waves";

const label = (name: string) => LABELS[name] ?? valueLabel(name);
const STATUS = {
  shown: "Shown for this house",
  "matched, not shown": "Matched this house, but not shown",
  "did not match": "Did not match this house",
};
const TRY = ["Why raise the sockets?", "When do door barriers apply?", "Is my house safe?"];

function Reply({ answer }: { answer: Answer }) {
  if (answer.kind === "refusal") return <p className="refusal">{REFUSALS[answer.reason]}</p>;
  return (
    <>
      {answer.rules.map((rule) => (
        <article key={rule.id} className="cited">
          <h3>
            <span>{rule.id}</span> {rule.name}
          </h3>
          {rule.status && <p className="help">{STATUS[rule.status]}</p>}
          <dl>
            {rule.lines.map((line) => (
              <div key={line.label}>
                <dt>{line.label}</dt>
                <dd>{line.text}</dd>
              </div>
            ))}
          </dl>
        </article>
      ))}
    </>
  );
}

export function Assistant({ record }: { record?: HouseRecord }) {
  const { state, connect } = useAssistant();
  const [question, setQuestion] = useState("");
  const [log, setLog] = useState<{ question: string; answer: Answer | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    request.current = new AbortController();
    setBusy(true);
    setQuestion("");
    let answer: Answer | null = null;
    try {
      answer = await answerQuestion(text, library, label, askOllama(undefined, request.current.signal), record?.assessment);
    } catch {
      /* shown as a failed question */
    }
    setLog((old) => [{ question: text, answer }, ...old]);
    setBusy(false);
  }

  return (
    <>
      <section className="head">
        <div>
          <h1>Ask about the rules</h1>
          <p className="lead">
            The assistant finds the rule your question is about and shows you its exact words.
            {record && ` It is looking at record ${record.number}.`}
          </p>
        </div>
        <Waves />
      </section>

      <div className="content lifted assistant">
        {state === "ready" ? (
          <section className="ask">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(question);
              }}
            >
              <label htmlFor="question">Your question</label>
              <div>
                <input
                  id="question"
                  value={question}
                  maxLength={300}
                  autoComplete="off"
                  placeholder="English or Pidgin"
                  onChange={(e) => setQuestion(e.target.value)}
                />
                <button type="submit" className="primary big" disabled={busy || !question.trim()}>
                  Ask
                </button>
              </div>
              <p className="tries">
                {TRY.map((text) => (
                  <button key={text} type="button" disabled={busy} onClick={() => void send(text)}>
                    {text}
                  </button>
                ))}
              </p>
            </form>
            <div className="log" aria-live="polite">
              {busy && <p className="help">Looking through the rules. This can take a while on a laptop.</p>}
              {log.map((entry, index) => (
                <div key={log.length - index}>
                  <h2>{entry.question}</h2>
                  {entry.answer ? (
                    <Reply answer={entry.answer} />
                  ) : (
                    <p className="error">The model did not answer. Check that Ollama is running, then ask again.</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="ask">
            <h2>It runs on your own computer</h2>
            <p>
              The assistant uses a small open model that never sends your words anywhere, so it needs a laptop or a
              community computer. Everything else on this site works without it.
            </p>
            <ol className="setup">
              <li>
                Install <a href="https://ollama.com/download">Ollama</a>, the free program that runs the model.
              </li>
              <li>
                Download the model with this command: <code>ollama pull {DEFAULT_MODEL}</code>
              </li>
              <li>
                Allow this site to use it: set <code>OLLAMA_ORIGINS</code> to <code>{window.location.origin}</code>, then
                restart Ollama.
              </li>
            </ol>
            <button type="button" className="primary big" disabled={state === "checking"} onClick={() => void connect()}>
              {state === "checking" ? "Looking for the model…" : "Connect"}
            </button>
            <p className="help" aria-live="polite">
              {state === "no-model" && `Ollama is running, but ${DEFAULT_MODEL} is not downloaded yet.`}
              {state === "off" && "Not connected. Your browser may ask for permission to reach this computer."}
            </p>
          </section>
        )}

        <section>
          <h2>What it can do</h2>
          <ul className="can">
            <li>
              <h3>Read a field note</h3>
              <p>It suggests form answers and shows the words each one came from. You approve them one by one.</p>
              <a href="#/assess">Describe your house</a>
            </li>
            <li>
              <h3>Explain a rule</h3>
              <p>It shows when a rule applies, what it assumes and what to be careful about.</p>
              <a href="#/home/rules">See all the rules</a>
            </li>
            <li>
              <h3>Say no</h3>
              <p>It refuses to judge whether a building is safe, predict floods or answer anything outside the rules.</p>
              <a href="#/home/limits">What this app will not do</a>
            </li>
          </ul>
        </section>
      </div>
    </>
  );
}
