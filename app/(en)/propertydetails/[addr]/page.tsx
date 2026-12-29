import AddressDetailPage, { addressMetadata } from '@/components/AddressDetailPage';

export const revalidate = 21600; // 6h (was 300: Vercel ISR-write cost, 2026-12-29). Edits go live instantly via /api/revalidate (sheet-to-r2.js) + the sync cron.

export async function generateMetadata({ params }: { params: Promise<{ addr: string }> }) {
  return addressMetadata('propertydetails', (await params).addr);
}

export default async function Page({ params }: { params: Promise<{ addr: string }> }) {
  return <AddressDetailPage kind="propertydetails" addr={(await params).addr} />;
}
