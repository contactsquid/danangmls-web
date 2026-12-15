'use client';

import { useLanguage } from './LanguageProvider';
import { forLang } from '@/lib/translations';

// Hardcoded educational video about the Da Nang rental process. Rendered at the
// bottom of every for-rent listing detail page so prospective renters get
// context on what the process looks like before they reach out about a specific
// property. If we ever want to rotate this video, swap VIDEO_ID — the rest is
// content-agnostic.
const VIDEO_ID = '7JuTaRFLhEI';

export default function RentalProcessVideo() {
  const { lang } = useLanguage();
  const isVi = lang === 'vi';

  return (
    <section className="bg-slate-100 border-t border-slate-200">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <h2 className="text-2xl font-bold text-slate-900 mb-2">
          {forLang({ en: 'How Renting a House in Da Nang Works', vi: 'Quy trình thuê nhà tại Đà Nẵng', ko: '다낭에서 집 빌리는 방법', ru: 'Как арендовать жильё в Дананге', zh: '在岘港租房的流程' }, lang)}
        </h2>
        <p className="text-slate-600 mb-6">
          {forLang({
            en: 'A step-by-step walkthrough of the rental process in Da Nang — from viewing to signing the lease.',
            vi: 'Hướng dẫn từng bước khi thuê nhà tại Đà Nẵng, từ lúc đi xem nhà đến khi ký hợp đồng.',
            ko: '집을 보러 가는 것부터 계약서에 서명하기까지, 다낭 임대 절차를 단계별로 안내합니다.',
            ru: 'Пошаговый разбор аренды в Дананге — от просмотра до подписания договора.',
            zh: '从看房到签租约，一步步带你了解岘港租房的流程。',
          }, lang)}
        </p>
        <div className="aspect-video bg-slate-200 rounded-xl overflow-hidden shadow-md">
          <iframe
            src={`https://www.youtube.com/embed/${VIDEO_ID}`}
            title={isVi ? 'Quy trình thuê nhà tại Đà Nẵng' : lang === 'zh' ? '越南岘港租房流程' : 'House Rental Process in Da Nang, Vietnam'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="w-full h-full"
            loading="lazy"
          />
        </div>
      </div>
    </section>
  );
}
