export type Category =
  | 'lab'
  | 'vital'
  | 'medication'
  | 'symptom'
  | 'activity'
  | 'note';

export type RecordStatus = 'normal' | 'low' | 'high' | 'unknown';

export type RecordSource = 'image' | 'voice' | 'text' | 'manual' | 'seed';

export interface HealthRecord {
  id: string;
  /** ISO date (yyyy-mm-dd) the measurement was taken / sample collected */
  recordedAt: string;
  category: Category;
  /** Canonical metric name, e.g. "Glucose", "Hemoglobin A1C", "Weight" */
  name: string;
  /** Numeric value when the result is a number */
  value: number | null;
  /** Textual value when not purely numeric, e.g. ">90", "10 mg daily" */
  valueText?: string;
  unit?: string;
  refLow?: number | null;
  refHigh?: number | null;
  /** Reference range as text when it isn't a simple low–high, e.g. "<5.7" */
  refText?: string;
  status: RecordStatus;
  source: RecordSource;
  notes?: string;
  createdAt: string;
}

export interface ExtractionResult {
  records: Omit<HealthRecord, 'id' | 'createdAt' | 'source'>[];
  summary: string;
  providerMessage?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}
