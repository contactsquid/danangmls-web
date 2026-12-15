import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

// Any /ru/<unknown> URL: 404 inside this language's root layout (header, footer and
// <html lang> in Russian) instead of falling through to app/global-not-found.tsx, which
// only has the English shell. Static and [param] routes always win over a catch-all,
// so this only ever sees URLs nothing else matched.
export const metadata: Metadata = { title: '404: страница не найдена', robots: { index: false, follow: true } };

export default function Missing() {
  notFound();
}
