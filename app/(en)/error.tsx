'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';

// Catches any unhandled error thrown while rendering a page or running a
// server action, so agents/visitors get an on-brand message instead of
// Next's raw crash screen ("This page couldn't load" / "Application error").
// The most common trigger in practice: a photo upload that blows past the
// server action body-size limit (next.config.ts bodySizeLimit: '6mb') before
// our own type/size checks in the action ever run — that failure surfaces
// here as a generic Error, not the friendly inline photoType/photoSize copy.
const COPY = {
  en: {
    uploadHeading: "That photo didn't upload",
    uploadBody: 'We only accept plain JPG, PNG, or WebP images, 5 MB or smaller. Please choose a different photo and try again.',
    heading: 'Something went wrong',
    body: 'This page ran into a problem. Please try again, or head back to the homepage.',
    retry: 'Try again',
    home: 'Back to homepage',
  },
  vi: {
    uploadHeading: 'Không tải được ảnh lên',
    uploadBody: 'Hệ thống chỉ nhận ảnh JPG, PNG hoặc WebP, dung lượng tối đa 5 MB. Vui lòng chọn ảnh khác rồi thử lại.',
    heading: 'Đã xảy ra lỗi',
    body: 'Trang đang gặp sự cố. Vui lòng thử lại hoặc quay về trang chủ.',
    retry: 'Thử lại',
    home: 'Về trang chủ',
  },
  ko: {
    uploadHeading: '사진이 업로드되지 않았습니다',
    uploadBody: '5MB 이하의 JPG, PNG, WebP 이미지만 올릴 수 있습니다. 다른 사진을 선택해 다시 시도해 주세요.',
    heading: '문제가 발생했습니다',
    body: '페이지를 불러오는 중 문제가 생겼습니다. 다시 시도하거나 홈으로 돌아가 주세요.',
    retry: '다시 시도',
    home: '홈으로 돌아가기',
  },
  ru: {
    uploadHeading: 'Фото не загрузилось',
    uploadBody: 'Принимаются только изображения JPG, PNG или WebP размером до 5 МБ. Выберите другое фото и попробуйте ещё раз.',
    heading: 'Что-то пошло не так',
    body: 'На странице произошла ошибка. Попробуйте ещё раз или вернитесь на главную.',
    retry: 'Попробовать снова',
    home: 'На главную',
  },
  zh: {
    uploadHeading: '照片没有上传成功',
    uploadBody: '只支持5MB以内的JPG、PNG或WebP图片，请换一张照片再试。',
    heading: '出错了',
    body: '页面出了点问题，请重试，或返回首页。',
    retry: '重试',
    home: '返回首页',
  },
};

// Best-effort match on the errors Next.js/undici throw when a server action
// request body exceeds bodySizeLimit (wording isn't officially stable API,
// so this is a heuristic, not a hard dependency).
const isUploadRelated = (message: string) =>
  /body exceeded|payload too large|request entity too large|413|content[- ]?length/i.test(message);

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname() ?? '';
  // The first path segment is the locale (/vi, /ko, /ru, /zh); anything else is English.
  const seg = pathname.split('/')[1];
  const lang = seg === 'vi' || seg === 'ko' || seg === 'ru' || seg === 'zh' ? seg : 'en';
  const t = COPY[lang];
  const uploadError = isUploadRelated(error.message ?? '');

  useEffect(() => {
    console.error('[app-error-boundary]', error);
  }, [error]);

  return (
    <div className="flex-1 bg-slate-50 flex flex-col">
      <main className="max-w-md w-full mx-auto px-4 sm:px-6 py-16 flex-1 text-center">
        <div className="bg-white rounded-xl border border-slate-200 p-8">
          <h1 className="text-xl font-bold text-slate-900 mb-2">
            {uploadError ? t.uploadHeading : t.heading}
          </h1>
          <p className="text-sm text-slate-600 mb-6">
            {uploadError ? t.uploadBody : t.body}
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <button
              type="button"
              onClick={reset}
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              {t.retry}
            </button>
            <Link
              href={lang === 'en' ? '/' : `/${lang}`}
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.home}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
