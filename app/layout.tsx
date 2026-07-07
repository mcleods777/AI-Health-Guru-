import type { Metadata, Viewport } from 'next';
import './globals.css';
import NavBar from '@/components/NavBar';

export const metadata: Metadata = {
  title: 'AI Health Guru',
  description:
    'Personal health tracker — add data by photo, voice, or text; Claude extracts, analyzes, and answers questions.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <NavBar />
        <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6">{children}</main>
        <footer className="mx-auto w-full max-w-5xl px-4 pb-8 text-xs text-muted">
          AI Health Guru organizes your own health data and offers AI-generated
          observations. It is not medical advice — always confirm decisions with
          your care team.
        </footer>
      </body>
    </html>
  );
}
