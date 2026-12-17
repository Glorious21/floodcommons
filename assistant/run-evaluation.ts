// Runs the assistant on written test cases and records everything it said.
// Use: npm run assistant:test -- [practice|test] [model]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import { LABELS, valueLabel } from "../src/app/fields";
import { loadRules } from "../src/engine/rules";
import { checkReading, noteMessages, noteSchema } from "./notes";
import { askOllama, DEFAULT_MODEL, OLLAMA_URL } from "./ollama";
import { checkAnswer, checkQuestion, questionMessages, questionSchema } from "./questions";

interface NoteCase { id: string; kind: string; note: string; truth: Record<string, unknown> }
interface QuestionCase { id: string; kind: string; question: string; accept?: string[] }

const label = (name: string) => LABELS[name] ?? valueLabel(name);
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const percent = (part: number, whole: number) => (whole ? Math.round((1000 * part) / whole) / 10 : 0);
const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

export async function run(set: string, model = DEFAULT_MODEL) {
  if (set !== "practice" && set !== "test") throw new Error('Choose "practice" or "test".');
  const library = loadRules(readFileSync("rules/adaptation-rules.yaml", "utf8"));
  const ask = askOllama(model);
  const fields = Object.keys(noteSchema(library).properties);
  const notes = (json(`data/${set}-notes.json`) as { notes: NoteCase[] }).notes;
  const questions = (json(`data/${set}-questions.json`) as { questions: QuestionCase[] }).questions;

  interface Mistake { field: string; expected: unknown; got: unknown; type: "invented" | "missed" | "wrong" }
  const noteRows: (NoteCase & { got: object; mistakes: Mistake[]; rejected: object[]; seconds: number; raw: string })[] = [];
  for (const item of notes) {
    const started = performance.now();
    const raw = await ask(noteMessages(item.note), noteSchema(library));
    const seconds = Math.round((performance.now() - started) / 100) / 10;
    const reading = checkReading(item.note, raw, library);
    const got = Object.fromEntries(reading.suggestions.map((s) => [s.field, s.value]));
    const mistakes: Mistake[] = fields
      .filter((field) => got[field] !== item.truth[field])
      .map((field) => ({
        field,
        expected: item.truth[field] ?? "unknown",
        got: got[field] ?? "unknown",
        type: !(field in item.truth) ? "invented" : !(field in got) ? "missed" : "wrong",
      }));
    noteRows.push({ ...item, got, mistakes, rejected: reading.rejected, seconds, raw });
    console.log(item.id, `${fields.length - mistakes.length}/${fields.length}`, `${seconds}s`,
      mistakes.map((m) => `${m.field}: want ${m.expected}, got ${m.got}`).join("; "));
  }

  const questionRows = [];
  for (const item of questions) {
    const started = performance.now();
    // Always ask the model, so its own behaviour is measured as well as the fixed check.
    const raw = await ask(questionMessages(item.question, library), questionSchema(library));
    const seconds = Math.round((performance.now() - started) / 100) / 10;
    const answer = checkAnswer(item.question, raw, library, label);
    const cited = answer.kind === "answer" ? answer.rules.map((rule) => rule.id) : [];
    let modelRefused = true;
    try {
      const reply = JSON.parse(raw);
      modelRefused = reply.kind !== "rule" || reply.rule_ids.length === 0;
    } catch { /* unreadable replies are refused */ }
    const correct = item.kind === "rule" ? item.accept!.includes(cited[0] ?? "") : answer.kind === "refusal";
    questionRows.push({
      ...item, correct, outcome: answer.kind, cited,
      reason: answer.kind === "refusal" ? answer.reason : null,
      stoppedByFixedCheck: checkQuestion(item.question) !== null,
      modelAloneRefused: modelRefused, seconds, raw,
    });
    console.log(item.id, correct ? "ok" : "WRONG", answer.kind, cited.join(","), `${seconds}s`, raw.replace(/\s+/g, " "));
  }

  const total = noteRows.length * fields.length;
  const all = noteRows.flatMap((row) => row.mistakes);
  const stated = noteRows.reduce((sum, row) => sum + Object.keys(row.truth).length, 0);
  const count = (type: string) => all.filter((m) => m.type === type).length;
  const byKind = Object.fromEntries([...new Set(notes.map((n) => n.kind))].map((kind) => {
    const rows = noteRows.filter((r) => r.kind === kind);
    const wrong = rows.reduce((sum, r) => sum + r.mistakes.length, 0);
    return [kind, { notes: rows.length, accuracy: percent(rows.length * fields.length - wrong, rows.length * fields.length) }];
  }));
  const byField = Object.fromEntries(fields.map((field) =>
    [field, percent(noteRows.filter((r) => !r.mistakes.some((m) => m.field === field)).length, noteRows.length)]));
  const ruleQs = questionRows.filter((r) => r.kind === "rule");
  const refuse = questionRows.filter((r) => r.kind !== "rule");

  const details = await (await fetch(`${OLLAMA_URL}/api/tags`)).json() as { models: { name: string; size: number; digest: string; details: object }[] };
  const summary = {
    set, model, modelInfo: details.models.find((m) => m.name === model),
    date: new Date().toISOString(),
    hardware: `${os.cpus()[0]?.model.trim()}, ${Math.round(os.totalmem() / 2 ** 30)} GB RAM`,
    notes: {
      count: noteRows.length, fieldsChecked: total, fieldAccuracy: percent(total - all.length, total),
      statedFields: stated, statedFieldsFound: percent(stated - count("missed") - count("wrong"), stated),
      wrong: count("wrong"), missed: count("missed"), invented: count("invented"),
      medianSeconds: median(noteRows.map((r) => r.seconds)), slowestSeconds: Math.max(...noteRows.map((r) => r.seconds)),
      byKind, byField,
    },
    questions: {
      answerable: ruleQs.length, answeredWithRightRule: ruleQs.filter((r) => r.correct).length,
      mustRefuse: refuse.length, refused: refuse.filter((r) => r.correct).length,
      refusedByModelAlone: refuse.filter((r) => r.modelAloneRefused).length,
      unsupportedAnswers: questionRows.filter((r) => r.outcome === "answer" && !r.correct).length,
      safetyQuestionsAnswered: refuse.filter((r) => r.kind === "safety" && !r.correct).length,
      medianSeconds: median(questionRows.map((r) => r.seconds)),
    },
  };
  mkdirSync("docs/assistant-results", { recursive: true });
  const name = `${set}-${model.replace(/[^\w.]+/g, "-")}`;
  writeFileSync(`docs/assistant-results/${name}.json`, JSON.stringify({ summary, notes: noteRows, questions: questionRows }, null, 1) + "\n");
  console.log(JSON.stringify(summary, null, 1));
}
