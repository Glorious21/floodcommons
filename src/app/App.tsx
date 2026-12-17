import { useEffect, useRef, useState } from "react";
import type { Assessment } from "../engine/evaluate";
import { AssessmentForm } from "./AssessmentForm";
import { Records } from "./Records";
import { Results } from "./Results";
import { deleteRecord, listRecords, saveRecord, type HouseRecord, type Visibility } from "./storage";

const readRoute = () => window.location.hash.replace(/^#\/?/, "").split("/");

function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const update = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route;
}

export function App({ offlineReady }: { offlineReady: boolean }) {
  const [page = "", id] = useRoute();
  const [records, setRecords] = useState<HouseRecord[] | null>(null);
  const [storageFailed, setStorageFailed] = useState(false);
  const [message, setMessage] = useState("");
  const main = useRef<HTMLElement>(null);
  const lastPlace = useRef(`${page}/${id}`);

  useEffect(() => {
    listRecords()
      .then(setRecords)
      .catch(() => {
        setStorageFailed(true);
        setRecords([]);
      });
  }, []);

  // Move keyboard and screen reader focus to the new page after navigation.
  useEffect(() => {
    const place = `${page}/${id}`;
    if (lastPlace.current === place) return;
    lastPlace.current = place;
    setMessage("");
    main.current?.focus();
  }, [page, id]);

  if (!records) return <p className="loading">Loading…</p>;
  const known = records;
  const current = known.find((record) => record.id === id);

  async function store(record: HouseRecord) {
    setRecords((old) =>
      [...(old ?? []).filter((r) => r.id !== record.id), record].sort((a, b) => a.number - b.number),
    );
    try {
      await saveRecord(record);
      setStorageFailed(false);
      return true;
    } catch {
      setStorageFailed(true);
      return false;
    }
  }

  async function changeVisibility(record: HouseRecord, visibility: Visibility) {
    setMessage("");
    const saved = await store({ ...record, visibility });
    if (saved) setMessage(`Sharing level saved for record ${record.number}.`);
  }

  async function submit(assessment: Assessment) {
    const record: HouseRecord = {
      id: current?.id ?? crypto.randomUUID(),
      number: current?.number ?? Math.max(0, ...known.map((r) => r.number)) + 1,
      visibility: current?.visibility ?? "private",
      updatedAt: new Date().toISOString(),
      assessment,
    };
    await store(record);
    window.location.hash = `#/results/${record.id}`;
  }

  async function remove(record: HouseRecord) {
    try {
      await deleteRecord(record.id);
      setRecords((old) => (old ?? []).filter((r) => r.id !== record.id));
      setMessage(`Record ${record.number} was deleted from this device.`);
    } catch {
      setMessage(`Record ${record.number} could not be deleted. Reload the page and try again.`);
    }
  }

  let view;
  if (page === "records") {
    view = (
      <Records
        records={known}
        onVisibility={(record, visibility) => void changeVisibility(record, visibility)}
        onDelete={(record) => void remove(record)}
      />
    );
  } else if (page === "results" && current) {
    view = <Results record={current} />;
  } else if (page === "edit" && current) {
    view = (
      <AssessmentForm
        key={current.id}
        initial={current.assessment}
        editing={current.number}
        onSubmit={(answers) => void submit(answers)}
      />
    );
  } else if (page === "results" || page === "edit") {
    view = (
      <div className="notice">
        <h1>Record not found</h1>
        <p>It may have been deleted, or saved in a different browser.</p>
        <a className="button" href="#/records">
          Saved records
        </a>
      </div>
    );
  } else {
    view = (
      <AssessmentForm
        key="new"
        initial={{}}
        editing={null}
        onSubmit={(answers) => void submit(answers)}
      />
    );
  }

  return (
    <>
      <header>
        <a className="brand" href="#/">
          FloodCommons <span className="stage">Early prototype</span>
        </a>
        <nav aria-label="Main">
          <a href="#/" aria-current={page === "" ? "page" : undefined}>
            New assessment
          </a>
          <a href="#/records" aria-current={page === "records" ? "page" : undefined}>
            Saved records{known.length > 0 && ` (${known.length})`}
          </a>
        </nav>
      </header>
      <main ref={main} tabIndex={-1}>
        {storageFailed && (
          <p className="notice" role="alert">
            This browser is not letting FloodCommons save records. You can still see results, but they
            will be lost when you close the page.
          </p>
        )}
        <p role="status" className={message ? "status" : "sr-only"}>
          {message}
        </p>
        {view}
      </main>
      <footer>
        <p>
          <strong>Early prototype. Synthetic data only.</strong> FloodCommons does not certify that any
          building is safe and does not predict floods.
        </p>
        {offlineReady && <p>Ready to use without internet.</p>}
      </footer>
    </>
  );
}
