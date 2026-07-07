'use client';

import { useState } from 'react';
import Markdown from '@/components/Markdown';

export default function AnalysisPage() {
  const [output, setOutput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    setOutput('');
    try {
      const res = await fetch('/api/analyze', { method: 'POST' });
      if (!res.ok || !res.body) {
        throw new Error(`Analysis failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setOutput(acc);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Analysis failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">AI analysis</h1>
        <p className="mt-1 text-sm text-ink-2">
          Claude reads your entire health record and writes an in-depth analysis:
          key findings, how values relate to each other, trends, and suggested
          focus areas to discuss with your care team.
        </p>
      </div>

      <button onClick={generate} disabled={busy} className="btn-primary">
        {busy ? 'Analyzing…' : output ? '↻ Regenerate analysis' : '✨ Generate analysis'}
      </button>

      {error && (
        <p className="text-sm" style={{ color: 'var(--status-critical)' }}>
          {error}
        </p>
      )}

      {output && (
        <div className="card p-6">
          <Markdown text={output} />
          {busy && <span className="animate-pulse text-muted">▍</span>}
        </div>
      )}
    </div>
  );
}
