import type { Metadata } from 'next';

// Same 404 page as the English root (NotFoundContent picks the language from the URL),
// with the head copy in this language: a 404 is served as a shell whose <title> and
// description come from here, so they are what a crawler sees.
export { default } from '@/app/(en)/not-found';

export const metadata: Metadata = {
  title: '404: 페이지를 찾을 수 없습니다',
  description: '이 매물은 더 이상 없습니다. 다낭과 호이안의 최신 임대·매매 매물을 둘러보세요.',
};
