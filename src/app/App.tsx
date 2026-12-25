import { useEffect, useRef, useState } from "react";
import type { Assessment } from "../engine/evaluate";
import { AssessmentForm } from "./AssessmentForm";
import { Assistant } from "./Assistant";
import { Footer } from "./Footer";
import { Landing } from "./Landing";
import { Logo } from "./Logo";
import { Records } from "./Records";
import { Results } from "./Results";
import { deleteRecord, listRecords, saveRecord, type HouseRecord, type Visibility } from "./storage";
import { Waves } from "./Waves";

const readRoute = () => window.location.hash.replace(/^#\/?/, "").split("/");

function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const update = () => {
      const next = readRoute();
      setRoute(next);
      if (next[0] !== "home") window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route;
}

export function App() {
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
    const section = page === "home" && id ? document.getElementById(id) : null;
    if (section) section.scrollIntoView();
    else main.current?.focus({ preventScroll: true });
  }, [page, id]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 6000);
    return () => clearTimeout(timer);
  }, [message]);

  // Clicking a section link again does not change the address, so scroll here.
  useEffect(() => {
    const again = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a");
      const section = link?.hash === window.location.hash && link.hash.match(/^#\/home\/(\w+)$/)?.[1];
      if (section) document.getElementById(section)?.scrollIntoView();
    };
    document.addEventListener("click", again);
    return () => document.removeEventListener("click", again);
  }, []);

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
  } else if (page === "assistant") {
    view = <Assistant record={current} />;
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
      <section className="head">
        <div>
          <h1>Record not found</h1>
          <p className="lead">It may have been deleted, or saved in a different browser.</p>
        </div>
        <a className="button primary big" href="#/records">
          Saved records
        </a>
        <Waves />
      </section>
    );
  } else if (page === "assess") {
    view = (
      <AssessmentForm
        key="new"
        initial={{}}
        editing={null}
        onSubmit={(answers) => void submit(answers)}
      />
    );
  } else {
    view = <Landing />;
  }
  const landing = page === "" || page === "home";

  return (
    <>
      <header>
        <a className="brand" href="#/">
          <Logo />
          <span>FloodCommons</span>
        </a>
        <nav aria-label="Main">
          <a className="wide-only" href="#/home/how">
            How it works
          </a>
          <a className="wide-only" href="#/home/rules">
            The rules
          </a>
          <a className="wide-only" href="#/assistant" aria-current={page === "assistant" ? "page" : undefined}>
            Assistant
          </a>
          <a href="#/records" aria-current={page === "records" ? "page" : undefined}>
            Saved records{known.length > 0 && ` (${known.length})`}
          </a>
          <a className="button primary" href="#/assess" aria-current={page === "assess" ? "page" : undefined}>
            Describe your house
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
        <p role="status" className={message ? "toast" : "sr-only"}>
          {message}
        </p>
        <div className="view" key={`${page === "home" ? "" : page}/${landing ? "" : id}`}>
          {view}
        </div>
      </main>
      <Footer />
    </>
  );
}
