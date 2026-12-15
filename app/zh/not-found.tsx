import type { Metadata } from 'next';

// Same 404 page as the English root (NotFoundContent picks the language from the URL),
// with the head copy in this language: a 404 is served as a shell whose <title> and
// description come from here, so they are what a crawler sees.
export { default } from '@/app/(en)/not-found';

export const metadata: Metadata = {
  title: '404：页面不存在',
  description: '这条房源已经下架了。请浏览岘港和会安最新的出租和出售房源。',
};
