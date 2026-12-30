'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { area3dForDistrict } from '@/lib/areas3d';
import type { Listing } from '@/lib/types';

/** Whether to SHOW the 3D map controls. Display only: /admin/3d-map re-checks on the server.
 *  Resolved in the browser like AccountMenu, so signed-out visitors pay nothing. */
export function useIsAdmin(): boolean {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session || cancelled) return;
        const { data } = await supabase.from('agent_profiles').select('is_admin').eq('id', session.user.id).maybeSingle();
        if (!cancelled && data?.is_admin) setAdmin(true);
      } catch (err) {
        console.error('[Admin3D] admin check failed:', err);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  return admin;
}

/** The internal 3D map inside the listings grid, showing the homes the grid's filters match. */
export default function Admin3D({ listings, mode, district }: { listings: Listing[]; mode: 'rent' | 'sale'; district: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const slugs = useMemo(() => listings.map(l => l.slug), [listings]);
  const area = area3dForDistrict(district);
  const src = `/admin/3d-map?area=${area}&mode=${mode}`;

  useEffect(() => { frame.current?.scrollIntoView({ block: 'center' }); }, []);

  useEffect(() => {
    const send = () => frame.current?.contentWindow?.postMessage({ type: '3d-filter', slugs, mode }, window.location.origin);
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || e.data?.type !== '3d-ready') return;
      ready.current = true;
      send();
    };
    window.addEventListener('message', onMessage);
    if (ready.current) send();
    return () => window.removeEventListener('message', onMessage);
  }, [slugs, mode]);

  return (
    <div>
      <iframe ref={frame} src={src} title="3D map" allow="clipboard-write; fullscreen"
        className="w-full h-[78vh] min-h-[480px] rounded-2xl border border-slate-200 bg-slate-900 block" />
      <p className="text-xs text-slate-500 mt-2">
        Only admins see this view. Built so far: My Khe and Hoa Xuan. Pins are approximate.{' '}
        <a href={src} target="_blank" rel="noopener" className="text-blue-600 hover:underline">Open full screen</a>
      </p>
    </div>
  );
}
