// Records are kept in this browser only (IndexedDB). Nothing is sent anywhere.
import { openDB } from "idb";
import type { Assessment } from "../engine/evaluate";

export type Visibility = "private" | "community" | "public";
export interface HouseRecord {
  id: string;
  number: number;
  updatedAt: string;
  visibility: Visibility;
  assessment: Assessment;
}

const STORE = "records";
const open = () =>
  openDB("floodcommons", 1, {
    upgrade: (db) => void db.createObjectStore(STORE, { keyPath: "id" }),
  });

export async function listRecords(): Promise<HouseRecord[]> {
  const records: HouseRecord[] = await (await open()).getAll(STORE);
  return records.sort((a, b) => a.number - b.number);
}

export async function saveRecord(record: HouseRecord): Promise<void> {
  if (record.assessment.consent !== true) throw new Error("Cannot save without consent");
  await (await open()).put(STORE, record);
}

export async function deleteRecord(id: string): Promise<void> {
  await (await open()).delete(STORE, id);
}
