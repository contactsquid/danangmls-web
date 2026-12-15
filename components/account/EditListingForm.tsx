'use client';

import { forLang } from '@/lib/translations';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { prepareListingPhotos } from '@/lib/shrinkPhotos';
import { updateListingAction, type ListingActionState } from '@/app/(en)/account/listings/actions';
import { inputClass, labelClass, buttonClass, hintClass, FormMessage } from '@/components/account/ui';
import {
  LISTING_FORM_COPY, TYPE_LABELS, SUBMITTABLE_DISTRICTS,
} from '@/lib/listingFormCopy';
import { NEIGHBORHOODS } from '@/lib/neighborhoods';
import { propertyTypesFor, bedroomOptions } from '@/lib/propertyTypes';
import { localizeDistrict } from '@/lib/price';
import { accountPaths } from '@/lib/accountCopy';
import type { Lang } from '@/lib/translations';
import type { Listing } from '@/lib/types';

const initial: ListingActionState = {};

// Mirrors MAX_PHOTO_BYTES in app/(en)/account/listings/actions.ts + the extension
// allowlist backing extensionFor() in lib/r2.ts — see ListingForm.tsx for why
// this also needs a client-side check, not just the server action's.

/** Pulls the numeric part out of a stored price string ("$1,521/month" → 1521).
 *  Sheet prices are always USD, so the currency selector starts on USD; an agent
 *  who switches to VND is entering a fresh amount, not converting this one. */
function priceAmount(price: string): string {
  const digits = price.replace(/[^0-9.]/g, '');
  return digits || '';
}


/** The term this listing was posted with, read back from the appended
 *  "Minimum term: …" in the description. Falls back to a 1-year minimum, which
 *  is the term the quoted monthly rate is assumed to reflect. */
function currentMinTerm(text: string): string {
  const m = /Minimum term:\s*(1 month|3 months|6 months|1 year)/i.exec(text || '');
  return m ? m[1].toLowerCase() : '1 year';
}

export default function EditListingForm({ listing, lang }: { listing: Listing; lang: Lang }) {
  const t = forLang(LISTING_FORM_COPY, lang);
  const [state, formAction, pending] = useActionState(updateListingAction, initial);

  const [district, setDistrict] = useState(listing.district);

  const [propertyType, setPropertyType] = useState(listing.type);
  // The order of this array IS the order the photos will be stored in, so the
  // first entry is the hero. "Set as main" moves an entry to the front rather
  // than storing a separate hero flag — one source of truth, and it matches how
  // the sheet stores them (Image URL 1 first).
  const [images, setImages] = useState<string[]>(listing.images);
  const [addCount, setAddCount] = useState(0);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Mirrors movePhoto in ListingForm.tsx — same "order is meaning" model, but
  // no FileList to keep in sync since existing photos are plain URLs, not
  // File objects: the hidden keep_images inputs below just follow array order.
  function movePhoto(index: number, dir: -1 | 1) {
    setImages(prev => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  const types = propertyTypesFor(listing.forSale);
  // Rooms follow the type (lib/propertyTypes.ts). A saved count the dropdown doesn't
  // offer (e.g. "12" from before it existed) stays selectable while the type is
  // unchanged, so saving doesn't wipe it.
  const offered = bedroomOptions(propertyType);
  const bedroomChoices: string[] = propertyType === listing.type && listing.bedrooms && offered.length && !offered.includes(listing.bedrooms)
    ? [...offered, listing.bedrooms] : offered;

  const known = district && !listing.crossCity ? (NEIGHBORHOODS[district] ?? []) : [];
  // A listing saved under a name no longer in the list (e.g. "An Bang" before the
  // list moved to real wards) keeps it as an option, so saving doesn't wipe it.
  const neighborhoods = listing.neighborhood && known.length && !known.includes(listing.neighborhood)
    ? [...known, listing.neighborhood] : known;
  const listingsHref = lang === 'vi' ? '/vi/tai-khoan/tin-dang' : '/account/listings';

  if (state.url) {
    return (
      <div className="text-center">
        <p className="text-lg font-semibold text-slate-900 mb-2">{t.savedTitle}</p>
        <p className="text-sm text-slate-600 mb-1">
          <a href={state.url} className="text-blue-600 hover:underline break-all">{state.url}</a>
        </p>
        <p className={`${hintClass} mb-6`}>{t.successDelay}</p>
        <Link href={listingsHref} className="text-blue-600 hover:underline text-sm">
          {t.backToListings}
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      <FormMessage error={photoError ?? state.error} />
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="slug" value={listing.slug} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="property_type">{t.propertyType}</label>
          <select id="property_type" name="property_type" required value={propertyType} onChange={e => setPropertyType(e.target.value)} className={inputClass}>
            {types.map(v => (
              <option key={v} value={v}>{forLang(TYPE_LABELS, lang)[v] ?? v}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="district">{t.district}</label>
          {listing.crossCity && !listing.crossCity.districts ? (
            // A city outside Da Nang / Saigon / Hanoi: districts are free text there (as on the add form).
            <input id="district" name="district" required maxLength={80} value={district} onChange={e => setDistrict(e.target.value)} className={inputClass} />
          ) : (
            <select
              id="district"
              name="district"
              required
              value={district}
              onChange={e => setDistrict(e.target.value)}
              className={inputClass}
            >
              {(listing.crossCity?.districts ?? SUBMITTABLE_DISTRICTS).map(d => (
                <option key={d} value={d}>{lang === 'vi' ? localizeDistrict(d, 'vi') : d}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {neighborhoods.length > 0 && (
        <div>
          <label className={labelClass} htmlFor="neighborhood">
            {t.neighborhood} <span className="text-slate-400 font-normal">({t.optional})</span>
          </label>
          <select id="neighborhood" name="neighborhood" defaultValue={listing.neighborhood} className={inputClass}>
            <option value="">{t.neighborhoodAny}</option>
            {neighborhoods.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        {bedroomChoices.length > 0 && (
          <div>
            <label className={labelClass} htmlFor="bedrooms">{t.bedrooms}</label>
            <select id="bedrooms" name="bedrooms" required defaultValue={listing.bedrooms} className={inputClass}>
              <option value="" disabled>{t.choose}</option>
              {bedroomChoices.map(v => <option key={v} value={v}>{v === '0' && propertyType === 'Apartment' ? t.studio : v}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className={labelClass} htmlFor="price">{t.price}</label>
          <div className="flex gap-2">
            <input
              id="price" name="price" type="text" inputMode="decimal" required
              defaultValue={priceAmount(listing.price)}
              className={`${inputClass} flex-1 min-w-0 text-lg py-3 font-medium`}
            />
            <select
              name="currency" defaultValue="USD" aria-label="Currency"
              className="w-24 shrink-0 rounded-lg border border-slate-300 bg-white px-2 py-3 text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <option value="USD">USD</option>
              <option value="VND">VND</option>
            </select>
          </div>
        </div>
      </div>

      {/* Rentals only — a sale has no term. The current value is read back out of
          the description, which is where submit appends it (the sheet has no
          dedicated column), so editing a listing keeps the term it was posted
          with instead of silently resetting it to the default. */}
      {!listing.forSale && (
        <div>
          <label className={labelClass} htmlFor="min_term">{t.minTerm}</label>
          <select
            id="min_term"
            name="min_term"
            defaultValue={currentMinTerm(listing.text)}
            className={inputClass}
          >
            {t.minTermOptions.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <p className={hintClass}>{t.minTermHint}</p>
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="title">{t.title}</label>
        <input id="title" name="title" type="text" maxLength={120} defaultValue={listing.title} className={inputClass} />
      </div>

      <div>
        <label className={labelClass} htmlFor="description">{t.description}</label>
        <textarea id="description" name="description" rows={8} required defaultValue={listing.text} className={inputClass} />
      </div>

      {/* Photos: order is meaning. The first is the hero. */}
      <div>
        <span className={labelClass}>{t.photosCurrent}</span>
        <p className={`${hintClass} mb-3`}>{t.photoOrderHint}</p>

        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {images.map((url, i) => (
            <li key={url} className={`rounded-lg border p-2 ${i === 0 ? 'border-blue-500 bg-blue-50' : 'border-slate-200'}`}>
              <input type="hidden" name="keep_images" value={url} />
              {/* eslint-disable-next-line @next/next/no-img-element -- matches the plain <img> used across this codebase */}
              <img src={url} alt="" className="w-full h-24 object-cover rounded" />
              {i === 0 && (
                <p className="mt-2 text-xs font-medium text-blue-700 text-center">★ {t.heroLabel}</p>
              )}
              <div className="mt-2 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() => movePhoto(i, -1)}
                  disabled={i === 0}
                  aria-label={t.moveEarlier}
                  className="flex-1 rounded border border-slate-300 bg-white py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-white"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => movePhoto(i, 1)}
                  disabled={i === images.length - 1}
                  aria-label={t.moveLater}
                  className="flex-1 rounded border border-slate-300 bg-white py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:hover:bg-white"
                >
                  →
                </button>
              </div>
              <button
                type="button"
                onClick={() => setImages(prev => prev.filter(u => u !== url))}
                className="mt-1 w-full text-xs text-slate-400 hover:text-red-600"
              >
                {t.removePhoto}
              </button>
            </li>
          ))}
        </ul>

        {images.length === 0 && (
          <p className="text-sm text-red-600 mt-2">{t.errors.photos}</p>
        )}

        <div className="mt-4">
          <label className={labelClass} htmlFor="photos">{t.addMorePhotos}</label>
          <input
            id="photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple
            onChange={async e => {
              const input = e.target;
              const picked = Array.from(input.files ?? []);
              const { files, rejected } = await prepareListingPhotos(picked);
              const dt = new DataTransfer();
              files.forEach(f => dt.items.add(f));
              input.files = dt.files;
              setPhotoError(rejected > 0 ? t.uploadFailed : null);
              setAddCount(files.length);
            }}
            className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
          />
          <p className={hintClass}>
            {addCount > 0 ? `+${addCount}` : `${images.length} / 10`}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending || images.length === 0} className={buttonClass}>
          {pending ? t.saving : t.saveChanges}
        </button>
        <Link href={listingsHref} className="text-sm text-slate-500 hover:underline whitespace-nowrap">
          {t.backToListings}
        </Link>
      </div>
    </form>
  );
}
