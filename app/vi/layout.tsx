import RootShell, { ROOT_METADATA } from '@/components/RootShell';

// Root layout for Vietnamese pages: sets <html lang="vi"> (see components/RootShell.tsx).
export const metadata = ROOT_METADATA;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootShell lang="vi">{children}</RootShell>;
}
