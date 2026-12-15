import type { Metadata } from 'next';
import RootShell, { ROOT_METADATA } from '@/components/RootShell';
import NotFound, { metadata as notFoundMetadata } from '@/app/(en)/not-found';

// The site has one root layout per language (components/RootShell.tsx), so a URL
// that matches no route at all has no layout to render a 404 inside. This is
// that 404: the same page app/(en)/not-found.tsx renders for notFound() calls,
// inside the same shell. NotFoundContent picks the language from the URL.
// No layout here, so the root title template does not apply: spell the suffix out.
export const metadata: Metadata = { ...ROOT_METADATA, ...notFoundMetadata, title: `${notFoundMetadata.title} — DanangMLS` };

export default function GlobalNotFound() {
  return (
    <RootShell lang="en">
      <NotFound />
    </RootShell>
  );
}
