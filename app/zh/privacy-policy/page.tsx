import type { Metadata } from 'next';
import { zhAlternates, ZH_OPEN_GRAPH } from '@/lib/zhAlternates';
import { FOOTER_PAGES } from '@/lib/footerPages';

// Chinese translation of app/privacy-policy/page.tsx (rewritten 2026-10-20 for Nghị định 13/2023/NĐ-CP).
// Keep it in step with the English text, which governs.

export const metadata: Metadata = {
  title: '隐私政策',
  description: 'DanangMLS如何收集、使用和保护个人数据，包括中介账户。',
  // Hidden until launch: en + x-default only (lib/zhAlternates.ts).
  alternates: zhAlternates(FOOTER_PAGES.privacy.zh, FOOTER_PAGES.privacy.en),
  openGraph: ZH_OPEN_GRAPH,
};

const H2 = 'text-xl font-semibold text-slate-900 mt-8 mb-3';
const P = 'text-slate-700 leading-relaxed mb-3';
const UL = 'list-disc pl-6 space-y-1 text-slate-700 mb-3';

export default function ZhPrivacyPolicyPage() {
  return (
    <div className="flex-1 bg-slate-50 flex flex-col">
      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-12 flex-1">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">隐私政策</h1>
        <p className="text-sm text-slate-500 mb-2">最后更新：2026年10月20日</p>
        <p className="text-sm text-slate-500 mb-8">本中文版本仅供参考，如有歧义，以英文版本为准。</p>

        <p className={P}>
          DanangMLS（以下简称&ldquo;我们&rdquo;）运营 danangmls.com 网站，由 Da Nang Homes 团队负责运营。本政策说明我们处理哪些个人数据、
          处理的原因、数据的存储位置，以及您可以做出的选择。
        </p>

        <h2 className={H2}>浏览网站</h2>
        <p className={P}>
          浏览房源无需注册账户。我们使用不在您的设备上存储任何标识信息的汇总统计工具（例如浏览过的页面、大致地区、设备类型和来源网站），
          以了解网站的使用情况并加以改进。这些统计数据无法识别您的个人身份。
        </p>

        <h2 className={H2}>房源的来源</h2>
        <p className={P}>
          房源来自公开Facebook群组中的公开帖子，以及直接在DanangMLS发布房源的中介。房源中可能显示中介的姓名，以及原公开帖子中
          留下的联系方式。如果您是该房源的中介或业主，希望更正或删除房源，请发邮件给我们，我们会及时处理。
        </p>

        <h2 className={H2}>中介账户</h2>
        <p className={P}>当您创建中介账户时，我们会收集：</p>
        <ul className={UL}>
          <li>您的姓名、邮箱地址和手机号码（必填）；</li>
          <li>您自行添加到个人资料中的信息，例如照片、个人简介、工作单位、Zalo或WhatsApp；</li>
          <li>您发布的房源和照片。</li>
        </ul>
        <p className={P}>我们将这些信息用于：</p>
        <ul className={UL}>
          <li>创建您的中介资料页并发布您的房源；</li>
          <li>让租客和买家就您的房源与您联系；</li>
          <li>发送账户相关邮件：注册确认、密码重置，以及最多三封提醒您发布第一条房源的邮件（每封提醒邮件都附有一键退订链接）；</li>
          <li>审核新账户，防止网站出现垃圾信息。</li>
        </ul>
        <p className={P}>
          我们基于您在创建账户时给予的同意处理这些数据，并记录您给予同意的时间。您的姓名和您添加的资料信息会公开显示在您的资料页上，
          您的手机号码可能显示在您的房源中，以便他人联系您。您的邮箱地址不会公开显示。
        </p>

        <h2 className={H2}>您发给我们的信息</h2>
        <p className={P}>
          如果您通过电话、即时通讯应用或邮件联系我们，我们会收到您选择提供的信息，并且只用于回复您。
        </p>

        <h2 className={H2}>登录信息与浏览器存储</h2>
        <p className={P}>
          中介账户会在您的浏览器中保存登录凭证，以保持您的登录状态。网站还会把您的搜索筛选条件保存在浏览器中，方便您回到页面时条件仍然保留。
          我们不使用任何用于广告的追踪技术。您可以随时在浏览器中清除网站数据，清除后仍可正常浏览网站。
        </p>

        <h2 className={H2}>服务提供商与数据存储位置</h2>
        <p className={P}>我们借助以下服务提供商运营网站，它们代表我们处理数据：</p>
        <ul className={UL}>
          <li>Vercel：网站托管和统计分析；</li>
          <li>Supabase：中介账户和房源数据库，服务器位于新加坡；</li>
          <li>Cloudflare：房源照片的存储和分发；</li>
          <li>Google：发送账户邮件和存储房源数据。</li>
        </ul>
        <p className={P}>
          由于这些服务提供商在越南境外运营服务器，您的数据可能会被传输到包括新加坡在内的其他国家并在当地存储。我们不出售个人信息。
        </p>

        <h2 className={H2}>数据保存期限</h2>
        <p className={P}>
          我们会保存您的账户数据，直到您删除账户。删除账户会同时删除您的资料页、登录信息以及我们的提醒邮件记录。已经发布的房源不会随账户一起删除，
          而是会自动到期（出租房源60天后、出售房源90天后）。您发给我们的信息，可应您的要求删除。
        </p>

        <h2 className={H2}>您的权利</h2>
        <p className={P}>
          根据越南关于个人数据保护的第13/2023/ND-CP号法令，您可以要求查阅、更正或删除您的个人数据，撤回您的同意，或者要求限制、
          反对我们处理您的数据。您可以随时编辑个人资料，在资料页上自行删除账户，并通过每封提醒邮件中的链接退订。其他请求请发邮件至{' '}
          <a href="mailto:hello@danang.homes" className="text-blue-600 hover:underline">hello@danang.homes</a>。
        </p>

        <h2 className={H2}>政策变更</h2>
        <p className={P}>
          如果我们修改本政策，会更新本页顶部的日期。
        </p>

        <h2 className={H2}>联系方式</h2>
        <p className={P}>
          对本政策有疑问？请发邮件至{' '}
          <a href="mailto:hello@danang.homes" className="text-blue-600 hover:underline">hello@danang.homes</a>。
        </p>
      </main>
    </div>
  );
}
