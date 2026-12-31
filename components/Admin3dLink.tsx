'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';

type Link3d = { url: string | null; exact?: boolean; tour?: string | null };

/** Admin-only box with a listing's private 3D street link. Resolved in the browser like AdminFbLinkPanel, so
 *  ordinary visitors pay nothing; /3d-map/link checks is_admin again on the server before giving the link out. */
export default function Admin3dLink({ slug }: { slug: string }) {
  const [link, setLink] = useState<Link3d | null>(null);
  // Admins always see the box: while it loads, and with the reason when the link can't be fetched.
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false, admin = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session || cancelled) return;
        const { data } = await supabase.from('agent_profiles').select('is_admin').eq('id', session.user.id).maybeSingle();
        if (!data?.is_admin || cancelled) return;
        admin = true;
        setNote('Loading the link…');
        const res = await fetch(`/3d-map/link?slug=${encodeURIComponent(slug)}`);
        const body = res.ok ? await res.json() as Link3d : null;
        if (cancelled) return;
        if (body) setLink(body);
        else setNote(res.status === 403 ? 'The site did not accept your sign-in. Sign out, sign in again, and reload this page.' : `The 3D link could not be loaded (error ${res.status}). Reload the page to try again.`);
      } catch (err) {
        console.error('[Admin3dLink]', err);
        if (admin && !cancelled) setNote('The 3D link could not be loaded. Check your connection and reload the page.');
      }
    })();
    return () => { cancelled = true; };
  }, [slug]);

  if (!link && !note) return null;
  const { url, exact, tour } = link ?? { url: null };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url!); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt('Copy this link', url!); }
  };
  return (
    <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl">
      <h2 className="text-sm font-semibold text-amber-700 uppercase tracking-wide mb-2">Admin only: 3D street view</h2>
      {url ? (
        <>
          <p className="text-sm text-slate-700 mb-3">
            {exact ? 'Exact location.' : 'Approximate location. Post the address and a Google Maps link in Home MLS Details to make it exact.'}{' '}
            Anyone with this link can open it without signing in.
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-11 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">Stand outside this home</a>
            <button type="button" onClick={copy} className="inline-flex items-center min-h-11 px-4 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50">{copied ? 'Copied' : 'Copy customer link'}</button>
            {tour && <a href={tour} target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-11 px-4 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50">Walk inside</a>}
          </div>
        </>
      ) : <p className="text-sm text-slate-700">{link ? 'This home has no map position, or it is outside the area built so far.' : note}</p>}
    </div>
  );
}
