interface RefLike {
  refLow?: number | null;
  refHigh?: number | null;
  refText?: string | null;
}

/** Human-readable reference range, handling one-sided ranges like "<5.7". */
export function refDisplay(r: RefLike): string {
  if (r.refLow != null && r.refHigh != null) return `${r.refLow}–${r.refHigh}`;
  if (r.refLow == null && r.refHigh != null) return `<${r.refHigh}`;
  if (r.refLow != null && r.refHigh == null) return `>${r.refLow}`;
  return r.refText ?? '—';
}
