'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [
  { href: '/', label: 'Dashboard' },
  { href: '/add', label: 'Add data' },
  { href: '/analysis', label: 'AI analysis' },
  { href: '/chat', label: 'Ask questions' },
];

export default function NavBar() {
  const pathname = usePathname();
  return (
    <header
      className="sticky top-0 z-20 border-b"
      style={{ background: 'var(--surface-1)', borderColor: 'var(--hairline)' }}
    >
      <div className="mx-auto flex w-full max-w-5xl items-center gap-1 overflow-x-auto px-4 py-3">
        <Link href="/" className="mr-4 flex shrink-0 items-center gap-2 font-bold">
          <span
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-sm text-white"
            style={{ background: 'var(--series-1)' }}
            aria-hidden
          >
            +
          </span>
          AI Health Guru
        </Link>
        <nav className="flex gap-1">
          {links.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition"
                style={
                  active
                    ? { background: 'var(--series-1)', color: '#fff' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
