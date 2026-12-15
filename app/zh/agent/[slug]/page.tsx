import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AgentProfileView from '@/components/AgentProfileView';
import { getAgentProfile, getAgentListings, isThinProfile, type AgentProfile } from '@/lib/agents';
import { agentProfileLd } from '@/lib/schema';
import { zhAlternates } from '@/lib/zhAlternates';
import { socialImages } from '@/lib/ogImage';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ slug: string }>;
}

/** Chinese meta description. The agent's own bio is used verbatim when they
 *  wrote one (most Da Nang agents write in Vietnamese; translating it would be
 *  worse than leaving it). Only the generated fallback is localized. */
function metaDescription(profile: AgentProfile, listingCount: number): string {
  if (profile.bio.trim()) return profile.bio.trim().slice(0, 155);
  const where = profile.workplace && profile.workplace.toLowerCase() !== 'independent'
    ? `${profile.workplace}的`
    : '';
  const inventory = listingCount > 0 ? `目前有${listingCount}条在线房源。` : '';
  return `${profile.display_name}：越南岘港${where}房产中介。${inventory}在DanangMLS查看这位中介的出租和出售房源。`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const profile = await getAgentProfile(slug);
  if (!profile) return { title: '未找到该中介' };

  const listings = await getAgentListings(profile);
  const canonical = `https://danangmls.com/zh/agent/${profile.slug}`;
  const title = `${profile.display_name}：岘港房产中介`;
  const imageAlt = `${profile.display_name}，房产中介，DanangMLS`;

  return {
    title,
    description: metaDescription(profile, listings.length),
    // Hidden until launch: en + x-default only (lib/zhAlternates.ts).
    alternates: zhAlternates(canonical, `/agent/${profile.slug}`),
    // Same thin-content rule as the English page — a bare profile should not be
    // indexed in every language.
    robots: isThinProfile(profile, listings) ? { index: false, follow: true } : undefined,
    openGraph: {
      type: 'profile',
      url: canonical,
      locale: 'zh_CN',
      title,
      description: metaDescription(profile, listings.length),
      images: socialImages(profile.photo_url, imageAlt),
    },
    twitter: {
      card: 'summary_large_image',
      images: socialImages(profile.photo_url, imageAlt),
    },
  };
}

export default async function ZhAgentProfilePage({ params }: Props) {
  const { slug } = await params;
  const profile = await getAgentProfile(slug);
  if (!profile) notFound();

  const listings = await getAgentListings(profile);

  return (
    <div className="flex-1 bg-slate-50 flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(agentProfileLd(profile, listings.length)) }}
      />
      <AgentProfileView profile={profile} listings={listings} lang="zh" />
    </div>
  );
}
