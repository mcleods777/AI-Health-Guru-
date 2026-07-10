import { NextRequest, NextResponse } from 'next/server';
import { getRecords, addRecords, deleteRecord } from '@/lib/store';
import { HealthRecord } from '@/lib/types';

export async function GET() {
  return NextResponse.json({ records: getRecords() });
}

export async function POST(req: NextRequest) {
  let body: { records?: Partial<HealthRecord>[]; source?: HealthRecord['source'] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const incoming = body.records ?? [];
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return NextResponse.json({ error: 'No records provided.' }, { status: 400 });
  }
  const source = body.source ?? 'manual';
  const sanitized = incoming
    .filter((r) => r && typeof r.name === 'string' && r.name.trim())
    .map((r) => ({
      recordedAt: (r.recordedAt ?? new Date().toISOString().slice(0, 10)).slice(0, 10),
      category: (r.category ?? 'note') as HealthRecord['category'],
      name: r.name!.trim(),
      value: typeof r.value === 'number' ? r.value : null,
      valueText: r.valueText ?? undefined,
      unit: r.unit ?? undefined,
      refLow: typeof r.refLow === 'number' ? r.refLow : null,
      refHigh: typeof r.refHigh === 'number' ? r.refHigh : null,
      refText: r.refText ?? undefined,
      status: (r.status ?? 'unknown') as HealthRecord['status'],
      notes: r.notes ?? undefined,
      source,
    }));
  if (sanitized.length === 0) {
    return NextResponse.json({ error: 'No valid records provided.' }, { status: 400 });
  }
  const created = addRecords(sanitized);
  return NextResponse.json({ created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  const ok = deleteRecord(id);
  if (!ok) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ deleted: id });
}
