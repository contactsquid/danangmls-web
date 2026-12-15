import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountShell } from '@/components/account/ui';
import ProfilePageBody, { ProfileSubtitle } from '@/components/account/ProfilePageBody';
import { getOwnProfile } from '@/lib/agents';
import { ACCOUNT_COPY } from '@/lib/accountCopy';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Your Agent Profile',
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  // Authorization happens here, next to the data — proxy.ts only refreshes the
  // session, it does not gate access.
  const profile = await getOwnProfile();
  if (!profile) redirect('/account/login');

  return (
    <AccountShell
      title={ACCOUNT_COPY.en.profileTitle}
      subtitle={<ProfileSubtitle slug={profile.slug} lang="en" />}
      wide
    >
      <ProfilePageBody profile={profile} lang="en" />
    </AccountShell>
  );
}
