'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExtractionResult, HealthRecord } from '@/lib/types';
import StatusBadge from '@/components/StatusBadge';
import { refDisplay } from '@/lib/format';

type Mode = 'photo' | 'voice' | 'text';
type Proposed = ExtractionResult['records'][number];

const MAX_EDGE = 2000;

async function fileToResizedBase64(
  file: File
): Promise<{ mediaType: string; data: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return { mediaType: 'image/jpeg', data: dataUrl.split(',')[1] };
}

export default function AddDataPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('photo');
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [proposed, setProposed] = useState<Proposed[]>([]);
  const recognitionRef = useRef<any>(null);
  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  function onFiles(list: FileList | null) {
    if (!list) return;
    setFiles((prev) => [...prev, ...Array.from(list)].slice(0, 8));
  }

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    let finalSoFar = text ? text + ' ' : '';
    rec.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalSoFar += t + ' ';
        else interim += t;
      }
      setText((finalSoFar + interim).trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }

  async function extract() {
    setBusy(true);
    setError(null);
    try {
      const images =
        mode === 'photo' ? await Promise.all(files.map(fileToResizedBase64)) : [];
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images,
          text: mode === 'photo' ? undefined : text,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Extraction failed (${res.status})`);
      setResult(data);
      setProposed(data.records ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Extraction failed.');
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const source: HealthRecord['source'] =
        mode === 'photo' ? 'image' : mode === 'voice' ? 'voice' : 'text';
      const res = await fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: proposed, source }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Saving failed.');
      router.push('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Saving failed.');
      setBusy(false);
    }
  }

  const canExtract =
    !busy && (mode === 'photo' ? files.length > 0 : text.trim().length > 0);

  // ---- Review screen ----
  if (result) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Review extracted data</h1>
          <p className="mt-1 text-sm text-ink-2">{result.summary}</p>
          {result.providerMessage && (
            <p
              className="mt-3 rounded-lg p-3 text-sm text-ink-2"
              style={{ background: 'var(--surface-1)', border: '1px solid var(--hairline)' }}
            >
              <strong>Provider message found:</strong> {result.providerMessage}
            </p>
          )}
        </div>

        {proposed.length === 0 ? (
          <p className="text-sm text-muted">Nothing left to save.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr
                  className="border-b text-left text-xs uppercase tracking-wide text-muted"
                  style={{ borderColor: 'var(--hairline)' }}
                >
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Metric</th>
                  <th className="px-4 py-2.5">Value</th>
                  <th className="px-4 py-2.5">Reference</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {proposed.map((r, i) => (
                  <tr
                    key={i}
                    className="border-b last:border-0"
                    style={{ borderColor: 'var(--hairline)' }}
                  >
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-ink-2">
                      {r.recordedAt}
                    </td>
                    <td className="px-4 py-2 font-medium">
                      {r.name}
                      <span className="ml-2 text-xs text-muted">{r.category}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums">
                      {r.value ?? r.valueText ?? '—'}
                      {r.unit ? ` ${r.unit}` : ''}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-ink-2">
                      {refDisplay(r)}
                    </td>
                    <td className="px-4 py-2">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        onClick={() => setProposed((p) => p.filter((_, j) => j !== i))}
                        className="text-xs text-muted hover:underline"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {error && <p className="text-sm" style={{ color: 'var(--status-critical)' }}>{error}</p>}

        <div className="flex gap-3">
          <button onClick={save} disabled={busy || proposed.length === 0} className="btn-primary">
            {busy ? 'Saving…' : `Save ${proposed.length} record${proposed.length === 1 ? '' : 's'}`}
          </button>
          <button
            onClick={() => {
              setResult(null);
              setProposed([]);
            }}
            className="btn-ghost"
            disabled={busy}
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  // ---- Input screen ----
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Add health data</h1>
        <p className="mt-1 text-sm text-ink-2">
          Upload screenshots or photos, dictate, or type — Claude reads it and turns it
          into structured records you review before saving.
        </p>
      </div>

      <div className="flex gap-2">
        {(
          [
            ['photo', '📷 Photos & screenshots'],
            ['voice', '🎙️ Voice'],
            ['text', '⌨️ Type it'],
          ] as [Mode, string][]
        ).map(([m, label]) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className="rounded-lg px-3 py-2 text-sm font-medium transition"
            style={
              mode === m
                ? { background: 'var(--series-1)', color: '#fff' }
                : { background: 'var(--surface-1)', color: 'var(--text-secondary)', border: '1px solid var(--hairline)' }
            }
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'photo' && (
        <div className="card space-y-4 p-5">
          <label
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-10 text-center text-sm text-ink-2 transition hover:opacity-80"
            style={{ borderColor: 'var(--baseline)' }}
          >
            <span className="text-3xl" aria-hidden>📷</span>
            <span>
              <strong>Tap to add photos</strong> — lab-result screenshots (MyChart etc.),
              photos of documents, blood-pressure monitors, scales…
            </span>
            <span className="text-xs text-muted">Up to 8 images per batch</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => onFiles(e.target.files)}
            />
          </label>
          {previews.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {previews.map((src, i) => (
                <div key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`upload ${i + 1}`}
                    className="h-28 w-20 rounded-lg border object-cover"
                    style={{ borderColor: 'var(--hairline)' }}
                  />
                  <button
                    onClick={() => setFiles((f) => f.filter((_, j) => j !== i))}
                    className="absolute -right-2 -top-2 h-6 w-6 rounded-full text-xs text-white"
                    style={{ background: 'var(--text-secondary)' }}
                    aria-label="Remove image"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'voice' && (
        <div className="card space-y-4 p-5">
          {speechSupported ? (
            <>
              <button
                onClick={toggleListening}
                className="btn-primary"
                style={listening ? { background: 'var(--status-critical)' } : undefined}
              >
                {listening ? '■ Stop listening' : '🎙️ Start talking'}
              </button>
              <p className="text-xs text-muted">
                Say things like “I weighed 205 pounds this morning” or “blood pressure was
                132 over 84 after lunch, took my metformin”.
              </p>
            </>
          ) : (
            <p className="text-sm text-ink-2">
              Voice capture isn't supported in this browser — type below instead.
            </p>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder="Your dictation appears here — edit before extracting if needed."
            className="w-full rounded-lg border bg-transparent p-3 text-sm"
            style={{ borderColor: 'var(--hairline)' }}
          />
        </div>
      )}

      {mode === 'text' && (
        <div className="card space-y-3 p-5">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            placeholder={`Describe anything health-related, e.g.\n"Weighed 204.5 lb this morning. BP 128/82. Slept about 6 hours, mild headache in the afternoon. Started taking vitamin D 2000 IU daily."`}
            className="w-full rounded-lg border bg-transparent p-3 text-sm"
            style={{ borderColor: 'var(--hairline)' }}
          />
        </div>
      )}

      {error && <p className="text-sm" style={{ color: 'var(--status-critical)' }}>{error}</p>}

      <button onClick={extract} disabled={!canExtract} className="btn-primary">
        {busy ? 'Claude is reading…' : '✨ Extract with AI'}
      </button>
    </div>
  );
}
