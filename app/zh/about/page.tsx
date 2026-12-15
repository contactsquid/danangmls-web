import type { Metadata } from 'next';
import { zhAlternates, ZH_OPEN_GRAPH } from '@/lib/zhAlternates';
import { FOOTER_PAGES } from '@/lib/footerPages';

export const metadata: Metadata = {
  title: '关于DanangMLS',
  description: 'DanangMLS是越南岘港和会安的房源信息平台（MLS），汇总出租和出售的住宅、公寓、别墅和土地。本地中介房源集中展示，每天更新。',
  // Hidden until launch: en + x-default only (lib/zhAlternates.ts).
  alternates: zhAlternates(FOOTER_PAGES.about.zh, FOOTER_PAGES.about.en),
  openGraph: ZH_OPEN_GRAPH,
};

export default function ZhAboutPage() {
  return (
    <div className="flex-1 bg-slate-50 flex flex-col">
      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 flex-1">
        <h1 className="text-3xl font-bold text-slate-900 mb-6">关于DanangMLS</h1>
        <p className="text-slate-600 leading-relaxed mb-4">
          DanangMLS是<strong>越南岘港和会安</strong>的房源信息平台（MLS）。我们把出租和出售的住宅、公寓、别墅和土地集中在一起，
          方便您清楚地搜索和对比，网站提供英语、越南语、韩语、俄语和中文版本。
        </p>
        <p className="text-slate-600 leading-relaxed mb-4">
          房源来自本地中介和房东，每天更新，您看到的就是市场上正在出租或出售的房子。每条房源都直接对接负责这套房产的人，
          我们的工作是让您更方便地浏览和比较。
        </p>
        <h2 className="text-lg font-semibold text-slate-800 mt-8 mb-2">覆盖区域</h2>
        <p className="text-slate-600 leading-relaxed mb-4">
          我们覆盖岘港所有区域：海洲、清溪、山茶、五行山、锦丽、莲沼，以及郊区的和荣，还有邻近的会安。
          从美溪海滩和 An Thuong 一带的海景公寓，到家庭住宅、联排住宅、别墅和土地，都能在这里找到。
        </p>
        <h2 className="text-lg font-semibold text-slate-800 mt-8 mb-2">联系我们</h2>
        <p className="text-slate-600 leading-relaxed">
          DanangMLS由Da Nang Homes团队运营。您可以通过{' '}
          <a href="tel:+84973747373" className="text-blue-600 hover:underline">+84 973 747 373</a>（Zalo / WhatsApp）
          或发邮件到{' '}
          <a href="mailto:hello@danang.homes" className="text-blue-600 hover:underline">hello@danang.homes</a>
          联系我们，也可以访问{' '}
          <a href="https://danang.homes" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">danang.homes</a>。
        </p>
      </main>
    </div>
  );
}
