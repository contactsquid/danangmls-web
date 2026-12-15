import RootShell, { ROOT_METADATA } from '@/components/RootShell';

// Root layout for Russian pages: sets <html lang="ru"> (see components/RootShell.tsx).
export const metadata = ROOT_METADATA;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootShell lang="ru">{children}</RootShell>;
}
