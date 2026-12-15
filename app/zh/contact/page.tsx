import type { Metadata } from 'next';
import { zhAlternates, ZH_OPEN_GRAPH } from '@/lib/zhAlternates';
import { FOOTER_PAGES } from '@/lib/footerPages';

export const metadata: Metadata = {
  title: '联系DanangMLS',
  description: '想了解越南岘港和会安的出租、出售房源？欢迎通过Zalo、WhatsApp或邮件联系DanangMLS团队。',
  // Hidden until launch: en + x-default only (lib/zhAlternates.ts).
  alternates: zhAlternates(FOOTER_PAGES.contact.zh, FOOTER_PAGES.contact.en),
  openGraph: ZH_OPEN_GRAPH,
};

export default function ZhContactPage() {
  return (
    <div className="flex-1 bg-slate-50 flex flex-col">
      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 flex-1">
        <h1 className="text-3xl font-bold text-slate-900 mb-6">联系我们</h1>
        <p className="text-slate-600 leading-relaxed mb-6">
          看中了哪套房源，或者需要帮忙找房？联系我们，我们会帮您对接负责的中介并安排看房。我们使用英语和越南语回复。
        </p>
        <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-3 text-slate-700">
          <p>📱 <strong>Zalo / WhatsApp：</strong>{' '}
            <a href="tel:+84973747373" className="text-blue-600 hover:underline">+84 973 747 373</a>
          </p>
          <p>📧 <strong>邮箱：</strong>{' '}
            <a href="mailto:hello@danang.homes" className="text-blue-600 hover:underline">hello@danang.homes</a>
          </p>
          <p>🌐 <strong>网站：</strong>{' '}
            <a href="https://danang.homes" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">danang.homes</a>
          </p>
        </div>
        <p className="text-slate-500 text-sm leading-relaxed mt-6">
          咨询某套房源时，请把房源链接一起发给我们，方便我们尽快查看。最快的联系方式是WhatsApp。
        </p>
      </main>
    </div>
  );
}
