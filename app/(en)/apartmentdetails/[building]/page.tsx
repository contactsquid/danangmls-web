import ApartmentDetailPage, { apartmentMetadata } from '@/components/ApartmentDetailPage';

export const revalidate = 21600; // 6h (was 300: Vercel ISR-write cost, 2026-12-29). Edits go live instantly via /api/revalidate (sheet-to-r2.js) + the sync cron.

export async function generateMetadata({ params }: { params: Promise<{ building: string }> }) {
  return apartmentMetadata((await params).building);
}

export default async function Page({ params }: { params: Promise<{ building: string }> }) {
  return <ApartmentDetailPage slug={(await params).building} />;
}
