'use client';

import Link from 'next/link';
import { useLanguage } from './LanguageProvider';
import { facetBase } from '@/lib/facets';
import { forLang } from '@/lib/translations';

export default function HomeHero() {
  const { lang } = useLanguage();
  const isVi = lang === 'vi';

  return (
    <div className="bg-gradient-to-br from-blue-700 to-blue-500 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-20 text-center">
        <h1 className="text-3xl sm:text-5xl font-bold mb-4">
          {forLang({
            en: 'Da Nang Real Estate - Multiple Listing Service',
            vi: 'Bất động sản Đà Nẵng – Nhà cho thuê & mua bán',
            ko: '다낭 부동산 - 매물 정보 서비스',
            ru: 'Недвижимость Дананга - база объявлений',
            zh: '岘港房产 · 多中介房源平台',
          }, lang)}
        </h1>
        <p className="text-blue-100 text-base sm:text-xl max-w-3xl mx-auto mb-8">
          {forLang({
            en: 'The cleanest list of rentals and houses for sale across Da Nang and Hoi An. Aggregated from local agents, refreshed daily, browsable in English, Vietnamese, Korean, Russian and Chinese.',
            vi: 'Tin cho thuê và mua bán nhà tại Đà Nẵng và Hội An, tổng hợp từ môi giới địa phương, cập nhật mỗi ngày. Xem được bằng tiếng Việt, tiếng Anh, tiếng Hàn, tiếng Nga và tiếng Trung.',
            ko: '다낭과 호이안 전역의 임대 및 매매 매물을 가장 깔끔하게 정리한 목록입니다. 현지 중개인의 매물을 매일 업데이트하며 영어, 베트남어, 한국어, 러시아어, 중국어로 볼 수 있습니다.',
            ru: 'Самый аккуратный список жилья в аренду и на продажу в Дананге и Хойане. Объявления от местных агентов, обновляются ежедневно, доступны на английском, вьетнамском, корейском, русском и китайском.',
            zh: '岘港和会安的出租、出售房源，一页看清。汇总本地中介房源，每天更新，支持中文、英文、越南语、韩语和俄语浏览。',
          }, lang)}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href={facetBase('rent', lang)}
            className="bg-white text-blue-700 px-6 py-3 rounded-lg font-semibold hover:bg-blue-50 transition-colors"
          >
            {forLang({ en: 'Browse Rentals', vi: 'Xem nhà cho thuê', ko: '임대 매물 보기', ru: 'Смотреть аренду', zh: '看出租房源' }, lang)}
          </Link>
          <Link
            href={facetBase('sale', lang)}
            className="bg-blue-800 text-white border border-blue-400 px-6 py-3 rounded-lg font-semibold hover:bg-blue-900 transition-colors"
          >
            {forLang({ en: 'Browse For Sale', vi: 'Xem nhà đang bán', ko: '매매 매물 보기', ru: 'Смотреть продажу', zh: '看出售房源' }, lang)}
          </Link>
        </div>
      </div>
    </div>
  );
}
