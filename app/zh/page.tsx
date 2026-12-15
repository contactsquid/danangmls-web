import { getListings, getForSaleListings } from '@/lib/sheets';
import HomeHero from '@/components/HomeHero';
import HomeMap from '@/components/HomeMap';
import { forMap } from '@/lib/homeMap';
import FeaturedListings from '@/components/FeaturedListings';
import FeaturedBlogs from '@/components/FeaturedBlogs';
import { fetchBlogPool } from '@/lib/featuredBlogs';
import VideoTours from '@/components/VideoTours';
import { getRecentVideoTours } from '@/lib/listingVideos';
import type { Metadata } from 'next';
import { OG_DEFAULT_IMAGES } from '@/lib/ogImage';
import { zhAlternates } from '@/lib/zhAlternates';

// Grid pages render ALL listings in one page (too large to ISR-prerender:
// FALLBACK_BODY_TOO_LARGE). Keep them dynamic. force-dynamic also forces the
// shared fetchCSV back to no-store for these routes only.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '岘港房产：租房买房房源平台',
  description: 'DanangMLS汇总越南岘港和会安的出租、出售房源，公寓、住宅、别墅、土地一站查看。本地中介房源每天更新，价格以越南盾显示并附人民币参考价。',
  // Hidden until launch: en + x-default only (lib/zhAlternates.ts).
  alternates: zhAlternates('/zh', '/'),
  openGraph: {
    images: OG_DEFAULT_IMAGES,
    locale: 'zh_CN',
    title: '岘港房产：租房买房房源平台 | DanangMLS',
    description: '岘港全市出租、出售房源一站查看，本地中介每天更新。',
    url: 'https://danangmls.com/zh',
    type: 'website',
  },
};

export default async function ZHHomePage() {
  const [rentals, forSale, blogPool, videoTours] = await Promise.all([
    getListings(),
    getForSaleListings(),
    fetchBlogPool(),
    getRecentVideoTours(4).catch(() => []),
  ]);

  return (
    <div className="bg-slate-50">
      <HomeHero />
      {/* Blake 2026-10-24: the 12 newest rentals and 12 newest for sale on a map. */}
      <HomeMap rentals={forMap(rentals, 12)} forSale={forMap(forSale, 12)} rentTotal={rentals.length} saleTotal={forSale.length} />
      {/* Slice on the server — FeaturedListings only shows 3 (avoids serializing thousands). */}
      <FeaturedListings listings={rentals.slice(0, 3)} mode="rent" />
      <FeaturedListings listings={forSale.slice(0, 3)} mode="sale" />
      <FeaturedBlogs posts={blogPool} />
      <VideoTours videos={videoTours} />
    </div>
  );
}
