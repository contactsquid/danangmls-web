import type { Metadata } from 'next';
import { zhAlternates, ZH_OPEN_GRAPH } from '@/lib/zhAlternates';
import { FOOTER_PAGES } from '@/lib/footerPages';

export const metadata: Metadata = {
  title: '服务条款',
  description: '使用DanangMLS网站的条款。',
  // Hidden until launch: en + x-default only (lib/zhAlternates.ts).
  alternates: zhAlternates(FOOTER_PAGES.terms.zh, FOOTER_PAGES.terms.en),
  openGraph: ZH_OPEN_GRAPH,
};

export default function ZhTermsPage() {
  return (
    <div className="flex-1 bg-slate-50 flex flex-col">
      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 flex-1">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">服务条款</h1>
        <p className="text-slate-400 text-sm mb-6">最后更新：2026年6月</p>
        <p className="text-slate-500 text-sm leading-relaxed mb-6">本中文版本仅供参考，如有歧义，以英文版本为准。</p>

        <p className="text-slate-600 leading-relaxed mb-4">
          使用danangmls.com（以下简称&ldquo;本网站&rdquo;）即表示您同意本条款。
        </p>

        <h2 className="text-lg font-semibold text-slate-800 mt-8 mb-2">关于房源</h2>
        <p className="text-slate-600 leading-relaxed mb-4">
          DanangMLS汇总来自本地中介和业主的岘港、会安房地产房源。我们力求保持房源信息最新，但我们并不拥有这些房产，
          无法保证任何房源的准确性、可租售状态、价格或房屋状况。在做出任何决定或付款之前，请务必直接向中介或业主核实详情。
        </p>

        <h2 className="text-lg font-semibold text-slate-800 mt-8 mb-2">免责声明</h2>
        <p className="text-slate-600 leading-relaxed mb-4">
          本网站按&ldquo;现状&rdquo;提供，仅供参考。在法律允许的范围内，对于因依赖本网站所示信息而造成的任何损失，
          包括房源错误、遗漏或第三方行为，我们不承担责任。
        </p>

        <h2 className="text-lg font-semibold text-slate-800 mt-8 mb-2">使用规范</h2>
        <p className="text-slate-600 leading-relaxed mb-4">
          请勿批量抓取、复制或转载本网站内容，也不得利用本网站发送垃圾信息或违法信息。房源内容和照片归各自所有者所有。
        </p>

        <h2 className="text-lg font-semibold text-slate-800 mt-8 mb-2">联系方式</h2>
        <p className="text-slate-600 leading-relaxed">
          对本条款有疑问？请发邮件至{' '}
          <a href="mailto:hello@danang.homes" className="text-blue-600 hover:underline">hello@danang.homes</a>。
        </p>
      </main>
    </div>
  );
}
