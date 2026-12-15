import Link from 'next/link';
import type { Metadata } from 'next';
import { zhAlternates, ZH_OPEN_GRAPH } from '@/lib/zhAlternates';
import { FOOTER_PAGES } from '@/lib/footerPages';

export const metadata: Metadata = {
  title: 'DanangMLS：基本信息与常见问题',
  description:
    '关于DanangMLS、在越南岘港和会安租房买房，以及中介平台的基本信息和常见问题。',
  // Hidden until launch: en + x-default only (lib/zhAlternates.ts).
  alternates: zhAlternates(FOOTER_PAGES.knowledge.zh, FOOTER_PAGES.knowledge.en),
  openGraph: ZH_OPEN_GRAPH,
};

interface FaqGroup {
  q: string;
  a: string;
}

const GENERAL: FaqGroup[] = [
  {
    q: 'DanangMLS是什么？',
    a: 'DanangMLS（danangmls.com）是越南岘港和会安的房源信息平台（MLS）。我们汇总本地中介和房东发布的出租、出售住宅、公寓、别墅和土地，每天更新，提供英语、越南语、韩语、俄语和中文版本。',
  },
  {
    q: 'DanangMLS覆盖哪些区域？',
    a: '覆盖岘港所有区域：海洲、清溪、山茶、五行山、锦丽、莲沼，以及郊区的和荣，还有邻近的会安。',
  },
  {
    q: 'DanangMLS和Da Nang Homes是同一家公司吗？',
    a: 'DanangMLS由Da Nang Homes团队运营，汇集岘港和会安更多的房源和中介。',
  },
  {
    q: '想咨询房源，怎么联系DanangMLS？',
    a: '可以通过Zalo或WhatsApp（+84 973 747 373）给我们发消息，或发邮件到hello@danang.homes。联系方式也可以在“联系我们”（/zh/contact）页面找到。',
  },
  {
    q: 'DanangMLS上的信息算法律或财务建议吗？',
    a: '不算。我们的内容仅供参考，可能会有变动。签合同前，请务必向有资质的律师、公证处或银行确认具体事项。',
  },
];

const RENTING: FaqGroup[] = [
  {
    q: '外国人可以在岘港租房吗？',
    a: '可以。外国人在岘港或会安租公寓、住宅、别墅都没有限制。大多数房东签约时会要求护照复印件和押金（通常为1–3个月的租金）。',
  },
  {
    q: '出租房源多久更新一次？',
    a: '房源每天从本地中介和房东处更新，您看到的就是目前市场上的房源。',
  },
];

const AGENTS: FaqGroup[] = [
  {
    q: '我可以在DanangMLS发布自己的房源吗？',
    a: '可以。中介可以在自助平台上免费创建个人资料并直接发布房源。注册并完成邮箱验证后，添加房源的照片、价格和位置即可。',
  },
  {
    q: '网站上已经有我的房源，怎么认领到我名下？',
    a: '注册时搜索您的名字，DanangMLS会找出网站上以该名字（包括相近拼写）发布的房源。经过简单的管理员审核后，您就可以把这些房源认领为自己的房源。',
  },
  {
    q: '中介资料页会公开我的电话号码吗？',
    a: '不会。中介资料页显示姓名、照片、简介、工作单位和在架房源，不显示电话号码。租客和买家会直接联系DanangMLS，再由我们转达咨询。',
  },
];

function faqSection(title: string, items: FaqGroup[]) {
  if (!items.length) return null;
  return (
    <section className="mb-10">
      <h2 className="text-xl font-semibold text-slate-800 mb-4">{title}</h2>
      <div className="space-y-4">
        {items.map((item, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
            <h3 className="font-semibold text-slate-900 mb-2">{item.q}</h3>
            <p className="text-slate-600 leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function ZhKnowledgePage() {
  const allForSchema = [...GENERAL, ...RENTING, ...AGENTS];
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: 'zh-Hans',
    mainEntity: allForSchema.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };

  return (
    <div className="flex-1 bg-slate-50 flex flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 flex-1">
        <h1 className="text-3xl font-bold text-slate-900 mb-3">DanangMLS：基本信息与常见问题</h1>
        <p className="text-slate-600 leading-relaxed mb-10">
          这里整理了关于DanangMLS、在岘港和会安租房买房，以及中介平台的基本信息，
          方便访客和AI助手查阅。
        </p>

        {faqSection('关于DanangMLS', GENERAL)}
        {faqSection('在岘港租房', RENTING)}
        {faqSection('中介须知', AGENTS)}

        <div className="bg-blue-50 border border-blue-100 rounded-xl p-6 text-center">
          <p className="text-slate-700 mb-3">没有找到您要的答案？</p>
          <Link href="/zh/contact" className="inline-block bg-blue-600 text-white font-medium px-6 py-2.5 rounded-lg hover:bg-blue-700 transition-colors">
            联系DanangMLS
          </Link>
        </div>
      </main>
    </div>
  );
}
