'use client';

import { usePathname } from 'next/navigation';
import { searchDistricts } from '@/lib/searchDistricts';
import { RENT_TYPES, SALE_TYPES } from '@/lib/propertyTypes';
import ListingsGrid from '@/components/ListingsGrid';
import type { Listing } from '@/lib/types';

const COPY = {
  en: {
    h1: '404: Page Not Found',
    body: (mode: 'rent' | 'sale') =>
      mode === 'sale'
        ? "This property is no longer available. The Da Nang property market moves quickly — use the search below to find your next home."
        : "This property is no longer available. The Da Nang rental market moves quickly — use the search below to find your next home.",
    heading: (mode: 'rent' | 'sale') =>
      mode === 'sale' ? 'Browse current properties for sale' : 'Browse current rentals',
  },
  vi: {
    h1: '404: Không tìm thấy trang',
    body: (mode: 'rent' | 'sale') =>
      mode === 'sale'
        ? 'Tin đăng này không còn nữa. Thị trường nhà đất Đà Nẵng thay đổi nhanh, bạn hãy dùng ô tìm kiếm bên dưới để tìm căn phù hợp.'
        : 'Tin đăng này không còn nữa. Nhà cho thuê ở Đà Nẵng có người thuê rất nhanh, bạn hãy dùng ô tìm kiếm bên dưới để tìm căn khác.',
    heading: (mode: 'rent' | 'sale') =>
      mode === 'sale' ? 'Bất động sản đang bán' : 'Nhà đang cho thuê',
  },
  ko: {
    h1: '404: 페이지를 찾을 수 없습니다',
    body: (mode: 'rent' | 'sale') =>
      mode === 'sale'
        ? '이 매물은 더 이상 없습니다. 다낭 부동산 시장은 빠르게 움직이니 아래 검색으로 다른 매물을 찾아보세요.'
        : '이 매물은 더 이상 없습니다. 다낭 임대 매물은 금방 나가니 아래 검색으로 다른 집을 찾아보세요.',
    heading: (mode: 'rent' | 'sale') =>
      mode === 'sale' ? '현재 매매 매물' : '현재 임대 매물',
  },
  ru: {
    h1: '404: страница не найдена',
    body: (mode: 'rent' | 'sale') =>
      mode === 'sale'
        ? 'Этого объекта больше нет в продаже. Рынок недвижимости Дананга меняется быстро — воспользуйтесь поиском ниже, чтобы найти другой вариант.'
        : 'Этого объявления больше нет. Аренда в Дананге уходит быстро — воспользуйтесь поиском ниже, чтобы найти другое жильё.',
    heading: (mode: 'rent' | 'sale') =>
      mode === 'sale' ? 'Объекты в продаже' : 'Жильё в аренду',
  },
  zh: {
    h1: '404：页面不存在',
    body: (mode: 'rent' | 'sale') =>
      mode === 'sale'
        ? '这条房源已经下架了。岘港的房产市场变化很快，可以用下方的搜索找找其他房子。'
        : '这条房源已经下架了。岘港的好房子租得很快，可以用下方的搜索找找其他房子。',
    heading: (mode: 'rent' | 'sale') =>
      mode === 'sale' ? '在售房源' : '在租房源',
  },
};

interface Props {
  rentals:  Listing[];
  forSale:  Listing[];
}

export default function NotFoundContent({ rentals, forSale }: Props) {
  const pathname = usePathname() ?? '';
  const isVi     = pathname.startsWith('/vi');
  const slug     = pathname.split('/').pop() ?? '';
  // Heuristic: AI-generated for-sale titles almost always contain "for-sale"
  // in the slugified prefix. Vietnamese for-sale URLs may also be hit by users
  // who typed an English slug, so we check both. Worst-case the user lands on
  // the wrong grid and can navigate via the header — not a hard error.
  const isForSale = /(^|-)for-sale(-|$)/i.test(slug);
  const mode: 'rent' | 'sale' = isForSale ? 'sale' : 'rent';
  const prefix   = pathname.split('/')[1];
  const t        = isVi ? COPY.vi : prefix === 'zh' || prefix === 'ko' || prefix === 'ru' ? COPY[prefix] : COPY.en;

  const listings  = mode === 'sale' ? forSale : rentals;
  const types     = [...(mode === 'sale' ? SALE_TYPES : RENT_TYPES)];
  const districts = searchDistricts(listings);   // no "Not Provided"

  return (
    <>
      <div className="bg-gradient-to-br from-blue-700 to-blue-500 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <h1 className="text-3xl sm:text-4xl font-bold mb-2">{t.h1}</h1>
          <p className="text-blue-100 text-base max-w-2xl">{t.body(mode)}</p>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        <h2 className="text-lg font-semibold text-slate-700 mb-4">{t.heading(mode)}</h2>
      </div>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <ListingsGrid listings={listings} types={types} districts={districts} />
      </main>
    </>
  );
}
