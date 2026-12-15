import type { Metadata } from 'next';

// Same 404 page as the English root (NotFoundContent picks the language from the URL),
// with the head copy in this language: a 404 is served as a shell whose <title> and
// description come from here, so they are what a crawler sees.
export { default } from '@/app/(en)/not-found';

export const metadata: Metadata = {
  title: '404: Không tìm thấy trang',
  description: 'Tin đăng này không còn nữa. Xem các bất động sản cho thuê và đang bán mới nhất ở Đà Nẵng và Hội An.',
};
