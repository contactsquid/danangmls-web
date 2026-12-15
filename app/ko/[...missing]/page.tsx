import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

// Any /ko/<unknown> URL: 404 inside this language's root layout (header, footer and
// <html lang> in Korean) instead of falling through to app/global-not-found.tsx, which
// only has the English shell. Static and [param] routes always win over a catch-all,
// so this only ever sees URLs nothing else matched.
export const metadata: Metadata = { title: '404: 페이지를 찾을 수 없습니다', robots: { index: false, follow: true } };

export default function Missing() {
  notFound();
}
