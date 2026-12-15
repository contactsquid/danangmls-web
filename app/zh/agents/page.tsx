import type { Metadata } from 'next';
import AgentsDirectoryView from '@/components/AgentsDirectoryView';
import { getAgentProfiles, getAgentListingCounts } from '@/lib/agents';
import { agentsItemListLd } from '@/lib/schema';
import { ZH_OPEN_GRAPH } from '@/lib/zhAlternates';
import { agentAlternates } from '@/lib/agentCopy';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '越南岘港房产中介',
  description:
    '在岘港和会安发布住宅、公寓、别墅出租和出售房源的本地房产中介。在DanangMLS查看每位中介的在线房源。',
  alternates: { canonical: 'https://danangmls.com/zh/agents', ...agentAlternates('directory') },
  openGraph: ZH_OPEN_GRAPH,
};

export default async function ZhAgentsDirectoryPage() {
  const profiles = await getAgentProfiles();
  const counts = await getAgentListingCounts(profiles);

  return (
    <div className="flex-1 bg-slate-50 flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(agentsItemListLd(profiles)) }}
      />
      <AgentsDirectoryView profiles={profiles} counts={counts} lang="zh" />
    </div>
  );
}
