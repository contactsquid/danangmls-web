import RootShell, { ROOT_METADATA } from '@/components/RootShell';

// Root layout for English pages: sets <html lang="en"> (see components/RootShell.tsx).
export const metadata = ROOT_METADATA;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootShell lang="en">{children}</RootShell>;
}
