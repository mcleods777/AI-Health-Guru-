import { RecordStatus } from '@/lib/types';

const config: Record<RecordStatus, { label: string; icon: string; color: string } | null> = {
  normal: { label: 'Normal', icon: '✓', color: 'var(--good-text)' },
  high: { label: 'High', icon: '▲', color: 'var(--status-critical)' },
  low: { label: 'Low', icon: '▼', color: 'var(--status-critical)' },
  unknown: null,
};

export default function StatusBadge({ status }: { status: RecordStatus }) {
  const c = config[status];
  if (!c) return null;
  return (
    <span
      className="inline-flex items-center gap-1 text-xs font-semibold"
      style={{ color: c.color }}
    >
      <span aria-hidden>{c.icon}</span>
      {c.label}
    </span>
  );
}
