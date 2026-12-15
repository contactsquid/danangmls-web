import RootShell, { ROOT_METADATA } from '@/components/RootShell';

// Root layout for Simplified Chinese pages: sets <html lang="zh-Hans"> (see components/RootShell.tsx).
export const metadata = ROOT_METADATA;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootShell lang="zh-Hans">{children}</RootShell>;
}
