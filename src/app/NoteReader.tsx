import { useEffect, useRef, useState } from "react";
import { readNote, type NoteReading } from "../../assistant/notes";
import { askOllama } from "../../assistant/ollama";
import type { Assessment } from "../engine/evaluate";
import { displayValue, LABELS } from "./fields";
import { library } from "./library";
import { useAssistant } from "./useAssistant";

/** Suggests answers from a field note. Nothing reaches the form until a person approves it. */
export function NoteReader({ onApprove }: { onApprove: (answers: Assessment) => void }) {
  const { state } = useAssistant();
  const [note, setNote] = useState("");
  const [reading, setReading] = useState<NoteReading | null>(null);
  const [approved, setApproved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function read() {
    request.current = new AbortController();
    const { signal } = request.current;
    setBusy(true);
    setFailed(false);
    setReading(null);
    setApproved([]);
    try {
      setReading(await readNote(note, library, askOllama(undefined, signal)));
    } catch {
      if (!signal.aborted) setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (state !== "ready") {
    return (
      <p className="help">
        Have a written field note? The <a href="#/assistant">assistant</a> can suggest answers from it when its model
        runs on your computer.
      </p>
    );
  }

  const found = reading?.suggestions ?? [];
  return (
    <section className="note-reader" aria-label="Read a field note">
      <label htmlFor="field-note">Have a field note? Let the assistant read it</label>
      <p className="help">English or Pidgin. It is read on this computer. Leave out names and addresses.</p>
      <textarea
        id="field-note"
        rows={4}
        maxLength={1500}
        value={note}
        disabled={busy}
        placeholder="Block house. Water reach 45cm outside, floor na 20cm. Gutter don block."
        onChange={(e) => {
          setNote(e.target.value);
          setReading(null);
        }}
      />
      <div className="actions">
        <button type="button" className="primary" disabled={busy || !note.trim()} onClick={() => void read()}>
          {busy ? "Reading the note…" : "Suggest answers"}
        </button>
        {busy && (
          <button type="button" onClick={() => request.current?.abort()}>
            Stop
          </button>
        )}
      </div>
      <div aria-live="polite">
        {busy && <p className="help">This can take a minute or more on a laptop.</p>}
        {failed && <p className="error">The model did not answer. Check that Ollama is running, then try again.</p>}
        {reading && found.length === 0 && (
          <p>It found nothing it could support with words from the note. Fill in the form by hand.</p>
        )}
        {found.length > 0 && (
          <>
            <h2>Check each suggestion</h2>
            <p className="help">These can be wrong. Tick only the ones that match the note. You can still change them in the form.</p>
            <ul className="suggestions">
              {found.map(({ field, value, quote }) => (
                <li key={field}>
                  <label>
                    <input
                      type="checkbox"
                      checked={approved.includes(field)}
                      onChange={(e) =>
                        setApproved((old) => (e.target.checked ? [...old, field] : old.filter((f) => f !== field)))
                      }
                    />
                    <span>
                      {LABELS[field]} <b>{displayValue(field, value)}</b>
                      <q>{quote}</q>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="primary"
              disabled={approved.length === 0}
              onClick={() =>
                onApprove(Object.fromEntries(found.filter((s) => approved.includes(s.field)).map((s) => [s.field, s.value])))
              }
            >
              Put {approved.length || ""} approved {approved.length === 1 ? "answer" : "answers"} in the form
            </button>
          </>
        )}
      </div>
    </section>
  );
}
