'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { HealthRecord } from '@/lib/types';
import StatusBadge from '@/components/StatusBadge';
import TrendChart from '@/components/TrendChart';
import { refDisplay } from '@/lib/format';

function displayValue(r: HealthRecord): string {
  const v = r.value != null ? String(r.value) : (r.valueText ?? '—');
  return r.unit ? `${v} ${r.unit}` : v;
}

export default function Dashboard() {
  const [records, setRecords] = useState<HealthRecord[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  async function load() {
    const res = await fetch('/api/records');
    const data = await res.json();
    setRecords(data.records);
  }
  useEffect(() => {
    load();
  }, []);

  const byMetric = useMemo(() => {
    const map = new Map<string, HealthRecord[]>();
    for (const r of records ?? []) {
      if (!map.has(r.name)) map.set(r.name, []);
      map.get(r.name)!.push(r);
    }
    return map; // records already newest-first
  }, [records]);

  const latest = useMemo(
    () => Array.from(byMetric.values()).map((rs) => rs[0]),
    [byMetric]
  );
  const flagged = latest.filter((r) => r.status === 'high' || r.status === 'low');

  const selectedRecords = selected ? (byMetric.get(selected) ?? []) : [];
  const chartPoints = selectedRecords
    .filter((r) => r.value != null)
    .map((r) => ({ date: r.recordedAt, value: r.value as number }));
  const selectedLatest = selectedRecords[0];

  async function remove(id: string) {
    await fetch(`/api/records?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    load();
  }

  if (!records) {
    return <p className="py-12 text-center text-muted">Loading your health data…</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-ink-2">
            {records.length} data points across {byMetric.size} metrics
            {records[0] ? ` · latest: ${records[0].recordedAt}` : ''}
          </p>
        </div>
        <Link href="/add" className="btn-primary">
          + Add data
        </Link>
      </div>

      {flagged.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-2">
            Needs attention
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {flagged.map((r) => (
              <button
                key={r.id}
                onClick={() => setSelected(r.name)}
                className="card p-4 text-left transition hover:shadow-md"
                style={{ borderLeft: '3px solid var(--status-critical)' }}
              >
                <div className="text-sm text-ink-2">{r.name}</div>
                <div className="mt-1 text-xl font-bold">{displayValue(r)}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                  <StatusBadge status={r.status} />
                  <span>ref {refDisplay(r)}</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-2">
          All metrics — latest values
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {latest.map((r) => (
            <button
              key={r.id}
              onClick={() => setSelected(r.name)}
              className="card p-4 text-left transition hover:shadow-md"
              style={
                selected === r.name
                  ? { outline: '2px solid var(--series-1)' }
                  : undefined
              }
            >
              <div className="truncate text-xs text-ink-2" title={r.name}>
                {r.name}
              </div>
              <div className="mt-1 text-lg font-bold">{displayValue(r)}</div>
              <div className="mt-0.5">
                <StatusBadge status={r.status} />
                {r.status === 'unknown' && (
                  <span className="text-xs text-muted">{r.recordedAt}</span>
                )}
              </div>
            </button>
          ))}
        </div>
      </section>

      {selected && selectedLatest && (
        <section className="card p-5">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold">{selected}</h2>
              <p className="text-sm text-ink-2">
                Latest: <strong>{displayValue(selectedLatest)}</strong> on{' '}
                {selectedLatest.recordedAt} <StatusBadge status={selectedLatest.status} />
              </p>
            </div>
            <button onClick={() => setSelected(null)} className="btn-ghost !px-2 !py-1">
              ✕
            </button>
          </div>
          {chartPoints.length > 0 ? (
            <TrendChart
              name={selected}
              unit={selectedLatest.unit}
              points={chartPoints}
              refLow={selectedLatest.refLow}
              refHigh={selectedLatest.refHigh}
            />
          ) : (
            <p className="text-sm text-muted">No numeric readings to chart for this metric.</p>
          )}
          {selectedLatest.notes && (
            <p className="mt-3 rounded-lg p-3 text-sm text-ink-2" style={{ background: 'var(--plane)' }}>
              {selectedLatest.notes}
            </p>
          )}
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-2">
          Full history
        </h2>
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-muted" style={{ borderColor: 'var(--hairline)' }}>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Metric</th>
                <th className="px-4 py-2.5">Value</th>
                <th className="px-4 py-2.5">Reference</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Source</th>
                <th className="px-4 py-2.5"></th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id} className="border-b last:border-0" style={{ borderColor: 'var(--hairline)' }}>
                  <td className="whitespace-nowrap px-4 py-2 tabular-nums text-ink-2">{r.recordedAt}</td>
                  <td className="px-4 py-2 font-medium">{r.name}</td>
                  <td className="whitespace-nowrap px-4 py-2 tabular-nums">{displayValue(r)}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-ink-2">
                    {refDisplay(r)}
                  </td>
                  <td className="px-4 py-2">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-2 text-xs text-muted">{r.source}</td>
                  <td className="px-4 py-2 text-right">
                    <button
                      onClick={() => remove(r.id)}
                      className="text-xs text-muted hover:underline"
                      title="Delete record"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
