import RootShell, { ROOT_METADATA } from '@/components/RootShell';

// Root layout for Korean pages: sets <html lang="ko"> (see components/RootShell.tsx).
export const metadata = ROOT_METADATA;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootShell lang="ko">{children}</RootShell>;
}
