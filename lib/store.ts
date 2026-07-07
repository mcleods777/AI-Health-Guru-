import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { HealthRecord } from './types';
import { seedRecords } from './seed-data';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'health-data.json');

function ensureFile(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ records: seedRecords }, null, 2));
  }
}

export function getRecords(): HealthRecord[] {
  ensureFile();
  const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const records: HealthRecord[] = raw.records ?? [];
  return records.sort((a, b) => (a.recordedAt < b.recordedAt ? 1 : -1));
}

function writeRecords(records: HealthRecord[]): void {
  ensureFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify({ records }, null, 2));
}

export function addRecords(
  newRecords: Omit<HealthRecord, 'id' | 'createdAt'>[]
): HealthRecord[] {
  const existing = getRecords();
  const now = new Date().toISOString();
  const created = newRecords.map((r) => ({
    ...r,
    id: crypto.randomUUID(),
    createdAt: now,
  }));
  writeRecords([...existing, ...created]);
  return created;
}

export function deleteRecord(id: string): boolean {
  const existing = getRecords();
  const filtered = existing.filter((r) => r.id !== id);
  if (filtered.length === existing.length) return false;
  writeRecords(filtered);
  return true;
}

/** Compact, model-friendly rendering of the full dataset for prompts. */
export function recordsAsPromptText(): string {
  const records = getRecords();
  const lines = records.map((r) => {
    const value = r.value ?? r.valueText ?? '';
    const unit = r.unit ? ` ${r.unit}` : '';
    const ref =
      r.refLow != null || r.refHigh != null
        ? ` (ref ${r.refLow ?? ''}–${r.refHigh ?? ''})`
        : r.refText
          ? ` (ref ${r.refText})`
          : '';
    const status = r.status !== 'unknown' ? ` [${r.status.toUpperCase()}]` : '';
    const notes = r.notes ? ` — note: ${r.notes}` : '';
    return `${r.recordedAt} | ${r.category} | ${r.name}: ${value}${unit}${ref}${status}${notes}`;
  });
  return lines.join('\n');
}
